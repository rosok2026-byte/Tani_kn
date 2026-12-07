-- ============================================================
-- AgroPOS — Seed Data (Development)
-- Jalankan setelah migration 001-003
-- ============================================================

-- ─── Pengaturan toko ─────────────────────────────────────────
insert into store_settings (store_name, address, phone, receipt_header, receipt_footer, paper_width)
values (
  'Toko Pertanian Pak Budi',
  'Jl. Raya Cianjur No. 15, Sukabumi, Jawa Barat',
  '02198765432',
  'Toko Pertanian Pak Budi',
  'Terima kasih atas kepercayaan Anda!',
  80
);

-- ─── Kategori ────────────────────────────────────────────────
insert into categories (id, name, color, icon) values
  ('c1000000-0000-0000-0000-000000000001', 'Pupuk',           '#16a34a', '🌱'),
  ('c1000000-0000-0000-0000-000000000002', 'Benih',           '#0ea5e9', '🌾'),
  ('c1000000-0000-0000-0000-000000000003', 'Pestisida',       '#f97316', '🧪'),
  ('c1000000-0000-0000-0000-000000000004', 'Alat Pertanian',  '#8b5cf6', '🔧'),
  ('c1000000-0000-0000-0000-000000000005', 'Pakan Ternak',    '#ec4899', '🌽'),
  ('c1000000-0000-0000-0000-000000000006', 'Lainnya',         '#64748b', '📦');

-- ─── Satuan ──────────────────────────────────────────────────
insert into units (id, name, symbol, allow_decimal, decimal_places) values
  ('u0000000-0000-0000-0000-000000000001', 'Kilogram',  'kg',   true,  2),
  ('u0000000-0000-0000-0000-000000000002', 'Gram',      'gr',   true,  0),
  ('u0000000-0000-0000-0000-000000000003', 'Liter',     'L',    true,  2),
  ('u0000000-0000-0000-0000-000000000004', 'Mililiter', 'ml',   true,  0),
  ('u0000000-0000-0000-0000-000000000005', 'Sak',       'sak',  false, 0),
  ('u0000000-0000-0000-0000-000000000006', 'Botol',     'btl',  false, 0),
  ('u0000000-0000-0000-0000-000000000007', 'Bungkus',   'bgks', false, 0),
  ('u0000000-0000-0000-0000-000000000008', 'Pack',      'pack', false, 0),
  ('u0000000-0000-0000-0000-000000000009', 'Pcs',       'pcs',  false, 0);

-- ─── Merek ───────────────────────────────────────────────────
insert into brands (name) values
  ('Phonska'), ('Petrokimia'), ('Bayer'), ('Syngenta'),
  ('Pioneer'), ('BISI'), ('Charoen Pokphand');

-- ─── Supplier ────────────────────────────────────────────────
insert into suppliers (id, name, phone, address) values
  ('s1000000-0000-0000-0000-000000000001', 'PT Petrokimia Gresik', '03188123456', 'Gresik, Jawa Timur'),
  ('s1000000-0000-0000-0000-000000000002', 'PT Bayer Indonesia',   '02121234567', 'Jakarta Selatan'),
  ('s1000000-0000-0000-0000-000000000003', 'UD Benih Unggul',      '02234567890', 'Bandung'),
  ('s1000000-0000-0000-0000-000000000004', 'PT Charoen Pokphand',  '02198765432', 'Tangerang');

-- ─── Kategori pengeluaran ─────────────────────────────────────
insert into expense_categories (name, color, icon) values
  ('Operasional',  '#0ea5e9', '🏪'),
  ('Transportasi', '#f97316', '🚗'),
  ('Listrik & Air','#eab308', '⚡'),
  ('Gaji',         '#8b5cf6', '💼'),
  ('Lainnya',      '#64748b', '📋');

-- ─── Produk contoh ───────────────────────────────────────────
insert into products (id, sku, barcode, name, category_id, type, is_subsidized, is_active, base_unit_id, avg_cost, min_stock) values
  ('p1000000-0000-0000-0000-000000000001', 'NPK-001', '8990123001234',
   'Pupuk NPK Phonska 50kg',
   'c1000000-0000-0000-0000-000000000001', 'pupuk', false, true,
   'u0000000-0000-0000-0000-000000000001', 10500, 100),

  ('p1000000-0000-0000-0000-000000000002', 'UREA-001', '8990123001235',
   'Pupuk Urea Non-Subsidi 50kg',
   'c1000000-0000-0000-0000-000000000001', 'pupuk', false, true,
   'u0000000-0000-0000-0000-000000000001', 8200, 150),

  ('p1000000-0000-0000-0000-000000000003', 'BENIH-001', '8990123002001',
   'Benih Padi IR64 5kg',
   'c1000000-0000-0000-0000-000000000002', 'benih', false, true,
   'u0000000-0000-0000-0000-000000000001', 18000, 50),

  ('p1000000-0000-0000-0000-000000000004', 'PEST-001', '8990123003001',
   'Pestisida Roundup 1L',
   'c1000000-0000-0000-0000-000000000003', 'pestisida', false, true,
   'u0000000-0000-0000-0000-000000000003', 65000, 20),

  ('p1000000-0000-0000-0000-000000000005', 'ALAT-001', null,
   'Cangkul Baja',
   'c1000000-0000-0000-0000-000000000004', 'alat', false, true,
   'u0000000-0000-0000-0000-000000000009', 55000, 10),

  -- Produk subsidi — tidak bisa dijual/dibeli
  ('p1000000-0000-0000-0000-000000000006', 'NPK-SUBSIDI-001', null,
   'Pupuk NPK Bersubsidi',
   'c1000000-0000-0000-0000-000000000001', 'pupuk', true, true,
   'u0000000-0000-0000-0000-000000000001', 0, 0),

  ('p1000000-0000-0000-0000-000000000007', 'PAKAN-001', null,
   'Pakan Ayam Broiler 50kg',
   'c1000000-0000-0000-0000-000000000005', 'pakan', false, true,
   'u0000000-0000-0000-0000-000000000001', 7800, 200);

-- ─── Konversi satuan produk ───────────────────────────────────
-- NPK Phonska: satuan dasar kg, satuan jual sak (50kg)
insert into product_units (product_id, unit_id, factor_to_base, is_base, sellable, purchasable, cash_price) values
  ('p1000000-0000-0000-0000-000000000001','u0000000-0000-0000-0000-000000000001', 1,  true,  true, true, 13000),
  ('p1000000-0000-0000-0000-000000000001','u0000000-0000-0000-0000-000000000005', 50, false, true, true, 600000),
-- Urea
  ('p1000000-0000-0000-0000-000000000002','u0000000-0000-0000-0000-000000000001', 1,  true,  true, true, 10000),
  ('p1000000-0000-0000-0000-000000000002','u0000000-0000-0000-0000-000000000005', 50, false, true, true, 475000),
-- Benih Padi
  ('p1000000-0000-0000-0000-000000000003','u0000000-0000-0000-0000-000000000001', 1, true,  true, true, 25000),
  ('p1000000-0000-0000-0000-000000000003','u0000000-0000-0000-0000-000000000007', 5, false, true, true, 120000),
-- Pestisida
  ('p1000000-0000-0000-0000-000000000004','u0000000-0000-0000-0000-000000000003', 1, true,  false, true, 0),
  ('p1000000-0000-0000-0000-000000000004','u0000000-0000-0000-0000-000000000006', 1, false, true,  true, 85000),
-- Cangkul
  ('p1000000-0000-0000-0000-000000000005','u0000000-0000-0000-0000-000000000009', 1, true, true, true, 75000),
-- Subsidi (tidak dijual)
  ('p1000000-0000-0000-0000-000000000006','u0000000-0000-0000-0000-000000000001', 1, true, false, false, 0),
-- Pakan
  ('p1000000-0000-0000-0000-000000000007','u0000000-0000-0000-0000-000000000001', 1,  true,  true, true, 9500),
  ('p1000000-0000-0000-0000-000000000007','u0000000-0000-0000-0000-000000000005', 50, false, true, true, 460000);

-- ─── Stok awal (opening_balance) ─────────────────────────────
insert into inventory_balances (product_id, on_hand) values
  ('p1000000-0000-0000-0000-000000000001', 750),
  ('p1000000-0000-0000-0000-000000000002', 1250),
  ('p1000000-0000-0000-0000-000000000003', 180),
  ('p1000000-0000-0000-0000-000000000004', 45),
  ('p1000000-0000-0000-0000-000000000005', 25),
  ('p1000000-0000-0000-0000-000000000006', 0),
  ('p1000000-0000-0000-0000-000000000007', 15);

-- ─── Pelanggan contoh ────────────────────────────────────────
insert into customers (id, name, phone, address, type, is_regular) values
  ('cu100000-0000-0000-0000-000000000001', 'Pak Surya Wijaya',  '08123456789', 'Desa Sukamaju, Cianjur', 'pertanian', true),
  ('cu100000-0000-0000-0000-000000000002', 'Bu Dewi Lestari',   '08234567890', 'Jl. Merdeka No.15, Sukabumi', 'pertanian', true),
  ('cu100000-0000-0000-0000-000000000003', 'Pak Rahmat Hidayat','08345678901', null, 'pertanian', true),
  ('cu100000-0000-0000-0000-000000000004', 'Pak Agus Setiawan', '08456789012', null, 'eceran', false),
  ('cu100000-0000-0000-0000-000000000005', 'CV Tani Makmur',    '02112345678', 'Jl. Raya Ciawi No. 42', 'reseller', true);

-- ─── Musim panen contoh ──────────────────────────────────────
insert into harvest_seasons (id, name, year, start_date, end_date, payment_start_date, payment_end_date, grace_days, status) values
  ('se100000-0000-0000-0000-000000000001',
   'Musim Tanam 2026/2027', 2026,
   '2026-10-01', '2027-02-28',
   '2027-03-01', '2027-08-31',
   30, 'active'),
  ('se100000-0000-0000-0000-000000000002',
   'Musim Tanam 2025/2026', 2025,
   '2025-10-01', '2026-02-28',
   '2026-03-01', '2026-08-31',
   30, 'closed');

-- ─── Markup bon (approved, 5%) ───────────────────────────────
-- Catatan: nilai ini DRAFT sampai Owner konfirmasi (D-02)
-- Ubah status ke 'approved' setelah Owner menyetujui
insert into credit_markup_rates (percent, rounding_rule, effective_from, status)
values (5, 1, '2026-10-01', 'draft');
