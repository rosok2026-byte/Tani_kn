-- ============================================================
-- AgroPOS — Migration 001: Initial Schema (Fixed for Supabase)
-- ============================================================

-- Enable extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pg_trgm";
create extension if not exists "btree_gist";

-- ============================================================
-- ENUM TYPES
-- ============================================================

create type user_role as enum ('owner', 'admin', 'kasir', 'gudang');
create type product_type as enum ('pupuk', 'benih', 'pestisida', 'alat', 'pakan', 'lainnya');
create type movement_type as enum (
  'opening_balance', 'purchase_receipt', 'sale', 'sale_return',
  'purchase_return', 'adjustment_in', 'adjustment_out',
  'stock_count_adjustment', 'void_reversal', 'transfer_in', 'transfer_out'
);
create type sale_status as enum ('draft', 'completed', 'voided');
create type price_type as enum ('cash', 'credit');
create type payment_method as enum ('tunai', 'transfer', 'qris', 'kartu', 'campuran');
create type purchase_status as enum ('draft', 'posted', 'voided');
create type expense_status as enum ('active', 'voided');
create type customer_type as enum ('eceran', 'pertanian', 'reseller');
create type season_status as enum ('draft', 'active', 'closed');
create type credit_status as enum ('open', 'partial', 'paid', 'overdue', 'voided');
create type credit_entry_type as enum (
  'charge', 'payment', 'return', 'void_reversal', 'payment_reversal', 'adjustment'
);
create type markup_status as enum ('draft', 'approved');
create type block_source as enum ('auto', 'manual');

-- ============================================================
-- IDENTITAS & AKSES
-- ============================================================

create table profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  full_name    text not null,
  role         user_role not null default 'kasir',
  is_active    boolean not null default true,
  avatar_url   text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ============================================================
-- PENGATURAN
-- ============================================================

create table store_settings (
  id              uuid primary key default uuid_generate_v4(),
  store_name      text not null default 'Toko Pertanian',
  address         text,
  phone           text,
  logo_url        text,
  receipt_header  text,
  receipt_footer  text,
  paper_width     smallint not null default 80 check (paper_width in (58, 80)),
  timezone        text not null default 'Asia/Jakarta',
  currency        text not null default 'IDR',
  tx_prefix       text not null default 'TRX',
  tax_enabled     boolean not null default false,
  tax_rate        numeric(5,2) not null default 0,
  updated_at      timestamptz not null default now(),
  updated_by      uuid
);

-- ============================================================
-- KATALOG
-- ============================================================

create table categories (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null unique,
  color       text,
  icon        text,
  created_at  timestamptz not null default now()
);

create table brands (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null unique,
  created_at  timestamptz not null default now()
);

create table units (
  id              uuid primary key default uuid_generate_v4(),
  name            text not null unique,
  symbol          text not null,
  allow_decimal   boolean not null default false,
  decimal_places  smallint not null default 0,
  created_at      timestamptz not null default now()
);

create table products (
  id                   uuid primary key default uuid_generate_v4(),
  sku                  text not null,
  barcode              text,
  name                 text not null,
  category_id          uuid not null references categories(id),
  brand_id             uuid references brands(id),
  type                 product_type not null default 'lainnya',
  description          text,
  image_url            text,
  rack_location        text,
  registration_number  text,
  active_ingredient    text,
  is_subsidized        boolean not null default false,
  is_active            boolean not null default true,
  base_unit_id         uuid not null references units(id),
  avg_cost             numeric(18,4) not null default 0,
  min_stock            numeric(18,4) not null default 0,
  track_batch          boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid
);

-- SKU unik case-insensitive (pakai index, bukan inline constraint)
create unique index products_sku_unique on products (lower(sku));

-- Barcode unik hanya jika tidak null
create unique index products_barcode_unique on products (barcode) where barcode is not null;

-- Index pencarian produk dengan trigram
create index products_name_trgm on products using gin (name gin_trgm_ops);
create index products_sku_trgm  on products using gin (lower(sku) gin_trgm_ops);

create table product_units (
  id              uuid primary key default uuid_generate_v4(),
  product_id      uuid not null references products(id) on delete cascade,
  unit_id         uuid not null references units(id),
  factor_to_base  numeric(18,6) not null check (factor_to_base > 0),
  is_base         boolean not null default false,
  sellable        boolean not null default true,
  purchasable     boolean not null default true,
  cash_price      numeric(18,2) not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (product_id, unit_id)
);

-- Tepat satu satuan dasar per produk
create unique index product_units_one_base
  on product_units (product_id)
  where is_base = true;

-- ============================================================
-- INVENTORI
-- ============================================================

create table inventory_balances (
  id          uuid primary key default uuid_generate_v4(),
  product_id  uuid not null unique references products(id),
  on_hand     numeric(18,4) not null default 0 check (on_hand >= 0),
  updated_at  timestamptz not null default now()
);

create table inventory_movements (
  id                   uuid primary key default uuid_generate_v4(),
  product_id           uuid not null references products(id),
  movement_type        movement_type not null,
  base_qty_delta       numeric(18,4) not null,
  unit_cost            numeric(18,4) not null default 0,
  batch_id             uuid,
  ref_type             text,
  ref_id               uuid,
  reason               text,
  reverses_movement_id uuid references inventory_movements(id),
  created_by           uuid,
  created_at           timestamptz not null default now()
);

create index inv_movements_product_time on inventory_movements (product_id, created_at desc);
create index inv_movements_ref on inventory_movements (ref_type, ref_id);

-- ============================================================
-- PELANGGAN & SUPPLIER
-- ============================================================

create table customers (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null,
  phone       text,
  address     text,
  type        customer_type not null default 'eceran',
  notes       text,
  is_regular  boolean not null default false,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid
);

create table suppliers (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null,
  phone       text,
  address     text,
  notes       text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid
);

-- ============================================================
-- PENJUALAN
-- ============================================================

create table sales (
  id                uuid primary key default uuid_generate_v4(),
  number            text not null unique,
  idempotency_key   text not null unique,
  customer_id       uuid references customers(id),
  season_id         uuid,
  price_type        price_type not null default 'cash',
  status            sale_status not null default 'completed',
  subtotal          numeric(18,2) not null default 0,
  discount_total    numeric(18,2) not null default 0,
  tax_total         numeric(18,2) not null default 0,
  total             numeric(18,2) not null default 0,
  paid_total        numeric(18,2) not null default 0,
  shift_id          uuid,
  cashier_id        uuid,
  voided_by         uuid,
  voided_at         timestamptz,
  void_reason       text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index sales_customer_season on sales (customer_id, season_id, status);
create index sales_created_at on sales (created_at desc);
create index sales_cashier on sales (cashier_id);

create table sale_items (
  id                 uuid primary key default uuid_generate_v4(),
  sale_id            uuid not null references sales(id),
  product_id         uuid not null references products(id),
  unit_id            uuid not null references units(id),
  quantity           numeric(18,4) not null check (quantity > 0),
  conversion_factor  numeric(18,6) not null,
  base_quantity      numeric(18,4) not null,
  cash_unit_price    numeric(18,2) not null,
  credit_unit_price  numeric(18,2),
  markup_percent     numeric(5,2),
  unit_price_applied numeric(18,2) not null,
  discount           numeric(18,2) not null default 0,
  line_total         numeric(18,2) not null,
  unit_cost_snapshot numeric(18,4) not null default 0,
  created_at         timestamptz not null default now()
);

create index sale_items_sale    on sale_items (sale_id);
create index sale_items_product on sale_items (product_id);

create table sale_payments (
  id           uuid primary key default uuid_generate_v4(),
  sale_id      uuid not null references sales(id),
  method       payment_method not null,
  amount       numeric(18,2) not null check (amount > 0),
  reference    text,
  change_given numeric(18,2) not null default 0,
  created_at   timestamptz not null default now()
);

create table sale_returns (
  id               uuid primary key default uuid_generate_v4(),
  original_sale_id uuid not null references sales(id),
  number           text not null unique,
  reason           text not null,
  total            numeric(18,2) not null,
  refund_method    payment_method,
  status           text not null default 'completed',
  created_by       uuid,
  created_at       timestamptz not null default now()
);

create table sale_return_items (
  id              uuid primary key default uuid_generate_v4(),
  return_id       uuid not null references sale_returns(id),
  sale_item_id    uuid not null references sale_items(id),
  quantity        numeric(18,4) not null check (quantity > 0),
  base_quantity   numeric(18,4) not null,
  line_total      numeric(18,2) not null,
  restock         boolean not null default true,
  created_at      timestamptz not null default now()
);

-- ============================================================
-- PEMBELIAN
-- ============================================================

create table purchases (
  id              uuid primary key default uuid_generate_v4(),
  number          text not null unique,
  supplier_id     uuid not null references suppliers(id),
  status          purchase_status not null default 'draft',
  subtotal        numeric(18,2) not null default 0,
  discount        numeric(18,2) not null default 0,
  additional_cost numeric(18,2) not null default 0,
  total           numeric(18,2) not null default 0,
  invoice_number  text,
  invoice_date    date,
  notes           text,
  created_by      uuid,
  posted_by       uuid,
  posted_at       timestamptz,
  voided_by       uuid,
  voided_at       timestamptz,
  void_reason     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index purchases_supplier on purchases (supplier_id);
create index purchases_status   on purchases (status);

create table purchase_items (
  id          uuid primary key default uuid_generate_v4(),
  purchase_id uuid not null references purchases(id),
  product_id  uuid not null references products(id),
  unit_id     uuid not null references units(id),
  quantity    numeric(18,4) not null check (quantity > 0),
  unit_price  numeric(18,2) not null check (unit_price >= 0),
  discount    numeric(18,2) not null default 0,
  line_total  numeric(18,2) not null,
  created_at  timestamptz not null default now()
);

-- ============================================================
-- PENGELUARAN
-- ============================================================

create table expense_categories (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null unique,
  color       text,
  icon        text,
  created_at  timestamptz not null default now()
);

create table expenses (
  id           uuid primary key default uuid_generate_v4(),
  category_id  uuid not null references expense_categories(id),
  amount       numeric(18,2) not null check (amount > 0),
  method       payment_method not null,
  description  text not null,
  expense_date date not null,
  status       expense_status not null default 'active',
  receipt_url  text,
  voided_by    uuid,
  voided_at    timestamptz,
  void_reason  text,
  created_by   uuid,
  created_at   timestamptz not null default now()
);

create index expenses_date     on expenses (expense_date desc);
create index expenses_category on expenses (category_id);

-- ============================================================
-- BON / KREDIT MUSIMAN
-- ============================================================

create table harvest_seasons (
  id                  uuid primary key default uuid_generate_v4(),
  name                text not null,
  year                smallint not null,
  start_date          date not null,
  end_date            date not null,
  payment_start_date  date not null,
  payment_end_date    date not null,
  grace_days          smallint not null default 30,
  status              season_status not null default 'draft',
  created_by          uuid,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint seasons_dates_valid check (
    start_date <= end_date
    and payment_start_date <= payment_end_date
  )
);

-- Satu musim aktif pada satu waktu
create unique index seasons_one_active
  on harvest_seasons (status)
  where status = 'active';

-- FK dari sales ke harvest_seasons
alter table sales
  add constraint sales_season_fk
  foreign key (season_id) references harvest_seasons(id);

create table credit_markup_rates (
  id             uuid primary key default uuid_generate_v4(),
  percent        numeric(5,2) not null check (percent >= 0),
  rounding_rule  smallint not null default 1 check (rounding_rule in (1, 50, 100, 500)),
  effective_from date not null,
  status         markup_status not null default 'draft',
  approved_by    uuid,
  approved_at    timestamptz,
  created_by     uuid,
  created_at     timestamptz not null default now()
);

create table customer_season_stats (
  id                   uuid primary key default uuid_generate_v4(),
  customer_id          uuid not null references customers(id),
  season_id            uuid not null references harvest_seasons(id),
  valid_purchase_count integer not null default 0,
  eligible_for_credit  boolean not null default false,
  credit_limit         numeric(18,2) not null default 3000000,
  verified_by          uuid,
  verified_at          timestamptz,
  override_reason      text,
  updated_at           timestamptz not null default now(),
  unique (customer_id, season_id)
);

create table credit_sales (
  id                 uuid primary key default uuid_generate_v4(),
  sale_id            uuid not null unique references sales(id),
  customer_id        uuid not null references customers(id),
  season_id          uuid not null references harvest_seasons(id),
  cash_price_total   numeric(18,2) not null,
  markup_percent     numeric(5,2) not null,
  markup_amount      numeric(18,2) not null,
  credit_price_total numeric(18,2) not null,
  paid_amount        numeric(18,2) not null default 0,
  balance            numeric(18,2) not null,
  due_date           date not null,
  status             credit_status not null default 'open',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index credit_sales_customer_season on credit_sales (customer_id, season_id, status);

create table credit_payments (
  id           uuid primary key default uuid_generate_v4(),
  customer_id  uuid not null references customers(id),
  amount       numeric(18,2) not null check (amount > 0),
  payment_date date not null,
  method       payment_method not null,
  reference    text,
  notes        text,
  proof_url    text,
  received_by  uuid,
  voided_by    uuid,
  voided_at    timestamptz,
  void_reason  text,
  created_at   timestamptz not null default now()
);

create index credit_payments_customer on credit_payments (customer_id);
create index credit_payments_date     on credit_payments (payment_date desc);

create table credit_payment_allocations (
  id              uuid primary key default uuid_generate_v4(),
  payment_id      uuid not null references credit_payments(id),
  credit_sale_id  uuid not null references credit_sales(id),
  amount          numeric(18,2) not null check (amount > 0),
  created_at      timestamptz not null default now(),
  unique (payment_id, credit_sale_id)
);

create table credit_ledger_entries (
  id              uuid primary key default uuid_generate_v4(),
  customer_id     uuid not null references customers(id),
  season_id       uuid not null references harvest_seasons(id),
  credit_sale_id  uuid references credit_sales(id),
  entry_type      credit_entry_type not null,
  amount          numeric(18,2) not null,
  entry_date      date not null,
  ref_type        text,
  ref_id          uuid,
  created_by      uuid,
  created_at      timestamptz not null default now()
);

create index ledger_customer_season on credit_ledger_entries (customer_id, season_id);

create table customer_credit_blocks (
  id               uuid primary key default uuid_generate_v4(),
  customer_id      uuid not null references customers(id),
  source_season_id uuid references harvest_seasons(id),
  source           block_source not null default 'auto',
  reason           text not null,
  blocked_at       timestamptz not null default now(),
  blocked_by       uuid,
  unblocked_at     timestamptz,
  unblocked_by     uuid,
  unblock_reason   text
);

create index blocks_customer on customer_credit_blocks (customer_id);

-- ============================================================
-- AUDIT LOG
-- ============================================================

create table audit_logs (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid,
  user_name    text,
  action       text not null,
  entity_type  text not null,
  entity_id    uuid,
  old_values   jsonb,
  new_values   jsonb,
  reason       text,
  ip_address   inet,
  user_agent   text,
  created_at   timestamptz not null default now()
);

create index audit_entity     on audit_logs (entity_type, entity_id);
create index audit_user       on audit_logs (user_id, created_at desc);
create index audit_created_at on audit_logs (created_at desc);


-- ═══════════════════════════════════════

-- ============================================================
-- AgroPOS — Migration 002: Row Level Security (Fixed)
-- ============================================================

-- ─── Helper functions ────────────────────────────────────────
create or replace function get_my_role()
returns user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from profiles where id = auth.uid()
$$;

create or replace function is_role(r user_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and role = r and is_active = true
  )
$$;

create or replace function is_role_any(roles user_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles
    where id = auth.uid() and role = any(roles) and is_active = true
  )
$$;

-- ─── Enable RLS ───────────────────────────────────────────────
alter table profiles                   enable row level security;
alter table store_settings             enable row level security;
alter table categories                 enable row level security;
alter table brands                     enable row level security;
alter table units                      enable row level security;
alter table products                   enable row level security;
alter table product_units              enable row level security;
alter table inventory_balances         enable row level security;
alter table inventory_movements        enable row level security;
alter table customers                  enable row level security;
alter table suppliers                  enable row level security;
alter table sales                      enable row level security;
alter table sale_items                 enable row level security;
alter table sale_payments              enable row level security;
alter table sale_returns               enable row level security;
alter table sale_return_items          enable row level security;
alter table purchases                  enable row level security;
alter table purchase_items             enable row level security;
alter table expense_categories         enable row level security;
alter table expenses                   enable row level security;
alter table harvest_seasons            enable row level security;
alter table credit_markup_rates        enable row level security;
alter table customer_season_stats      enable row level security;
alter table credit_sales               enable row level security;
alter table credit_payments            enable row level security;
alter table credit_payment_allocations enable row level security;
alter table credit_ledger_entries      enable row level security;
alter table customer_credit_blocks     enable row level security;
alter table audit_logs                 enable row level security;

-- ─── PROFILES ─────────────────────────────────────────────────
create policy "profiles_select_own" on profiles for select using (id = auth.uid());
create policy "profiles_select_staff" on profiles for select using (is_role_any(array['owner','admin']::user_role[]));
create policy "profiles_update_own"   on profiles for update using (id = auth.uid());
create policy "profiles_update_owner" on profiles for update using (is_role('owner'));

-- ─── STORE SETTINGS ───────────────────────────────────────────
create policy "settings_select" on store_settings for select using (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));
create policy "settings_all"    on store_settings for all    using (is_role_any(array['owner','admin']::user_role[]));

-- ─── KATEGORI, MEREK, SATUAN ──────────────────────────────────
create policy "categories_select" on categories for select using (true);
create policy "categories_all"    on categories for all    using (is_role_any(array['owner','admin']::user_role[]));

create policy "brands_select" on brands for select using (true);
create policy "brands_all"    on brands for all    using (is_role_any(array['owner','admin']::user_role[]));

create policy "units_select" on units for select using (true);
create policy "units_all"    on units for all    using (is_role_any(array['owner','admin']::user_role[]));

-- ─── PRODUK ───────────────────────────────────────────────────
create policy "products_select" on products for select
  using (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));
create policy "products_insert" on products for insert
  with check (is_role_any(array['owner','admin']::user_role[]));
create policy "products_update" on products for update
  using (is_role_any(array['owner','admin']::user_role[]));

create policy "product_units_select" on product_units for select
  using (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));
create policy "product_units_all"    on product_units for all
  using (is_role_any(array['owner','admin']::user_role[]));

-- ─── INVENTORI ────────────────────────────────────────────────
create policy "inv_balances_select" on inventory_balances for select
  using (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));
create policy "inv_balances_update" on inventory_balances for update
  using (is_role_any(array['owner','admin','gudang']::user_role[]));

create policy "inv_movements_select" on inventory_movements for select
  using (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));
create policy "inv_movements_insert" on inventory_movements for insert
  with check (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));

-- ─── PELANGGAN & SUPPLIER ─────────────────────────────────────
create policy "customers_select" on customers for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "customers_insert" on customers for insert
  with check (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "customers_update" on customers for update
  using (is_role_any(array['owner','admin']::user_role[]));

create policy "suppliers_select" on suppliers for select
  using (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));
create policy "suppliers_all"    on suppliers for all
  using (is_role_any(array['owner','admin']::user_role[]));

-- ─── PENJUALAN ────────────────────────────────────────────────
create policy "sales_select_staff"  on sales for select
  using (is_role_any(array['owner','admin']::user_role[]));
create policy "sales_select_kasir"  on sales for select
  using (cashier_id = auth.uid() and is_role('kasir'));
create policy "sales_insert"        on sales for insert
  with check (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "sales_update"        on sales for update
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "sale_items_select" on sale_items for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "sale_items_insert" on sale_items for insert
  with check (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "sale_payments_select" on sale_payments for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "sale_payments_insert" on sale_payments for insert
  with check (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "sale_returns_select" on sale_returns for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "sale_returns_insert" on sale_returns for insert
  with check (is_role_any(array['owner','admin']::user_role[]));

create policy "sale_return_items_select" on sale_return_items for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "sale_return_items_insert" on sale_return_items for insert
  with check (is_role_any(array['owner','admin']::user_role[]));

-- ─── PEMBELIAN ────────────────────────────────────────────────
create policy "purchases_select" on purchases for select
  using (is_role_any(array['owner','admin','gudang']::user_role[]));
create policy "purchases_all"    on purchases for all
  using (is_role_any(array['owner','admin','gudang']::user_role[]));

create policy "purchase_items_select" on purchase_items for select
  using (is_role_any(array['owner','admin','gudang']::user_role[]));
create policy "purchase_items_insert" on purchase_items for insert
  with check (is_role_any(array['owner','admin','gudang']::user_role[]));

-- ─── PENGELUARAN ──────────────────────────────────────────────
create policy "expense_categories_select" on expense_categories for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "expense_categories_all"    on expense_categories for all
  using (is_role_any(array['owner','admin']::user_role[]));

create policy "expenses_select_staff" on expenses for select
  using (is_role_any(array['owner','admin']::user_role[]));
create policy "expenses_select_kasir" on expenses for select
  using (created_by = auth.uid() and is_role('kasir'));
create policy "expenses_all"          on expenses for all
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

-- ─── BON / KREDIT ─────────────────────────────────────────────
create policy "seasons_select" on harvest_seasons for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "seasons_all"    on harvest_seasons for all
  using (is_role('owner'));

create policy "markup_rates_select" on credit_markup_rates for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "markup_rates_all"    on credit_markup_rates for all
  using (is_role('owner'));

create policy "cust_season_stats_select" on customer_season_stats for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "cust_season_stats_all"    on customer_season_stats for all
  using (is_role_any(array['owner','admin']::user_role[]));

create policy "credit_sales_select" on credit_sales for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "credit_sales_all"    on credit_sales for all
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "credit_payments_select" on credit_payments for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "credit_payments_all"    on credit_payments for all
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "credit_allocations_select" on credit_payment_allocations for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "credit_allocations_insert" on credit_payment_allocations for insert
  with check (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "ledger_select" on credit_ledger_entries for select
  using (is_role_any(array['owner','admin']::user_role[]));
create policy "ledger_insert" on credit_ledger_entries for insert
  with check (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "blocks_select" on customer_credit_blocks for select
  using (is_role_any(array['owner','admin']::user_role[]));
create policy "blocks_all"    on customer_credit_blocks for all
  using (is_role_any(array['owner','admin']::user_role[]));

-- ─── AUDIT LOG ────────────────────────────────────────────────
create policy "audit_select" on audit_logs for select
  using (is_role_any(array['owner','admin']::user_role[]));
create policy "audit_insert" on audit_logs for insert
  with check (true);


-- ═══════════════════════════════════════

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
    case when p_delta > 0 then 'adjustment_in'::movement_type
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
