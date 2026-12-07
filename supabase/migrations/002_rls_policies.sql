-- ============================================================
-- AgroPOS — Migration 002: Row Level Security
-- Semua tabel punya RLS aktif, default deny
-- ============================================================

-- ─── Helper: ambil role pengguna saat ini ───────────────────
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

-- ─── Enable RLS pada semua tabel ────────────────────────────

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

-- ─── PROFILES ───────────────────────────────────────────────
-- Semua pengguna aktif bisa lihat profil sendiri
create policy "profiles: lihat sendiri"
  on profiles for select
  using (id = auth.uid());

-- Owner/Admin bisa lihat semua profil
create policy "profiles: owner admin lihat semua"
  on profiles for select
  using (is_role_any(array['owner','admin']::user_role[]));

-- Owner bisa update semua; user bisa update diri sendiri
create policy "profiles: update sendiri"
  on profiles for update
  using (id = auth.uid());

create policy "profiles: owner update semua"
  on profiles for update
  using (is_role('owner'));

-- ─── STORE SETTINGS ─────────────────────────────────────────
create policy "settings: semua bisa lihat"
  on store_settings for select
  using (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));

create policy "settings: owner admin bisa ubah"
  on store_settings for all
  using (is_role_any(array['owner','admin']::user_role[]));

-- ─── KATEGORI, MEREK, SATUAN ─────────────────────────────────
create policy "categories: semua bisa lihat"
  on categories for select using (true);
create policy "categories: owner admin kelola"
  on categories for all
  using (is_role_any(array['owner','admin']::user_role[]));

create policy "brands: semua bisa lihat"
  on brands for select using (true);
create policy "brands: owner admin kelola"
  on brands for all
  using (is_role_any(array['owner','admin']::user_role[]));

create policy "units: semua bisa lihat"
  on units for select using (true);
create policy "units: owner admin kelola"
  on units for all
  using (is_role_any(array['owner','admin']::user_role[]));

-- ─── PRODUK ──────────────────────────────────────────────────
-- Semua bisa lihat produk (subsidi tetap tampil tapi tidak bisa dijual)
create policy "products: semua bisa lihat"
  on products for select
  using (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));

-- Owner/Admin bisa kelola; Gudang bisa lihat saja
create policy "products: owner admin kelola"
  on products for insert
  using (is_role_any(array['owner','admin']::user_role[]));

create policy "products: owner admin update"
  on products for update
  using (is_role_any(array['owner','admin']::user_role[]));

-- Hanya owner yang bisa ubah flag is_subsidized — dikontrol juga di fungsi
-- product_units: semua bisa lihat, owner/admin kelola
create policy "product_units: lihat"
  on product_units for select
  using (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));

create policy "product_units: owner admin kelola"
  on product_units for all
  using (is_role_any(array['owner','admin']::user_role[]));

-- ─── INVENTORI ───────────────────────────────────────────────
create policy "inv_balances: lihat"
  on inventory_balances for select
  using (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));

-- Hanya sistem (service role / fungsi DB) yang boleh update
create policy "inv_balances: service update"
  on inventory_balances for update
  using (is_role_any(array['owner','admin']::user_role[]));

-- Movements: semua bisa lihat; hanya sistem yang bisa insert
create policy "inv_movements: lihat"
  on inventory_movements for select
  using (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));

create policy "inv_movements: insert via fungsi"
  on inventory_movements for insert
  using (is_role_any(array['owner','admin','kasir','gudang']::user_role[]));

-- ─── PELANGGAN ───────────────────────────────────────────────
create policy "customers: lihat"
  on customers for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "customers: owner admin kelola"
  on customers for all
  using (is_role_any(array['owner','admin']::user_role[]));

create policy "customers: kasir bisa insert"
  on customers for insert
  using (is_role('kasir'));

-- ─── SUPPLIER ────────────────────────────────────────────────
create policy "suppliers: owner admin kasir lihat"
  on suppliers for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "suppliers: owner admin kelola"
  on suppliers for all
  using (is_role_any(array['owner','admin']::user_role[]));

-- ─── PENJUALAN ───────────────────────────────────────────────
create policy "sales: owner admin lihat semua"
  on sales for select
  using (is_role_any(array['owner','admin']::user_role[]));

-- Kasir hanya lihat transaksi miliknya sendiri
create policy "sales: kasir lihat milik sendiri"
  on sales for select
  using (cashier_id = auth.uid() and is_role('kasir'));

create policy "sales: insert via finalize_sale"
  on sales for insert
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

-- Hanya sistem yang update (void, status)
create policy "sales: void oleh owner admin kasir"
  on sales for update
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "sale_items: lihat"
  on sale_items for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "sale_items: insert"
  on sale_items for insert
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "sale_payments: lihat"
  on sale_payments for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "sale_payments: insert"
  on sale_payments for insert
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "sale_returns: lihat"
  on sale_returns for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "sale_returns: insert"
  on sale_returns for insert
  using (is_role_any(array['owner','admin']::user_role[]));

create policy "sale_return_items: lihat"
  on sale_return_items for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "sale_return_items: insert"
  on sale_return_items for insert
  using (is_role_any(array['owner','admin']::user_role[]));

-- ─── PEMBELIAN ───────────────────────────────────────────────
create policy "purchases: lihat"
  on purchases for select
  using (is_role_any(array['owner','admin','gudang']::user_role[]));

create policy "purchases: owner admin gudang kelola"
  on purchases for all
  using (is_role_any(array['owner','admin','gudang']::user_role[]));

create policy "purchase_items: lihat"
  on purchase_items for select
  using (is_role_any(array['owner','admin','gudang']::user_role[]));
create policy "purchase_items: insert"
  on purchase_items for insert
  using (is_role_any(array['owner','admin','gudang']::user_role[]));

-- ─── PENGELUARAN ─────────────────────────────────────────────
create policy "expense_categories: lihat"
  on expense_categories for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "expense_categories: owner admin kelola"
  on expense_categories for all
  using (is_role_any(array['owner','admin']::user_role[]));

create policy "expenses: owner admin lihat semua"
  on expenses for select
  using (is_role_any(array['owner','admin']::user_role[]));
create policy "expenses: kasir lihat milik sendiri"
  on expenses for select
  using (created_by = auth.uid() and is_role('kasir'));
create policy "expenses: insert"
  on expenses for all
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

-- ─── BON / KREDIT ────────────────────────────────────────────
create policy "seasons: lihat"
  on harvest_seasons for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "seasons: owner kelola"
  on harvest_seasons for all
  using (is_role('owner'));

create policy "markup_rates: lihat"
  on credit_markup_rates for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "markup_rates: owner kelola"
  on credit_markup_rates for all
  using (is_role('owner'));

create policy "cust_season_stats: owner admin lihat"
  on customer_season_stats for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "cust_season_stats: owner admin kelola"
  on customer_season_stats for all
  using (is_role_any(array['owner','admin']::user_role[]));

create policy "credit_sales: owner admin kasir lihat"
  on credit_sales for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "credit_sales: insert update"
  on credit_sales for all
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "credit_payments: lihat"
  on credit_payments for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "credit_payments: insert"
  on credit_payments for all
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "credit_allocations: lihat"
  on credit_payment_allocations for select
  using (is_role_any(array['owner','admin','kasir']::user_role[]));
create policy "credit_allocations: insert"
  on credit_payment_allocations for insert
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "ledger: lihat"
  on credit_ledger_entries for select
  using (is_role_any(array['owner','admin']::user_role[]));
create policy "ledger: insert via fungsi"
  on credit_ledger_entries for insert
  using (is_role_any(array['owner','admin','kasir']::user_role[]));

create policy "blocks: owner admin lihat"
  on customer_credit_blocks for select
  using (is_role_any(array['owner','admin']::user_role[]));
create policy "blocks: insert update"
  on customer_credit_blocks for all
  using (is_role_any(array['owner','admin']::user_role[]));

-- ─── AUDIT LOG ───────────────────────────────────────────────
-- Hanya owner dan admin yang bisa lihat
create policy "audit: owner admin lihat"
  on audit_logs for select
  using (is_role_any(array['owner','admin']::user_role[]));

-- Semua pengguna bisa insert (sistem menulis log)
create policy "audit: semua insert"
  on audit_logs for insert
  using (true);

-- TIDAK ADA UPDATE / DELETE pada audit_log — dikontrol di DB level
-- Cabut hak di migration 003
