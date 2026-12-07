-- ============================================================
-- AgroPOS — Migration 001: Initial Schema
-- PRD v2.0, Bagian 11 (Model Data)
-- ============================================================

-- Enable extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pg_trgm";   -- for trigram search on products
create extension if not exists "btree_gist"; -- for exclusion constraints on date ranges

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
  'charge', 'payment', 'return', 'void_reversal',
  'payment_reversal', 'adjustment'
);
create type markup_status as enum ('draft', 'approved');
create type block_source as enum ('auto', 'manual');

-- ============================================================
-- IDENTITAS & AKSES
-- ============================================================

-- profiles (extends auth.users dari Supabase Auth)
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
  updated_by      uuid references profiles(id)
);

-- Hanya satu baris pengaturan toko
create unique index store_settings_singleton on store_settings ((true));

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
  registration_number  text,       -- untuk pestisida
  active_ingredient    text,       -- untuk pestisida
  is_subsidized        boolean not null default false,
  is_active            boolean not null default true,
  base_unit_id         uuid not null references units(id),
  avg_cost             numeric(18,4) not null default 0,
  min_stock            numeric(18,4) not null default 0,
  track_batch          boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid references profiles(id),

  -- SKU unik, tidak case-sensitive
  constraint products_sku_unique unique (lower(sku))
);

-- Barcode unik hanya jika tidak null
create unique index products_barcode_unique on products (barcode) where barcode is not null;

-- Index pencarian produk dengan trigram
create index products_name_trgm on products using gin (name gin_trgm_ops);
create index products_sku_trgm  on products using gin (lower(sku) gin_trgm_ops);

-- Satuan per produk (konversi)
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
  on_hand     numeric(18,4) not null default 0,
  updated_at  timestamptz not null default now(),

  constraint inventory_balances_non_negative check (on_hand >= 0)
);

create table inventory_movements (
  id                   uuid primary key default uuid_generate_v4(),
  product_id           uuid not null references products(id),
  movement_type        movement_type not null,
  base_qty_delta       numeric(18,4) not null,  -- positif = masuk, negatif = keluar
  unit_cost            numeric(18,4) not null default 0,
  batch_id             uuid,                    -- untuk batch tracking (R3)
  ref_type             text,                    -- 'sale', 'purchase', 'adjustment', dll.
  ref_id               uuid,
  reason               text,
  reverses_movement_id uuid references inventory_movements(id),
  created_by           uuid references profiles(id),
  created_at           timestamptz not null default now()
  -- NO UPDATE, NO DELETE — append-only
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
  created_by  uuid references profiles(id)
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
  created_by  uuid references profiles(id)
);

-- ============================================================
-- PENJUALAN
-- ============================================================

create table sales (
  id                uuid primary key default uuid_generate_v4(),
  number            text not null unique,
  idempotency_key   text not null unique,  -- mencegah double submit
  customer_id       uuid references customers(id),
  season_id         uuid,                  -- FK ke harvest_seasons, ditambah nanti
  price_type        price_type not null default 'cash',
  status            sale_status not null default 'completed',
  subtotal          numeric(18,2) not null default 0,
  discount_total    numeric(18,2) not null default 0,
  tax_total         numeric(18,2) not null default 0,
  total             numeric(18,2) not null default 0,
  paid_total        numeric(18,2) not null default 0,
  shift_id          uuid,                  -- FK ke cash_shifts (R3)
  cashier_id        uuid references profiles(id),
  voided_by         uuid references profiles(id),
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
  credit_unit_price  numeric(18,2),         -- null untuk transaksi tunai
  markup_percent     numeric(5,2),
  unit_price_applied numeric(18,2) not null,
  discount           numeric(18,2) not null default 0,
  line_total         numeric(18,2) not null,
  unit_cost_snapshot numeric(18,4) not null default 0,  -- HPP snapshot
  created_at         timestamptz not null default now()
);

create index sale_items_sale on sale_items (sale_id);
create index sale_items_product on sale_items (product_id);

create table sale_payments (
  id          uuid primary key default uuid_generate_v4(),
  sale_id     uuid not null references sales(id),
  method      payment_method not null,
  amount      numeric(18,2) not null check (amount > 0),
  reference   text,
  change_given numeric(18,2) not null default 0,
  created_at  timestamptz not null default now()
);

create table sale_returns (
  id              uuid primary key default uuid_generate_v4(),
  original_sale_id uuid not null references sales(id),
  number          text not null unique,
  reason          text not null,
  total           numeric(18,2) not null,
  refund_method   payment_method,
  status          text not null default 'completed',
  created_by      uuid references profiles(id),
  created_at      timestamptz not null default now()
);

create table sale_return_items (
  id              uuid primary key default uuid_generate_v4(),
  return_id       uuid not null references sale_returns(id),
  sale_item_id    uuid not null references sale_items(id),
  quantity        numeric(18,4) not null check (quantity > 0),
  base_quantity   numeric(18,4) not null,
  line_total      numeric(18,2) not null,
  restock         boolean not null default true,  -- kembali ke stok atau tidak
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
  created_by      uuid references profiles(id),
  posted_by       uuid references profiles(id),
  posted_at       timestamptz,
  voided_by       uuid references profiles(id),
  voided_at       timestamptz,
  void_reason     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  -- Tolak faktur ganda per supplier
  constraint purchases_unique_invoice unique (supplier_id, invoice_number)
    deferrable initially deferred
);

create index purchases_supplier on purchases (supplier_id);
create index purchases_status on purchases (status);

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
  voided_by    uuid references profiles(id),
  voided_at    timestamptz,
  void_reason  text,
  created_by   uuid references profiles(id),
  created_at   timestamptz not null default now()
);

create index expenses_date on expenses (expense_date desc);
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
  created_by          uuid references profiles(id),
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

-- Rentang transaksi tidak boleh tumpang tindih (exclusion constraint)
create index seasons_daterange on harvest_seasons
  using gist (daterange(start_date, end_date, '[]'));

-- FK dari sales ke harvest_seasons
alter table sales
  add constraint sales_season_fk
  foreign key (season_id) references harvest_seasons(id);

-- Markup bon berversi
create table credit_markup_rates (
  id            uuid primary key default uuid_generate_v4(),
  percent       numeric(5,2) not null check (percent >= 0),
  rounding_rule smallint not null default 1 check (rounding_rule in (1, 50, 100, 500)),
  effective_from date not null,
  status        markup_status not null default 'draft',
  approved_by   uuid references profiles(id),
  approved_at   timestamptz,
  created_by    uuid references profiles(id),
  created_at    timestamptz not null default now()
);

-- Statistik eligibility per pelanggan per musim
create table customer_season_stats (
  id                   uuid primary key default uuid_generate_v4(),
  customer_id          uuid not null references customers(id),
  season_id            uuid not null references harvest_seasons(id),
  valid_purchase_count integer not null default 0,
  eligible_for_credit  boolean not null default false,
  credit_limit         numeric(18,2) not null default 3000000,
  verified_by          uuid references profiles(id),
  verified_at          timestamptz,
  override_reason      text,
  updated_at           timestamptz not null default now(),

  unique (customer_id, season_id)
);

-- Bon (credit sales)
create table credit_sales (
  id                uuid primary key default uuid_generate_v4(),
  sale_id           uuid not null unique references sales(id),
  customer_id       uuid not null references customers(id),
  season_id         uuid not null references harvest_seasons(id),
  cash_price_total  numeric(18,2) not null,
  markup_percent    numeric(5,2) not null,
  markup_amount     numeric(18,2) not null,
  credit_price_total numeric(18,2) not null,
  paid_amount       numeric(18,2) not null default 0,  -- cache dari ledger
  balance           numeric(18,2) not null,             -- cache dari ledger
  due_date          date not null,
  status            credit_status not null default 'open',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index credit_sales_customer_season on credit_sales (customer_id, season_id, status);

-- Pembayaran / cicilan bon
create table credit_payments (
  id           uuid primary key default uuid_generate_v4(),
  customer_id  uuid not null references customers(id),
  amount       numeric(18,2) not null check (amount > 0),
  payment_date date not null,
  method       payment_method not null,
  reference    text,
  notes        text,
  proof_url    text,
  received_by  uuid references profiles(id),
  voided_by    uuid references profiles(id),
  voided_at    timestamptz,
  void_reason  text,
  created_at   timestamptz not null default now()
);

create index credit_payments_customer on credit_payments (customer_id);
create index credit_payments_date on credit_payments (payment_date desc);

-- Alokasi pembayaran ke bon tertentu
create table credit_payment_allocations (
  id              uuid primary key default uuid_generate_v4(),
  payment_id      uuid not null references credit_payments(id),
  credit_sale_id  uuid not null references credit_sales(id),
  amount          numeric(18,2) not null check (amount > 0),
  created_at      timestamptz not null default now(),

  unique (payment_id, credit_sale_id)
);

-- Ledger bon — append-only
create table credit_ledger_entries (
  id              uuid primary key default uuid_generate_v4(),
  customer_id     uuid not null references customers(id),
  season_id       uuid not null references harvest_seasons(id),
  credit_sale_id  uuid references credit_sales(id),
  entry_type      credit_entry_type not null,
  amount          numeric(18,2) not null,  -- positif = tagihan, negatif = bayar/retur
  entry_date      date not null,
  ref_type        text,
  ref_id          uuid,
  created_by      uuid references profiles(id),
  created_at      timestamptz not null default now()
);

create index ledger_customer_season on credit_ledger_entries (customer_id, season_id);

-- Blokir bon pelanggan
create table customer_credit_blocks (
  id               uuid primary key default uuid_generate_v4(),
  customer_id      uuid not null references customers(id),
  source_season_id uuid references harvest_seasons(id),
  source           block_source not null default 'auto',
  reason           text not null,
  blocked_at       timestamptz not null default now(),
  blocked_by       uuid references profiles(id),
  unblocked_at     timestamptz,
  unblocked_by     uuid references profiles(id),
  unblock_reason   text
);

create index blocks_customer on customer_credit_blocks (customer_id);

-- ============================================================
-- AUDIT LOG
-- ============================================================

create table audit_logs (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid references profiles(id),
  user_name    text,
  action       text not null,          -- 'create', 'update', 'delete', 'void', 'login', dll.
  entity_type  text not null,          -- 'product', 'sale', 'credit_payment', dll.
  entity_id    uuid,
  old_values   jsonb,
  new_values   jsonb,
  reason       text,
  ip_address   inet,
  user_agent   text,
  created_at   timestamptz not null default now()
);

create index audit_entity on audit_logs (entity_type, entity_id);
create index audit_user on audit_logs (user_id, created_at desc);
create index audit_created_at on audit_logs (created_at desc);
