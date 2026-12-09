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
