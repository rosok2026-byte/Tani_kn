// AgroPOS — Supabase Migration via Management API
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

// ─── Load .env.local ──────────────────────────────────────────
function loadEnv() {
  const envFile = readFileSync(join(ROOT, '.env.local'), 'utf8');
  const env = {};
  for (const line of envFile.split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq > 0) env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
  }
  return env;
}

const env = loadEnv();
const SUPABASE_URL     = env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY      = env.SUPABASE_SERVICE_ROLE_KEY;
const PROJECT_REF      = SUPABASE_URL.replace('https://', '').split('.')[0];

console.log('═══════════════════════════════════════════════════');
console.log('  AgroPOS — Supabase Migration');
console.log(`  Project: ${PROJECT_REF}`);
console.log('═══════════════════════════════════════════════════\n');

// ─── Eksekusi SQL via Supabase SQL API ────────────────────────
async function execSQL(sql) {
  // Supabase expose PostgreSQL via REST endpoint khusus
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SERVICE_KEY,
      'Authorization': `Bearer ${SERVICE_KEY}`,
    },
    body: JSON.stringify({ sql_query: sql }),
  });
  return { ok: res.ok, status: res.status, body: await res.text() };
}

// Gunakan Management API (memerlukan service_role)
async function execSQLMgmt(sql) {
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SERVICE_KEY}`,
      },
      body: JSON.stringify({ query: sql }),
    }
  );
  const text = await res.text();
  return { ok: res.ok, status: res.status, body: text };
}

// ─── Cek apakah migration sudah berjalan ─────────────────────
async function checkMigrated() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/products?select=id&limit=1`,
    {
      headers: {
        'apikey': SERVICE_KEY,
        'Authorization': `Bearer ${SERVICE_KEY}`,
      }
    }
  );
  if (res.status === 200) return true;   // tabel ada
  if (res.status === 404 || res.status === 400) return false; // tabel tidak ada
  return false;
}

// ─── Jalankan migration file ──────────────────────────────────
async function runFile(filePath, label) {
  const sql = readFileSync(filePath, 'utf8');
  process.stdout.write(`  ⏳ ${label} ... `);
  
  // Coba Management API dulu
  let result = await execSQLMgmt(sql);
  
  if (result.ok) {
    console.log('✅ OK');
    return true;
  }
  
  // Kalau gagal, coba via RPC
  result = await execSQL(sql);
  if (result.ok) {
    console.log('✅ OK (via RPC)');
    return true;
  }
  
  // Parse error
  let errMsg = result.body.slice(0, 120);
  try { errMsg = JSON.parse(result.body)?.message || errMsg; } catch {}
  console.log(`❌ GAGAL (${result.status}): ${errMsg}`);
  return false;
}

// ─── Seed data via Supabase REST (upsert per tabel) ──────────
async function upsert(table, rows) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/${table}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SERVICE_KEY,
        'Authorization': `Bearer ${SERVICE_KEY}`,
        'Prefer': 'resolution=ignore-duplicates',
      },
      body: JSON.stringify(rows),
    }
  );
  return { ok: res.ok || res.status === 201 || res.status === 200, status: res.status };
}

async function runSeedREST() {
  console.log('\n🌱 Seeding data via REST API...\n');

  const seeds = [
    {
      table: 'categories',
      rows: [
        { id: 'cat-pupuk',  name: 'Pupuk',          color: '#16a34a', icon: '🌱' },
        { id: 'cat-benih',  name: 'Benih',           color: '#0ea5e9', icon: '🌾' },
        { id: 'cat-pest',   name: 'Pestisida',       color: '#f97316', icon: '🧪' },
        { id: 'cat-alat',   name: 'Alat Pertanian',  color: '#8b5cf6', icon: '🔧' },
        { id: 'cat-pakan',  name: 'Pakan Ternak',    color: '#ec4899', icon: '🌽' },
        { id: 'cat-lain',   name: 'Lainnya',         color: '#64748b', icon: '📦' },
      ]
    },
    {
      table: 'units',
      rows: [
        { id: 'unit-kg',   name: 'Kilogram',  symbol: 'kg',   allow_decimal: true,  decimal_places: 2 },
        { id: 'unit-gr',   name: 'Gram',      symbol: 'gr',   allow_decimal: true,  decimal_places: 0 },
        { id: 'unit-ltr',  name: 'Liter',     symbol: 'L',    allow_decimal: true,  decimal_places: 2 },
        { id: 'unit-ml',   name: 'Mililiter', symbol: 'ml',   allow_decimal: true,  decimal_places: 0 },
        { id: 'unit-sak',  name: 'Sak',       symbol: 'sak',  allow_decimal: false, decimal_places: 0 },
        { id: 'unit-btl',  name: 'Botol',     symbol: 'btl',  allow_decimal: false, decimal_places: 0 },
        { id: 'unit-bgks', name: 'Bungkus',   symbol: 'bgks', allow_decimal: false, decimal_places: 0 },
        { id: 'unit-pack', name: 'Pack',      symbol: 'pack', allow_decimal: false, decimal_places: 0 },
        { id: 'unit-pcs',  name: 'Pcs',       symbol: 'pcs',  allow_decimal: false, decimal_places: 0 },
      ]
    },
    {
      table: 'suppliers',
      rows: [
        { id: 'sup-01', name: 'PT Petrokimia Gresik', phone: '03188123456', address: 'Gresik, Jawa Timur' },
        { id: 'sup-02', name: 'PT Bayer Indonesia',   phone: '02121234567', address: 'Jakarta Selatan' },
        { id: 'sup-03', name: 'UD Benih Unggul',      phone: '02234567890', address: 'Bandung' },
        { id: 'sup-04', name: 'PT Charoen Pokphand',  phone: '02198765432', address: 'Tangerang' },
      ]
    },
    {
      table: 'expense_categories',
      rows: [
        { name: 'Operasional',   color: '#0ea5e9', icon: '🏪' },
        { name: 'Transportasi',  color: '#f97316', icon: '🚗' },
        { name: 'Listrik & Air', color: '#eab308', icon: '⚡' },
        { name: 'Gaji',          color: '#8b5cf6', icon: '💼' },
        { name: 'Lainnya',       color: '#64748b', icon: '📋' },
      ]
    },
    {
      table: 'customers',
      rows: [
        { id: 'cust-01', name: 'Pak Surya Wijaya',   phone: '08123456789', address: 'Desa Sukamaju, Cianjur',     type: 'pertanian', is_regular: true  },
        { id: 'cust-02', name: 'Bu Dewi Lestari',    phone: '08234567890', address: 'Jl. Merdeka No.15, Sukabumi', type: 'pertanian', is_regular: true  },
        { id: 'cust-03', name: 'Pak Rahmat Hidayat', phone: '08345678901', address: null,                          type: 'pertanian', is_regular: true  },
        { id: 'cust-04', name: 'Pak Agus Setiawan',  phone: '08456789012', address: null,                          type: 'eceran',    is_regular: false },
        { id: 'cust-05', name: 'CV Tani Makmur',     phone: '02112345678', address: 'Jl. Raya Ciawi No. 42',      type: 'reseller',  is_regular: true  },
      ]
    },
    {
      table: 'harvest_seasons',
      rows: [
        {
          id: 'season-01', name: 'Musim Tanam 2026/2027', year: 2026,
          start_date: '2026-10-01', end_date: '2027-02-28',
          payment_start_date: '2027-03-01', payment_end_date: '2027-08-31',
          grace_days: 30, status: 'active'
        },
        {
          id: 'season-02', name: 'Musim Tanam 2025/2026', year: 2025,
          start_date: '2025-10-01', end_date: '2026-02-28',
          payment_start_date: '2026-03-01', payment_end_date: '2026-08-31',
          grace_days: 30, status: 'closed'
        },
      ]
    },
    {
      table: 'credit_markup_rates',
      rows: [
        { percent: 5, rounding_rule: 1, effective_from: '2026-10-01', status: 'draft' }
      ]
    },
  ];

  for (const seed of seeds) {
    process.stdout.write(`  ${seed.table.padEnd(25)} ... `);
    const r = await upsert(seed.table, seed.rows);
    console.log(r.ok ? `✅ ${seed.rows.length} rows` : `⚠️  status ${r.status}`);
  }

  // Products + product_units (lebih kompleks)
  await seedProducts();
  await seedStoreSettings();
}

async function seedProducts() {
  const products = [
    { id: 'prod-01', sku: 'NPK-001',  barcode: '8990123001234', name: 'Pupuk NPK Phonska 50kg', category_id: 'cat-pupuk', type: 'pupuk',     is_subsidized: false, is_active: true, base_unit_id: 'unit-kg',  avg_cost: 10500, min_stock: 100 },
    { id: 'prod-02', sku: 'UREA-001', barcode: '8990123001235', name: 'Pupuk Urea Non-Subsidi', category_id: 'cat-pupuk', type: 'pupuk',     is_subsidized: false, is_active: true, base_unit_id: 'unit-kg',  avg_cost: 8200,  min_stock: 150 },
    { id: 'prod-03', sku: 'BENIH-001',barcode: '8990123002001', name: 'Benih Padi IR64 5kg',    category_id: 'cat-benih', type: 'benih',     is_subsidized: false, is_active: true, base_unit_id: 'unit-kg',  avg_cost: 18000, min_stock: 50  },
    { id: 'prod-04', sku: 'PEST-001', barcode: '8990123003001', name: 'Pestisida Roundup 1L',   category_id: 'cat-pest',  type: 'pestisida', is_subsidized: false, is_active: true, base_unit_id: 'unit-ltr', avg_cost: 65000, min_stock: 20  },
    { id: 'prod-05', sku: 'ALAT-001', barcode: null,            name: 'Cangkul Baja',           category_id: 'cat-alat',  type: 'alat',      is_subsidized: false, is_active: true, base_unit_id: 'unit-pcs', avg_cost: 55000, min_stock: 10  },
    { id: 'prod-06', sku: 'SUB-001',  barcode: null,            name: 'Pupuk NPK Bersubsidi',   category_id: 'cat-pupuk', type: 'pupuk',     is_subsidized: true,  is_active: true, base_unit_id: 'unit-kg',  avg_cost: 0,     min_stock: 0   },
    { id: 'prod-07', sku: 'PAKAN-001',barcode: null,            name: 'Pakan Ayam Broiler 50kg',category_id: 'cat-pakan', type: 'pakan',     is_subsidized: false, is_active: true, base_unit_id: 'unit-kg',  avg_cost: 7800,  min_stock: 200 },
    { id: 'prod-08', sku: 'BENIH-002',barcode: null,            name: 'Benih Jagung Hibrida 1kg',category_id:'cat-benih', type: 'benih',     is_subsidized: false, is_active: true, base_unit_id: 'unit-kg',  avg_cost: 32000, min_stock: 30  },
  ];

  process.stdout.write(`  products                  ... `);
  const rp = await upsert('products', products);
  console.log(rp.ok ? `✅ ${products.length} rows` : `⚠️  status ${rp.status}`);

  // Product units
  const pus = [
    { product_id:'prod-01', unit_id:'unit-kg',  factor_to_base:1,  is_base:true,  sellable:true,  purchasable:true,  cash_price:13000  },
    { product_id:'prod-01', unit_id:'unit-sak', factor_to_base:50, is_base:false, sellable:true,  purchasable:true,  cash_price:600000 },
    { product_id:'prod-02', unit_id:'unit-kg',  factor_to_base:1,  is_base:true,  sellable:true,  purchasable:true,  cash_price:10000  },
    { product_id:'prod-02', unit_id:'unit-sak', factor_to_base:50, is_base:false, sellable:true,  purchasable:true,  cash_price:475000 },
    { product_id:'prod-03', unit_id:'unit-kg',  factor_to_base:1,  is_base:true,  sellable:true,  purchasable:true,  cash_price:25000  },
    { product_id:'prod-03', unit_id:'unit-bgks',factor_to_base:5,  is_base:false, sellable:true,  purchasable:true,  cash_price:120000 },
    { product_id:'prod-04', unit_id:'unit-ltr', factor_to_base:1,  is_base:true,  sellable:false, purchasable:true,  cash_price:0      },
    { product_id:'prod-04', unit_id:'unit-btl', factor_to_base:1,  is_base:false, sellable:true,  purchasable:true,  cash_price:85000  },
    { product_id:'prod-05', unit_id:'unit-pcs', factor_to_base:1,  is_base:true,  sellable:true,  purchasable:true,  cash_price:75000  },
    { product_id:'prod-06', unit_id:'unit-kg',  factor_to_base:1,  is_base:true,  sellable:false, purchasable:false, cash_price:0      },
    { product_id:'prod-07', unit_id:'unit-kg',  factor_to_base:1,  is_base:true,  sellable:true,  purchasable:true,  cash_price:9500   },
    { product_id:'prod-07', unit_id:'unit-sak', factor_to_base:50, is_base:false, sellable:true,  purchasable:true,  cash_price:460000 },
    { product_id:'prod-08', unit_id:'unit-kg',  factor_to_base:1,  is_base:true,  sellable:true,  purchasable:true,  cash_price:45000  },
  ];

  process.stdout.write(`  product_units             ... `);
  const ru = await upsert('product_units', pus);
  console.log(ru.ok ? `✅ ${pus.length} rows` : `⚠️  status ${ru.status}`);

  // Inventory balances
  const balances = [
    { product_id:'prod-01', on_hand:750  },
    { product_id:'prod-02', on_hand:1250 },
    { product_id:'prod-03', on_hand:180  },
    { product_id:'prod-04', on_hand:45   },
    { product_id:'prod-05', on_hand:25   },
    { product_id:'prod-06', on_hand:0    },
    { product_id:'prod-07', on_hand:15   },
    { product_id:'prod-08', on_hand:0    },
  ];

  process.stdout.write(`  inventory_balances        ... `);
  const rb = await upsert('inventory_balances', balances);
  console.log(rb.ok ? `✅ ${balances.length} rows` : `⚠️  status ${rb.status}`);

  // Opening balance movements
  const movements = [
    { product_id:'prod-01', movement_type:'opening_balance', base_qty_delta:750,  unit_cost:10500, ref_type:'import', reason:'Stok awal' },
    { product_id:'prod-02', movement_type:'opening_balance', base_qty_delta:1250, unit_cost:8200,  ref_type:'import', reason:'Stok awal' },
    { product_id:'prod-03', movement_type:'opening_balance', base_qty_delta:180,  unit_cost:18000, ref_type:'import', reason:'Stok awal' },
    { product_id:'prod-04', movement_type:'opening_balance', base_qty_delta:45,   unit_cost:65000, ref_type:'import', reason:'Stok awal' },
    { product_id:'prod-05', movement_type:'opening_balance', base_qty_delta:25,   unit_cost:55000, ref_type:'import', reason:'Stok awal' },
    { product_id:'prod-07', movement_type:'opening_balance', base_qty_delta:15,   unit_cost:7800,  ref_type:'import', reason:'Stok awal' },
  ];

  process.stdout.write(`  inventory_movements       ... `);
  const rm = await upsert('inventory_movements', movements);
  console.log(rm.ok ? `✅ ${movements.length} rows` : `⚠️  status ${rm.status}`);
}

async function seedStoreSettings() {
  const settings = [{
    store_name: 'Toko Pertanian Pak Budi',
    address: 'Jl. Raya Cianjur No. 15, Sukabumi, Jawa Barat',
    phone: '02198765432',
    receipt_header: 'Toko Pertanian Pak Budi',
    receipt_footer: 'Terima kasih atas kepercayaan Anda!',
    paper_width: 80,
    timezone: 'Asia/Jakarta',
    currency: 'IDR',
    tx_prefix: 'TRX',
  }];

  process.stdout.write(`  store_settings            ... `);
  const r = await upsert('store_settings', settings);
  console.log(r.ok ? '✅ 1 rows' : `⚠️  status ${r.status}`);
}

// ─── Verifikasi ───────────────────────────────────────────────
async function verify() {
  console.log('\n🔍 Verifikasi tabel...\n');
  const tables = [
    'categories','units','products','product_units','inventory_balances',
    'inventory_movements','customers','suppliers','sales','purchases',
    'expenses','expense_categories','harvest_seasons','credit_markup_rates',
    'audit_logs','store_settings',
  ];

  let ok = 0;
  for (const t of tables) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${t}?select=*&limit=1`, {
      headers: { 'apikey': SERVICE_KEY, 'Authorization': `Bearer ${SERVICE_KEY}` }
    });
    const statusOk = r.status === 200 || r.status === 206;
    console.log(`  ${statusOk ? '✅' : '❌'} ${t.padEnd(30)} HTTP ${r.status}`);
    if (statusOk) ok++;
  }

  console.log(`\n  ${ok}/${tables.length} tabel accessible`);

  if (ok === tables.length) {
    console.log('\n  🎉 Migrasi LENGKAP! Semua tabel siap.\n');
  } else {
    console.log('\n  ⚠️  Beberapa tabel belum ada. Jalankan migration SQL dulu.\n');
  }
}

// ─── Main ─────────────────────────────────────────────────────
async function main() {
  if (process.argv.includes('--verify')) {
    await verify();
    return;
  }

  if (process.argv.includes('--seed-only')) {
    const migrated = await checkMigrated();
    if (!migrated) {
      console.log('❌ Tabel belum ada. Jalankan migration SQL dulu.');
      process.exit(1);
    }
    await seedMainTables();
    await seedProducts();
    await seedStoreSettings();
    await verify();
    return;
  }

  // Step 1: Jalankan migration SQL via Management API
  console.log('📦 Menjalankan migration SQL...\n');

  const migrations = [
    { file: 'supabase/migrations/001_initial_schema.sql', label: '001 — Schema (tabel, enum, index)' },
    { file: 'supabase/migrations/002_rls_policies.sql',   label: '002 — RLS Policies' },
    { file: 'supabase/migrations/003_functions.sql',      label: '003 — Fungsi Atomik & Trigger' },
  ];

  let migrationOk = true;
  for (const m of migrations) {
    const ok = await runFile(join(ROOT, m.file), m.label);
    if (!ok) migrationOk = false;
  }

  if (!migrationOk) {
    console.log('\n⚠️  Beberapa migration gagal via Management API.');
    console.log('   Coba jalankan SQL manual di:\n');
    console.log(`   https://supabase.com/dashboard/project/${PROJECT_REF}/sql/new\n`);
    
    const migrated = await checkMigrated();
    if (migrated) {
      console.log('   ℹ️  Tabel sudah ada, lanjut seed data...\n');
      await seedMainTables();
      await seedProducts();
      await seedStoreSettings();
    }
  } else {
    console.log('\n✅ Semua migration berhasil!\n');
    await seedMainTables();
    await seedProducts();
    await seedStoreSettings();
  }

  await verify();
}

async function seedMainTables() {
  console.log('\n🌱 Seeding data...\n');

  const seeds = [
    {
      table: 'categories',
      rows: [
        { id:'cat-pupuk', name:'Pupuk',          color:'#16a34a', icon:'🌱' },
        { id:'cat-benih', name:'Benih',           color:'#0ea5e9', icon:'🌾' },
        { id:'cat-pest',  name:'Pestisida',       color:'#f97316', icon:'🧪' },
        { id:'cat-alat',  name:'Alat Pertanian',  color:'#8b5cf6', icon:'🔧' },
        { id:'cat-pakan', name:'Pakan Ternak',    color:'#ec4899', icon:'🌽' },
        { id:'cat-lain',  name:'Lainnya',         color:'#64748b', icon:'📦' },
      ]
    },
    {
      table: 'units',
      rows: [
        { id:'unit-kg',   name:'Kilogram',  symbol:'kg',   allow_decimal:true,  decimal_places:2 },
        { id:'unit-gr',   name:'Gram',      symbol:'gr',   allow_decimal:true,  decimal_places:0 },
        { id:'unit-ltr',  name:'Liter',     symbol:'L',    allow_decimal:true,  decimal_places:2 },
        { id:'unit-ml',   name:'Mililiter', symbol:'ml',   allow_decimal:true,  decimal_places:0 },
        { id:'unit-sak',  name:'Sak',       symbol:'sak',  allow_decimal:false, decimal_places:0 },
        { id:'unit-btl',  name:'Botol',     symbol:'btl',  allow_decimal:false, decimal_places:0 },
        { id:'unit-bgks', name:'Bungkus',   symbol:'bgks', allow_decimal:false, decimal_places:0 },
        { id:'unit-pack', name:'Pack',      symbol:'pack', allow_decimal:false, decimal_places:0 },
        { id:'unit-pcs',  name:'Pcs',       symbol:'pcs',  allow_decimal:false, decimal_places:0 },
      ]
    },
    {
      table: 'suppliers',
      rows: [
        { id:'sup-01', name:'PT Petrokimia Gresik', phone:'03188123456', address:'Gresik, Jawa Timur' },
        { id:'sup-02', name:'PT Bayer Indonesia',   phone:'02121234567', address:'Jakarta Selatan'    },
        { id:'sup-03', name:'UD Benih Unggul',      phone:'02234567890', address:'Bandung'            },
        { id:'sup-04', name:'PT Charoen Pokphand',  phone:'02198765432', address:'Tangerang'          },
      ]
    },
    {
      table: 'expense_categories',
      rows: [
        { name:'Operasional',   color:'#0ea5e9', icon:'🏪' },
        { name:'Transportasi',  color:'#f97316', icon:'🚗' },
        { name:'Listrik & Air', color:'#eab308', icon:'⚡' },
        { name:'Gaji',          color:'#8b5cf6', icon:'💼' },
        { name:'Lainnya',       color:'#64748b', icon:'📋' },
      ]
    },
    {
      table: 'customers',
      rows: [
        { id:'cust-01', name:'Pak Surya Wijaya',   phone:'08123456789', address:'Desa Sukamaju, Cianjur',      type:'pertanian', is_regular:true  },
        { id:'cust-02', name:'Bu Dewi Lestari',    phone:'08234567890', address:'Jl. Merdeka No.15, Sukabumi', type:'pertanian', is_regular:true  },
        { id:'cust-03', name:'Pak Rahmat Hidayat', phone:'08345678901', address:null,                          type:'pertanian', is_regular:true  },
        { id:'cust-04', name:'Pak Agus Setiawan',  phone:'08456789012', address:null,                          type:'eceran',    is_regular:false },
        { id:'cust-05', name:'CV Tani Makmur',     phone:'02112345678', address:'Jl. Raya Ciawi No. 42',       type:'reseller',  is_regular:true  },
      ]
    },
    {
      table: 'harvest_seasons',
      rows: [
        { id:'season-01', name:'Musim Tanam 2026/2027', year:2026, start_date:'2026-10-01', end_date:'2027-02-28', payment_start_date:'2027-03-01', payment_end_date:'2027-08-31', grace_days:30, status:'active' },
        { id:'season-02', name:'Musim Tanam 2025/2026', year:2025, start_date:'2025-10-01', end_date:'2026-02-28', payment_start_date:'2026-03-01', payment_end_date:'2026-08-31', grace_days:30, status:'closed' },
      ]
    },
    {
      table: 'credit_markup_rates',
      rows: [{ percent:5, rounding_rule:1, effective_from:'2026-10-01', status:'draft' }]
    },
  ];

  for (const s of seeds) {
    process.stdout.write(`  ${s.table.padEnd(25)} ... `);
    const r = await upsert(s.table, s.rows);
    console.log(r.ok ? `✅ ${s.rows.length} rows` : `⚠️  HTTP ${r.status}`);
  }
}

main().catch(err => {
  console.error('\n❌ Fatal error:', err.message);
  process.exit(1);
});
