-- ============================================================
-- AgroPOS — Migration 003: Fungsi Atomik & Trigger
-- ============================================================

-- ─── Helper: catat audit log ────────────────────────────────
create or replace function log_audit(
  p_action      text,
  p_entity_type text,
  p_entity_id   uuid default null,
  p_old_values  jsonb default null,
  p_new_values  jsonb default null,
  p_reason      text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  select full_name into v_name from profiles where id = auth.uid();
  insert into audit_logs (user_id, user_name, action, entity_type, entity_id, old_values, new_values, reason)
  values (auth.uid(), v_name, p_action, p_entity_type, p_entity_id, p_old_values, p_new_values, p_reason);
end;
$$;

-- ─── Trigger: updated_at otomatis ───────────────────────────
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger products_updated_at   before update on products   for each row execute function set_updated_at();
create trigger customers_updated_at  before update on customers  for each row execute function set_updated_at();
create trigger suppliers_updated_at  before update on suppliers  for each row execute function set_updated_at();
create trigger sales_updated_at      before update on sales      for each row execute function set_updated_at();
create trigger purchases_updated_at  before update on purchases  for each row execute function set_updated_at();
create trigger seasons_updated_at    before update on harvest_seasons for each row execute function set_updated_at();
create trigger credit_sales_updated  before update on credit_sales for each row execute function set_updated_at();

-- ─── Trigger: profile otomatis saat user baru ───────────────
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'kasir')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- ─── Trigger: CEGAH produk subsidi di transaksi ─────────────
create or replace function check_not_subsidized()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_subsidized boolean;
begin
  select is_subsidized into v_subsidized
  from products where id = new.product_id;

  if v_subsidized then
    raise exception 'SUBSIDIZED_PRODUCT: Produk bersubsidi tidak dapat diproses (product_id: %)', new.product_id;
  end if;
  return new;
end;
$$;

create trigger sale_items_no_subsidi
  before insert on sale_items
  for each row execute function check_not_subsidized();

create trigger purchase_items_no_subsidi
  before insert on purchase_items
  for each row execute function check_not_subsidized();

-- ─── NOMOR TRANSAKSI ────────────────────────────────────────
create sequence if not exists sale_number_seq start 1;
create sequence if not exists purchase_number_seq start 1;

create or replace function next_sale_number()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prefix text;
  v_date   text;
  v_seq    bigint;
begin
  select tx_prefix into v_prefix from store_settings limit 1;
  v_prefix := coalesce(v_prefix, 'TRX');
  v_date   := to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD');
  v_seq    := nextval('sale_number_seq');
  return v_prefix || '-' || v_date || '-' || lpad(v_seq::text, 4, '0');
end;
$$;

create or replace function next_purchase_number()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_date text;
  v_seq  bigint;
begin
  v_date := to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD');
  v_seq  := nextval('purchase_number_seq');
  return 'PBL-' || v_date || '-' || lpad(v_seq::text, 4, '0');
end;
$$;

-- ─── POSTING PEMBELIAN (menambah stok + hitung avg cost) ─────
create or replace function post_purchase_receipt(p_purchase_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_purchase  purchases%rowtype;
  v_item      purchase_items%rowtype;
  v_balance   inventory_balances%rowtype;
  v_new_cost  numeric(18,4);
  v_new_stock numeric(18,4);
  v_base_qty  numeric(18,4);
  v_factor    numeric(18,6);
  v_items_updated int := 0;
begin
  -- Lock baris purchase agar tidak ada race condition
  select * into v_purchase
  from purchases
  where id = p_purchase_id
  for update;

  if not found then
    raise exception 'PURCHASE_NOT_FOUND: Pembelian tidak ditemukan';
  end if;

  if v_purchase.status != 'draft' then
    raise exception 'ALREADY_POSTED: Pembelian sudah diposting atau dibatalkan (status: %)', v_purchase.status;
  end if;

  -- Proses tiap item
  for v_item in
    select * from purchase_items where purchase_id = p_purchase_id
  loop
    -- Ambil faktor konversi satuan → satuan dasar
    select factor_to_base into v_factor
    from product_units
    where product_id = v_item.product_id and unit_id = v_item.unit_id;

    v_base_qty := v_item.quantity * coalesce(v_factor, 1);

    -- Lock inventory_balances untuk produk ini
    select * into v_balance
    from inventory_balances
    where product_id = v_item.product_id
    for update;

    if not found then
      -- Buat baris balance jika belum ada
      insert into inventory_balances (product_id, on_hand)
      values (v_item.product_id, 0)
      returning * into v_balance;
    end if;

    -- Hitung average cost baru: (stok_lama * harga_lama + qty_baru * harga_baru) / stok_baru
    v_new_stock := v_balance.on_hand + v_base_qty;
    if v_new_stock > 0 then
      v_new_cost := (
        (v_balance.on_hand * (select avg_cost from products where id = v_item.product_id))
        + (v_base_qty * (v_item.unit_price / coalesce(v_factor, 1)))
      ) / v_new_stock;
    else
      v_new_cost := v_item.unit_price / coalesce(v_factor, 1);
    end if;

    -- Update stok
    update inventory_balances
    set on_hand = v_new_stock, updated_at = now()
    where product_id = v_item.product_id;

    -- Update avg_cost di produk
    update products
    set avg_cost = v_new_cost, updated_at = now()
    where id = v_item.product_id;

    -- Catat mutasi
    insert into inventory_movements (
      product_id, movement_type, base_qty_delta,
      unit_cost, ref_type, ref_id, created_by
    ) values (
      v_item.product_id, 'purchase_receipt', v_base_qty,
      v_item.unit_price / coalesce(v_factor, 1),
      'purchase', p_purchase_id, auth.uid()
    );

    v_items_updated := v_items_updated + 1;
  end loop;

  -- Update status purchase
  update purchases
  set status = 'posted', posted_by = auth.uid(), posted_at = now(), updated_at = now()
  where id = p_purchase_id;

  -- Audit log
  perform log_audit('post', 'purchase', p_purchase_id, null,
    jsonb_build_object('status', 'posted', 'items_updated', v_items_updated));

  return jsonb_build_object(
    'success', true,
    'purchase_id', p_purchase_id,
    'items_updated', v_items_updated
  );
end;
$$;

-- ─── PENYESUAIAN STOK ────────────────────────────────────────
create or replace function post_stock_adjustment(
  p_product_id  uuid,
  p_delta       numeric,   -- positif = tambah, negatif = kurangi
  p_reason      text,
  p_mov_type    movement_type default 'adjustment_in'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance inventory_balances%rowtype;
  v_new_stock numeric(18,4);
begin
  if p_mov_type not in ('adjustment_in', 'adjustment_out', 'opening_balance') then
    raise exception 'INVALID_MOVEMENT_TYPE: Jenis mutasi penyesuaian tidak valid';
  end if;
  if (p_delta > 0 and p_mov_type = 'adjustment_out')
     or (p_delta < 0 and p_mov_type != 'adjustment_out') then
    raise exception 'INVALID_MOVEMENT_TYPE: Jenis mutasi tidak sesuai dengan perubahan stok';
  end if;

  if p_delta = 0 then
    raise exception 'ZERO_DELTA: Jumlah penyesuaian tidak boleh 0';
  end if;

  -- Cek produk subsidi
  if exists (select 1 from products where id = p_product_id and is_subsidized = true) then
    raise exception 'SUBSIDIZED_PRODUCT: Produk bersubsidi tidak dapat disesuaikan';
  end if;

  -- Lock baris stok
  select * into v_balance
  from inventory_balances
  where product_id = p_product_id
  for update;

  if not found then
    insert into inventory_balances (product_id, on_hand)
    values (p_product_id, 0)
    returning * into v_balance;
  end if;

  v_new_stock := v_balance.on_hand + p_delta;

  if v_new_stock < 0 then
    raise exception 'INSUFFICIENT_STOCK: Stok tidak cukup. Stok saat ini: %, kurang: %',
      v_balance.on_hand, abs(p_delta);
  end if;

  -- Update stok
  update inventory_balances
  set on_hand = v_new_stock, updated_at = now()
  where product_id = p_product_id;

  -- Catat mutasi
  insert into inventory_movements (
    product_id, movement_type, base_qty_delta,
    unit_cost, ref_type, reason, created_by
  ) values (
    p_product_id,
    case when p_mov_type = 'opening_balance' then 'opening_balance'::movement_type
         when p_delta > 0 then 'adjustment_in'::movement_type
         else 'adjustment_out'::movement_type end,
    p_delta,
    (select avg_cost from products where id = p_product_id),
    'adjustment', p_reason, auth.uid()
  );

  -- Audit
  perform log_audit('adjustment', 'inventory', p_product_id,
    jsonb_build_object('on_hand', v_balance.on_hand),
    jsonb_build_object('on_hand', v_new_stock, 'delta', p_delta, 'reason', p_reason));

  return jsonb_build_object(
    'success', true,
    'product_id', p_product_id,
    'old_stock', v_balance.on_hand,
    'new_stock', v_new_stock,
    'delta', p_delta
  );
end;
$$;

-- ─── FINALIZE SALE (transaksi tunai) ─────────────────────────
create or replace function finalize_sale(
  p_idempotency_key text,
  p_customer_id     uuid,
  p_price_type      price_type,
  p_items           jsonb,   -- array of {product_id, unit_id, quantity, unit_price, discount}
  p_payments        jsonb,   -- array of {method, amount, reference}
  p_discount_total  numeric default 0,
  p_tax_total       numeric default 0,
  p_season_id       uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale_id    uuid;
  v_number     text;
  v_item       jsonb;
  v_product    products%rowtype;
  v_unit       product_units%rowtype;
  v_base_qty   numeric(18,4);
  v_cash_price numeric(18,2);
  v_applied    numeric(18,2);
  v_line_total numeric(18,2);
  v_subtotal   numeric(18,2) := 0;
  v_total      numeric(18,2);
  v_paid       numeric(18,2) := 0;
  v_payment    jsonb;
  v_markup     numeric(5,2) := 0;
begin
  -- Idempotency: jika kunci sudah ada, kembalikan sale yang ada
  select id into v_sale_id from sales where idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('success', true, 'sale_id', v_sale_id, 'idempotent', true);
  end if;

  -- Ambil markup aktif jika bon
  if p_price_type = 'credit' then
    select percent into v_markup
    from credit_markup_rates
    where status = 'approved'
    order by effective_from desc
    limit 1;

    if not found then
      raise exception 'MARKUP_NOT_APPROVED: Markup bon belum disetujui Owner';
    end if;
  end if;

  -- Generate nomor
  v_number := next_sale_number();

  -- Buat header sale
  insert into sales (
    number, idempotency_key, customer_id, season_id,
    price_type, status, subtotal, discount_total, tax_total,
    total, paid_total, cashier_id
  ) values (
    v_number, p_idempotency_key, p_customer_id, p_season_id,
    p_price_type, 'completed', 0, p_discount_total, p_tax_total,
    0, 0, auth.uid()
  ) returning id into v_sale_id;

  -- Proses tiap item
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    -- Lock produk
    select * into v_product
    from products
    where id = (v_item->>'product_id')::uuid
    for update;

    if v_product.is_subsidized then
      raise exception 'SUBSIDIZED_PRODUCT: % tidak dapat dijual', v_product.name;
    end if;
    if not v_product.is_active then
      raise exception 'PRODUCT_INACTIVE: % sedang nonaktif', v_product.name;
    end if;

    -- Ambil konversi satuan
    select * into v_unit
    from product_units
    where product_id = v_product.id and unit_id = (v_item->>'unit_id')::uuid;

    v_base_qty := (v_item->>'quantity')::numeric * v_unit.factor_to_base;

    -- Cek stok
    declare
      v_on_hand numeric(18,4);
    begin
      select on_hand into v_on_hand
      from inventory_balances
      where product_id = v_product.id
      for update;

      if coalesce(v_on_hand, 0) < v_base_qty then
        raise exception 'INSUFFICIENT_STOCK: Stok % tidak cukup. Tersedia: %, diperlukan: %',
          v_product.name, coalesce(v_on_hand, 0), v_base_qty;
      end if;

      -- Kurangi stok
      update inventory_balances
      set on_hand = on_hand - v_base_qty, updated_at = now()
      where product_id = v_product.id;
    end;

    v_cash_price := (v_item->>'unit_price')::numeric;
    if p_price_type = 'credit' then
      v_applied := round(v_cash_price * (1 + v_markup / 100), 0);
    else
      v_applied := v_cash_price;
    end if;

    v_line_total := (v_applied - coalesce((v_item->>'discount')::numeric, 0))
                    * (v_item->>'quantity')::numeric;
    v_subtotal   := v_subtotal + v_line_total;

    -- Insert sale_item
    insert into sale_items (
      sale_id, product_id, unit_id, quantity, conversion_factor,
      base_quantity, cash_unit_price, credit_unit_price, markup_percent,
      unit_price_applied, discount, line_total, unit_cost_snapshot
    ) values (
      v_sale_id,
      v_product.id,
      v_unit.unit_id,
      (v_item->>'quantity')::numeric,
      v_unit.factor_to_base,
      v_base_qty,
      v_cash_price,
      case when p_price_type = 'credit' then v_applied else null end,
      case when p_price_type = 'credit' then v_markup else null end,
      v_applied,
      coalesce((v_item->>'discount')::numeric, 0),
      v_line_total,
      v_product.avg_cost
    );

    -- Mutasi stok
    insert into inventory_movements (
      product_id, movement_type, base_qty_delta,
      unit_cost, ref_type, ref_id, created_by
    ) values (
      v_product.id, 'sale', -v_base_qty,
      v_product.avg_cost, 'sale', v_sale_id, auth.uid()
    );
  end loop;

  v_total := v_subtotal - p_discount_total + p_tax_total;

  -- Update total di header
  update sales
  set subtotal = v_subtotal, total = v_total
  where id = v_sale_id;

  -- Proses pembayaran (hanya untuk tunai)
  if p_price_type = 'cash' then
    for v_payment in select * from jsonb_array_elements(p_payments)
    loop
      insert into sale_payments (sale_id, method, amount, reference)
      values (
        v_sale_id,
        (v_payment->>'method')::payment_method,
        (v_payment->>'amount')::numeric,
        v_payment->>'reference'
      );
      v_paid := v_paid + (v_payment->>'amount')::numeric;
    end loop;

    update sales set paid_total = v_paid where id = v_sale_id;
  end if;

  -- Audit
  perform log_audit('create', 'sale', v_sale_id, null,
    jsonb_build_object('number', v_number, 'total', v_total, 'price_type', p_price_type));

  return jsonb_build_object(
    'success', true,
    'sale_id', v_sale_id,
    'number', v_number,
    'total', v_total
  );
end;
$$;

-- ─── VOID SALE ───────────────────────────────────────────────
create or replace function void_sale(
  p_sale_id uuid,
  p_reason  text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale  sales%rowtype;
  v_item  sale_items%rowtype;
begin
  select * into v_sale from sales where id = p_sale_id for update;

  if not found then
    raise exception 'SALE_NOT_FOUND';
  end if;
  if v_sale.status != 'completed' then
    raise exception 'CANNOT_VOID: Status transaksi adalah %, bukan completed', v_sale.status;
  end if;

  -- Kembalikan stok tiap item
  for v_item in select * from sale_items where sale_id = p_sale_id
  loop
    update inventory_balances
    set on_hand = on_hand + v_item.base_quantity, updated_at = now()
    where product_id = v_item.product_id;

    insert into inventory_movements (
      product_id, movement_type, base_qty_delta,
      unit_cost, ref_type, ref_id,
      reverses_movement_id, reason, created_by
    )
    select
      v_item.product_id, 'void_reversal', v_item.base_quantity,
      v_item.unit_cost_snapshot, 'sale', p_sale_id,
      id, p_reason, auth.uid()
    from inventory_movements
    where ref_id = p_sale_id and product_id = v_item.product_id and movement_type = 'sale'
    limit 1;
  end loop;

  -- Update status sale
  update sales
  set status = 'voided',
      voided_by = auth.uid(),
      voided_at = now(),
      void_reason = p_reason,
      updated_at = now()
  where id = p_sale_id;

  perform log_audit('void', 'sale', p_sale_id,
    jsonb_build_object('status', 'completed'),
    jsonb_build_object('status', 'voided'),
    p_reason);

  return jsonb_build_object('success', true, 'sale_id', p_sale_id);
end;
$$;

-- ─── Cabut hak DELETE/UPDATE dari audit_log ─────────────────
-- (jalankan sebagai superuser / postgres role)
revoke update, delete, truncate on audit_logs from public;
revoke update, delete, truncate on inventory_movements from public;
