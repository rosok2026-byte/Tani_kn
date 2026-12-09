create or replace function post_stock_adjustment(
  p_product_id uuid,
  p_delta numeric,
  p_reason text,
  p_mov_type movement_type default 'adjustment_in'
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
  if exists (select 1 from products where id = p_product_id and is_subsidized = true) then
    raise exception 'SUBSIDIZED_PRODUCT: Produk bersubsidi tidak dapat disesuaikan';
  end if;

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

  update inventory_balances
  set on_hand = v_new_stock, updated_at = now()
  where product_id = p_product_id;

  insert into inventory_movements (
    product_id, movement_type, base_qty_delta, unit_cost,
    ref_type, reason, created_by
  ) values (
    p_product_id,
    case when p_mov_type = 'opening_balance' then 'opening_balance'::movement_type
         when p_delta > 0 then 'adjustment_in'::movement_type
         else 'adjustment_out'::movement_type end,
    p_delta,
    (select avg_cost from products where id = p_product_id),
    'adjustment', p_reason, auth.uid()
  );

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
