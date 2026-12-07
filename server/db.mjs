// AgroPOS Local Database — PGlite (PostgreSQL in Node.js)
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

let _db = null;

export async function getDb() {
  if (_db) return _db;

  console.log('⏳ Initializing PGlite database...');
  _db = await PGlite.create('./server/data');

  // Run migrations
  await runMigrations(_db);
  await runSeed(_db);

  console.log('✅ Database ready');
  return _db;
}

async function runMigrations(db) {
  // Check if already migrated
  const check = await db.query(`
    SELECT EXISTS (
      SELECT FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'products'
    )
  `).catch(() => ({ rows: [{ exists: false }] }));

  if (check.rows[0].exists) {
    console.log('✅ Schema already exists, skipping migration');
    return;
  }

  console.log('📦 Running schema migration...');
  await db.exec(SCHEMA_SQL);
  console.log('✅ Schema created');
}

async function runSeed(db) {
  const check = await db.query(`SELECT COUNT(*) as n FROM products`).catch(() => ({ rows: [{ n: '0' }] }));
  if (parseInt(check.rows[0].n) > 0) {
    console.log('✅ Seed data already exists');
    return;
  }

  console.log('🌱 Seeding data...');
  await db.exec(SEED_SQL);
  console.log('✅ Seed data inserted');
}

// ─── Inline schema (simplified, without Supabase-specific features) ──────────
const SCHEMA_SQL = `
-- Enums as text for PGlite compatibility
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL UNIQUE,
  color TEXT,
  icon TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS brands (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS units (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL UNIQUE,
  symbol TEXT NOT NULL,
  allow_decimal BOOLEAN NOT NULL DEFAULT false,
  decimal_places SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  sku TEXT NOT NULL,
  barcode TEXT,
  name TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  brand_id TEXT REFERENCES brands(id),
  type TEXT NOT NULL DEFAULT 'lainnya',
  description TEXT,
  image_url TEXT,
  rack_location TEXT,
  registration_number TEXT,
  active_ingredient TEXT,
  is_subsidized BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  base_unit_id TEXT NOT NULL REFERENCES units(id),
  avg_cost NUMERIC(18,4) NOT NULL DEFAULT 0,
  min_stock NUMERIC(18,4) NOT NULL DEFAULT 0,
  track_batch BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS product_units (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  unit_id TEXT NOT NULL REFERENCES units(id),
  factor_to_base NUMERIC(18,6) NOT NULL CHECK (factor_to_base > 0),
  is_base BOOLEAN NOT NULL DEFAULT false,
  sellable BOOLEAN NOT NULL DEFAULT true,
  purchasable BOOLEAN NOT NULL DEFAULT true,
  cash_price NUMERIC(18,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (product_id, unit_id)
);

CREATE TABLE IF NOT EXISTS inventory_balances (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  product_id TEXT NOT NULL UNIQUE REFERENCES products(id),
  on_hand NUMERIC(18,4) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  product_id TEXT NOT NULL REFERENCES products(id),
  movement_type TEXT NOT NULL,
  base_qty_delta NUMERIC(18,4) NOT NULL,
  unit_cost NUMERIC(18,4) NOT NULL DEFAULT 0,
  ref_type TEXT,
  ref_id TEXT,
  reason TEXT,
  reverses_movement_id TEXT,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  type TEXT NOT NULL DEFAULT 'eceran',
  notes TEXT,
  is_regular BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS harvest_seasons (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL,
  year SMALLINT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  payment_start_date DATE NOT NULL,
  payment_end_date DATE NOT NULL,
  grace_days SMALLINT NOT NULL DEFAULT 30,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS credit_markup_rates (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  percent NUMERIC(5,2) NOT NULL,
  rounding_rule SMALLINT NOT NULL DEFAULT 1,
  effective_from DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sales (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  number TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  customer_id TEXT REFERENCES customers(id),
  season_id TEXT REFERENCES harvest_seasons(id),
  price_type TEXT NOT NULL DEFAULT 'cash',
  status TEXT NOT NULL DEFAULT 'completed',
  subtotal NUMERIC(18,2) NOT NULL DEFAULT 0,
  discount_total NUMERIC(18,2) NOT NULL DEFAULT 0,
  tax_total NUMERIC(18,2) NOT NULL DEFAULT 0,
  total NUMERIC(18,2) NOT NULL DEFAULT 0,
  paid_total NUMERIC(18,2) NOT NULL DEFAULT 0,
  cashier_id TEXT,
  voided_by TEXT,
  voided_at TIMESTAMPTZ,
  void_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sale_items (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  sale_id TEXT NOT NULL REFERENCES sales(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  unit_id TEXT NOT NULL REFERENCES units(id),
  quantity NUMERIC(18,4) NOT NULL,
  conversion_factor NUMERIC(18,6) NOT NULL,
  base_quantity NUMERIC(18,4) NOT NULL,
  cash_unit_price NUMERIC(18,2) NOT NULL,
  credit_unit_price NUMERIC(18,2),
  markup_percent NUMERIC(5,2),
  unit_price_applied NUMERIC(18,2) NOT NULL,
  discount NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(18,2) NOT NULL,
  unit_cost_snapshot NUMERIC(18,4) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sale_payments (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  sale_id TEXT NOT NULL REFERENCES sales(id),
  method TEXT NOT NULL,
  amount NUMERIC(18,2) NOT NULL,
  reference TEXT,
  change_given NUMERIC(18,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  number TEXT NOT NULL UNIQUE,
  supplier_id TEXT NOT NULL REFERENCES suppliers(id),
  status TEXT NOT NULL DEFAULT 'draft',
  subtotal NUMERIC(18,2) NOT NULL DEFAULT 0,
  discount NUMERIC(18,2) NOT NULL DEFAULT 0,
  additional_cost NUMERIC(18,2) NOT NULL DEFAULT 0,
  total NUMERIC(18,2) NOT NULL DEFAULT 0,
  invoice_number TEXT,
  invoice_date DATE,
  notes TEXT,
  created_by TEXT,
  posted_by TEXT,
  posted_at TIMESTAMPTZ,
  voided_by TEXT,
  voided_at TIMESTAMPTZ,
  void_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS purchase_items (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  purchase_id TEXT NOT NULL REFERENCES purchases(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  unit_id TEXT NOT NULL REFERENCES units(id),
  quantity NUMERIC(18,4) NOT NULL,
  unit_price NUMERIC(18,2) NOT NULL,
  discount NUMERIC(18,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(18,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expense_categories (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name TEXT NOT NULL UNIQUE,
  color TEXT,
  icon TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  category_id TEXT NOT NULL REFERENCES expense_categories(id),
  amount NUMERIC(18,2) NOT NULL,
  method TEXT NOT NULL,
  description TEXT NOT NULL,
  expense_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  receipt_url TEXT,
  created_by TEXT,
  voided_by TEXT,
  voided_at TIMESTAMPTZ,
  void_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'kasir',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT,
  user_name TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  old_values JSONB,
  new_values JSONB,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS credit_sales (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  sale_id TEXT NOT NULL UNIQUE REFERENCES sales(id),
  customer_id TEXT NOT NULL REFERENCES customers(id),
  season_id TEXT NOT NULL REFERENCES harvest_seasons(id),
  cash_price_total NUMERIC(18,2) NOT NULL,
  markup_percent NUMERIC(5,2) NOT NULL,
  markup_amount NUMERIC(18,2) NOT NULL,
  credit_price_total NUMERIC(18,2) NOT NULL,
  paid_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
  balance NUMERIC(18,2) NOT NULL,
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS credit_payments (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  amount NUMERIC(18,2) NOT NULL,
  payment_date DATE NOT NULL,
  method TEXT NOT NULL,
  reference TEXT,
  notes TEXT,
  proof_url TEXT,
  received_by TEXT,
  voided_by TEXT,
  voided_at TIMESTAMPTZ,
  void_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customer_credit_blocks (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  source_season_id TEXT,
  source TEXT NOT NULL DEFAULT 'auto',
  reason TEXT NOT NULL,
  blocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  blocked_by TEXT,
  unblocked_at TIMESTAMPTZ,
  unblocked_by TEXT,
  unblock_reason TEXT
);

CREATE TABLE IF NOT EXISTS customer_season_stats (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  customer_id TEXT NOT NULL REFERENCES customers(id),
  season_id TEXT NOT NULL REFERENCES harvest_seasons(id),
  valid_purchase_count INTEGER NOT NULL DEFAULT 0,
  eligible_for_credit BOOLEAN NOT NULL DEFAULT false,
  credit_limit NUMERIC(18,2) NOT NULL DEFAULT 3000000,
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  override_reason TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (customer_id, season_id)
);
`;

// ─── Seed data ────────────────────────────────────────────────────────────────
const SEED_SQL = `
INSERT INTO categories (id, name, color, icon) VALUES
  ('cat-pupuk',    'Pupuk',          '#16a34a', '🌱'),
  ('cat-benih',    'Benih',          '#0ea5e9', '🌾'),
  ('cat-pest',     'Pestisida',      '#f97316', '🧪'),
  ('cat-alat',     'Alat Pertanian', '#8b5cf6', '🔧'),
  ('cat-pakan',    'Pakan Ternak',   '#ec4899', '🌽'),
  ('cat-lain',     'Lainnya',        '#64748b', '📦');

INSERT INTO units (id, name, symbol, allow_decimal, decimal_places) VALUES
  ('unit-kg',   'Kilogram',  'kg',   true,  2),
  ('unit-gr',   'Gram',      'gr',   true,  0),
  ('unit-ltr',  'Liter',     'L',    true,  2),
  ('unit-ml',   'Mililiter', 'ml',   true,  0),
  ('unit-sak',  'Sak',       'sak',  false, 0),
  ('unit-btl',  'Botol',     'btl',  false, 0),
  ('unit-bgks', 'Bungkus',   'bgks', false, 0),
  ('unit-pack', 'Pack',      'pack', false, 0),
  ('unit-pcs',  'Pcs',       'pcs',  false, 0);

INSERT INTO suppliers (id, name, phone, address) VALUES
  ('sup-01', 'PT Petrokimia Gresik', '03188123456', 'Gresik, Jawa Timur'),
  ('sup-02', 'PT Bayer Indonesia',   '02121234567', 'Jakarta Selatan'),
  ('sup-03', 'UD Benih Unggul',      '02234567890', 'Bandung'),
  ('sup-04', 'PT Charoen Pokphand',  '02198765432', 'Tangerang');

INSERT INTO products (id, sku, barcode, name, category_id, type, is_subsidized, is_active, base_unit_id, avg_cost, min_stock) VALUES
  ('prod-01', 'NPK-001',  '8990123001234', 'Pupuk NPK Phonska 50kg',    'cat-pupuk', 'pupuk',     false, true, 'unit-kg',  10500, 100),
  ('prod-02', 'UREA-001', '8990123001235', 'Pupuk Urea Non-Subsidi',    'cat-pupuk', 'pupuk',     false, true, 'unit-kg',  8200,  150),
  ('prod-03', 'BENIH-001','8990123002001', 'Benih Padi IR64 5kg',       'cat-benih', 'benih',     false, true, 'unit-kg',  18000, 50),
  ('prod-04', 'PEST-001', '8990123003001', 'Pestisida Roundup 1L',      'cat-pest',  'pestisida', false, true, 'unit-ltr', 65000, 20),
  ('prod-05', 'ALAT-001', NULL,            'Cangkul Baja',              'cat-alat',  'alat',      false, true, 'unit-pcs', 55000, 10),
  ('prod-06', 'SUB-001',  NULL,            'Pupuk NPK Bersubsidi',      'cat-pupuk', 'pupuk',     true,  true, 'unit-kg',  0,     0),
  ('prod-07', 'PAKAN-001',NULL,            'Pakan Ayam Broiler 50kg',   'cat-pakan', 'pakan',     false, true, 'unit-kg',  7800,  200),
  ('prod-08', 'BENIH-002',NULL,            'Benih Jagung Hibrida 1kg',  'cat-benih', 'benih',     false, true, 'unit-kg',  32000, 30);

INSERT INTO product_units (product_id, unit_id, factor_to_base, is_base, sellable, purchasable, cash_price) VALUES
  ('prod-01','unit-kg',  1,  true,  true,  true,  13000),
  ('prod-01','unit-sak', 50, false, true,  true,  600000),
  ('prod-02','unit-kg',  1,  true,  true,  true,  10000),
  ('prod-02','unit-sak', 50, false, true,  true,  475000),
  ('prod-03','unit-kg',  1,  true,  true,  true,  25000),
  ('prod-03','unit-bgks',5,  false, true,  true,  120000),
  ('prod-04','unit-ltr', 1,  true,  false, true,  0),
  ('prod-04','unit-btl', 1,  false, true,  true,  85000),
  ('prod-05','unit-pcs', 1,  true,  true,  true,  75000),
  ('prod-06','unit-kg',  1,  true,  false, false, 0),
  ('prod-07','unit-kg',  1,  true,  true,  true,  9500),
  ('prod-07','unit-sak', 50, false, true,  true,  460000),
  ('prod-08','unit-kg',  1,  true,  true,  true,  45000);

INSERT INTO inventory_balances (product_id, on_hand) VALUES
  ('prod-01', 750),
  ('prod-02', 1250),
  ('prod-03', 180),
  ('prod-04', 45),
  ('prod-05', 25),
  ('prod-06', 0),
  ('prod-07', 15),
  ('prod-08', 0);

INSERT INTO customers (id, name, phone, address, type, is_regular) VALUES
  ('cust-01', 'Pak Surya Wijaya',   '08123456789', 'Desa Sukamaju, Cianjur',    'pertanian', true),
  ('cust-02', 'Bu Dewi Lestari',    '08234567890', 'Jl. Merdeka No.15, Sukabumi','pertanian', true),
  ('cust-03', 'Pak Rahmat Hidayat', '08345678901', NULL,                         'pertanian', true),
  ('cust-04', 'Pak Agus Setiawan',  '08456789012', NULL,                         'eceran',    false),
  ('cust-05', 'CV Tani Makmur',     '02112345678', 'Jl. Raya Ciawi No. 42',     'reseller',  true);

INSERT INTO harvest_seasons (id, name, year, start_date, end_date, payment_start_date, payment_end_date, grace_days, status) VALUES
  ('season-01', 'Musim Tanam 2026/2027', 2026, '2026-10-01', '2027-02-28', '2027-03-01', '2027-08-31', 30, 'active'),
  ('season-02', 'Musim Tanam 2025/2026', 2025, '2025-10-01', '2026-02-28', '2026-03-01', '2026-08-31', 30, 'closed');

INSERT INTO credit_markup_rates (percent, rounding_rule, effective_from, status) VALUES
  (5, 1, '2026-10-01', 'draft');

INSERT INTO expense_categories (id, name, color, icon) VALUES
  ('ec-01', 'Operasional',   '#0ea5e9', '🏪'),
  ('ec-02', 'Transportasi',  '#f97316', '🚗'),
  ('ec-03', 'Listrik & Air', '#eab308', '⚡'),
  ('ec-04', 'Gaji',          '#8b5cf6', '💼'),
  ('ec-05', 'Lainnya',       '#64748b', '📋');

INSERT INTO expenses (id, category_id, amount, method, description, expense_date, status) VALUES
  ('exp-01', 'ec-04', 4500000, 'transfer', 'Gaji karyawan November 2026',   '2026-11-25', 'active'),
  ('exp-02', 'ec-03', 850000,  'transfer', 'Tagihan PLN November 2026',      '2026-11-20', 'active'),
  ('exp-03', 'ec-02', 320000,  'tunai',    'Bensin pengiriman barang',       '2026-11-30', 'active'),
  ('exp-04', 'ec-01', 150000,  'tunai',    'Pembelian plastik kemasan',      '2026-11-28', 'active');

INSERT INTO inventory_movements (product_id, movement_type, base_qty_delta, unit_cost, ref_type, reason) VALUES
  ('prod-01', 'opening_balance', 750,  10500, 'import', 'Stok awal impor katalog'),
  ('prod-02', 'opening_balance', 1250, 8200,  'import', 'Stok awal impor katalog'),
  ('prod-03', 'opening_balance', 180,  18000, 'import', 'Stok awal impor katalog'),
  ('prod-04', 'opening_balance', 45,   65000, 'import', 'Stok awal impor katalog'),
  ('prod-05', 'opening_balance', 25,   55000, 'import', 'Stok awal impor katalog'),
  ('prod-07', 'opening_balance', 15,   7800,  'import', 'Stok awal impor katalog');

-- User default (password: admin123)
-- Hash di-generate via bcrypt.hashSync('admin123', 10)
INSERT INTO users (id, email, password_hash, full_name, role) VALUES
  ('user-owner', 'owner@agropos.id',
   '$2b$10$R/xEkBfVvMPxNZyubZhaZuxB6rOVRMTpEz2U5oRbovFU2lVdrAlFC',
   'Pak Budi Santoso', 'owner'),
  ('user-admin', 'admin@agropos.id',
   '$2b$10$R/xEkBfVvMPxNZyubZhaZuxB6rOVRMTpEz2U5oRbovFU2lVdrAlFC',
   'Siti Rahayu', 'admin'),
  ('user-kasir', 'kasir@agropos.id',
   '$2b$10$R/xEkBfVvMPxNZyubZhaZuxB6rOVRMTpEz2U5oRbovFU2lVdrAlFC',
   'Ahmad Kasir', 'kasir');
`;
