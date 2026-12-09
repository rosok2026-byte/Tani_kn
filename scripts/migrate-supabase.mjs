// AgroPOS — Supabase Migration via Supabase CLI + Direct pg connection
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execSync, spawn } from 'child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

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
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY  = env.SUPABASE_SERVICE_ROLE_KEY;
const PROJECT_REF  = SUPABASE_URL.replace('https://', '').split('.')[0];

// DB connection string untuk Supabase (via Transaction Pooler port 6543)
const DB_HOST = `aws-0-ap-southeast-1.pooler.supabase.com`;
const DB_PORT = '6543';
const DB_NAME = 'postgres';
const DB_USER = `postgres.${PROJECT_REF}`;

console.log('═══════════════════════════════════════════════════');
console.log('  AgroPOS — Supabase Migration');
console.log(`  Project: ${PROJECT_REF}`);
console.log('═══════════════════════════════════════════════════\n');

// ─── Cek tabel via REST ───────────────────────────────────────
async function checkTable(tableName) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${tableName}?select=*&limit=1`, {
    headers: { 'apikey': SERVICE_KEY, 'Authorization': `Bearer ${SERVICE_KEY}` }
  });
  return r.status === 200 || r.status === 206;
}

// ─── Upsert data via REST ─────────────────────────────────────
async function upsert(table, rows) {
  if (!rows.length) return { ok: true };
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SERVICE_KEY,
      'Authorization': `Bearer ${SERVICE_KEY}`,
      'Prefer': 'resolution=ignore-duplicates,return=minimal',
    },
    body: JSON.stringify(rows),
  });
  return { ok: r.ok || r.status === 201, status: r.status };
}

// ─── Verifikasi semua tabel ───────────────────────────────────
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
    const exists = await checkTable(t);
    console.log(`  ${exists ? '✅' : '❌'} ${t}`);
    if (exists) ok++;
  }
  console.log(`\n  ${ok}/${tables.length} tabel accessible`);
  return ok === tables.length;
}

// ─── Seed Data ────────────────────────────────────────────────
async function runSeed() {
  console.log('\n🌱 Menyimpan data awal (seed)...\n');

  const tasks = [
    { table: 'categories', rows: [
      { id:'cat-pupuk', name:'Pupuk',          color:'#16a34a', icon:'🌱' },
      { id:'cat-benih', name:'Benih',           color:'#0ea5e9', icon:'🌾' },
      { id:'cat-pest',  name:'Pestisida',       color:'#f97316', icon:'🧪' },
      { id:'cat-alat',  name:'Alat Pertanian',  color:'#8b5cf6', icon:'🔧' },
      { id:'cat-pakan', name:'Pakan Ternak',    color:'#ec4899', icon:'🌽' },
      { id:'cat-lain',  name:'Lainnya',         color:'#64748b', icon:'📦' },
    ]},
    { table: 'units', rows: [
      { id:'unit-kg',   name:'Kilogram',  symbol:'kg',   allow_decimal:true,  decimal_places:2 },
      { id:'unit-gr',   name:'Gram',      symbol:'gr',   allow_decimal:true,  decimal_places:0 },
      { id:'unit-ltr',  name:'Liter',     symbol:'L',    allow_decimal:true,  decimal_places:2 },
      { id:'unit-ml',   name:'Mililiter', symbol:'ml',   allow_decimal:true,  decimal_places:0 },
      { id:'unit-sak',  name:'Sak',       symbol:'sak',  allow_decimal:false, decimal_places:0 },
      { id:'unit-btl',  name:'Botol',     symbol:'btl',  allow_decimal:false, decimal_places:0 },
      { id:'unit-bgks', name:'Bungkus',   symbol:'bgks', allow_decimal:false, decimal_places:0 },
      { id:'unit-pack', name:'Pack',      symbol:'pack', allow_decimal:false, decimal_places:0 },
      { id:'unit-pcs',  name:'Pcs',       symbol:'pcs',  allow_decimal:false, decimal_places:0 },
    ]},
    { table: 'suppliers', rows: [
      { id:'sup-01', name:'PT Petrokimia Gresik', phone:'03188123456', address:'Gresik, Jawa Timur' },
      { id:'sup-02', name:'PT Bayer Indonesia',   phone:'02121234567', address:'Jakarta Selatan'    },
      { id:'sup-03', name:'UD Benih Unggul',      phone:'02234567890', address:'Bandung'            },
      { id:'sup-04', name:'PT Charoen Pokphand',  phone:'02198765432', address:'Tangerang'          },
    ]},
    { table: 'expense_categories', rows: [
      { name:'Operasional',   color:'#0ea5e9', icon:'🏪' },
      { name:'Transportasi',  color:'#f97316', icon:'🚗' },
      { name:'Listrik & Air', color:'#eab308', icon:'⚡' },
      { name:'Gaji',          color:'#8b5cf6', icon:'💼' },
      { name:'Lainnya',       color:'#64748b', icon:'📋' },
    ]},
    { table: 'customers', rows: [
      { id:'cust-01', name:'Pak Surya Wijaya',   phone:'08123456789', address:'Desa Sukamaju, Cianjur',      type:'pertanian', is_regular:true  },
      { id:'cust-02', name:'Bu Dewi Lestari',    phone:'08234567890', address:'Jl. Merdeka No.15, Sukabumi', type:'pertanian', is_regular:true  },
      { id:'cust-03', name:'Pak Rahmat Hidayat', phone:'08345678901', address:null,                          type:'pertanian', is_regular:true  },
      { id:'cust-04', name:'Pak Agus Setiawan',  phone:'08456789012', address:null,                          type:'eceran',    is_regular:false },
      { id:'cust-05', name:'CV Tani Makmur',     phone:'02112345678', address:'Jl. Raya Ciawi No. 42',       type:'reseller',  is_regular:true  },
    ]},
    { table: 'harvest_seasons', rows: [
      { id:'season-01', name:'Musim Tanam 2026/2027', year:2026, start_date:'2026-10-01', end_date:'2027-02-28', payment_start_date:'2027-03-01', payment_end_date:'2027-08-31', grace_days:30, status:'active' },
      { id:'season-02', name:'Musim Tanam 2025/2026', year:2025, start_date:'2025-10-01', end_date:'2026-02-28', payment_start_date:'2026-03-01', payment_end_date:'2026-08-31', grace_days:30, status:'closed' },
    ]},
    { table: 'credit_markup_rates', rows: [
      { percent:5, rounding_rule:1, effective_from:'2026-10-01', status:'draft' }
    ]},
    { table: 'store_settings', rows: [{
      store_name: 'Toko Pertanian Pak Budi',
      address: 'Jl. Raya Cianjur No. 15, Sukabumi, Jawa Barat',
      phone: '02198765432',
      receipt_header: 'Toko Pertanian Pak Budi',
      receipt_footer: 'Terima kasih atas kepercayaan Anda!',
      paper_width: 80, timezone: 'Asia/Jakarta', currency: 'IDR', tx_prefix: 'TRX',
    }]},
    { table: 'products', rows: [
      { id:'prod-01', sku:'NPK-001',  barcode:'8990123001234', name:'Pupuk NPK Phonska 50kg',  category_id:'cat-pupuk', type:'pupuk',     is_subsidized:false, is_active:true, base_unit_id:'unit-kg',  avg_cost:10500, min_stock:100 },
      { id:'prod-02', sku:'UREA-001', barcode:'8990123001235', name:'Pupuk Urea Non-Subsidi',  category_id:'cat-pupuk', type:'pupuk',     is_subsidized:false, is_active:true, base_unit_id:'unit-kg',  avg_cost:8200,  min_stock:150 },
      { id:'prod-03', sku:'BENIH-001',barcode:'8990123002001', name:'Benih Padi IR64 5kg',     category_id:'cat-benih', type:'benih',     is_subsidized:false, is_active:true, base_unit_id:'unit-kg',  avg_cost:18000, min_stock:50  },
      { id:'prod-04', sku:'PEST-001', barcode:'8990123003001', name:'Pestisida Roundup 1L',    category_id:'cat-pest',  type:'pestisida', is_subsidized:false, is_active:true, base_unit_id:'unit-ltr', avg_cost:65000, min_stock:20  },
      { id:'prod-05', sku:'ALAT-001', barcode:null,            name:'Cangkul Baja',            category_id:'cat-alat',  type:'alat',      is_subsidized:false, is_active:true, base_unit_id:'unit-pcs', avg_cost:55000, min_stock:10  },
      { id:'prod-06', sku:'SUB-001',  barcode:null,            name:'Pupuk NPK Bersubsidi',    category_id:'cat-pupuk', type:'pupuk',     is_subsidized:true,  is_active:true, base_unit_id:'unit-kg',  avg_cost:0,     min_stock:0   },
      { id:'prod-07', sku:'PAKAN-001',barcode:null,            name:'Pakan Ayam Broiler 50kg', category_id:'cat-pakan', type:'pakan',     is_subsidized:false, is_active:true, base_unit_id:'unit-kg',  avg_cost:7800,  min_stock:200 },
      { id:'prod-08', sku:'BENIH-002',barcode:null,            name:'Benih Jagung Hibrida 1kg',category_id:'cat-benih', type:'benih',     is_subsidized:false, is_active:true, base_unit_id:'unit-kg',  avg_cost:32000, min_stock:30  },
    ]},
    { table: 'product_units', rows: [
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
    ]},
    { table: 'inventory_balances', rows: [
      { product_id:'prod-01', on_hand:750  },
      { product_id:'prod-02', on_hand:1250 },
      { product_id:'prod-03', on_hand:180  },
      { product_id:'prod-04', on_hand:45   },
      { product_id:'prod-05', on_hand:25   },
      { product_id:'prod-06', on_hand:0    },
      { product_id:'prod-07', on_hand:15   },
      { product_id:'prod-08', on_hand:0    },
    ]},
    { table: 'inventory_movements', rows: [
      { product_id:'prod-01', movement_type:'opening_balance', base_qty_delta:750,  unit_cost:10500, ref_type:'import', reason:'Stok awal' },
      { product_id:'prod-02', movement_type:'opening_balance', base_qty_delta:1250, unit_cost:8200,  ref_type:'import', reason:'Stok awal' },
      { product_id:'prod-03', movement_type:'opening_balance', base_qty_delta:180,  unit_cost:18000, ref_type:'import', reason:'Stok awal' },
      { product_id:'prod-04', movement_type:'opening_balance', base_qty_delta:45,   unit_cost:65000, ref_type:'import', reason:'Stok awal' },
      { product_id:'prod-05', movement_type:'opening_balance', base_qty_delta:25,   unit_cost:55000, ref_type:'import', reason:'Stok awal' },
      { product_id:'prod-07', movement_type:'opening_balance', base_qty_delta:15,   unit_cost:7800,  ref_type:'import', reason:'Stok awal' },
    ]},
  ];

  for (const task of tasks) {
    process.stdout.write(`  ${task.table.padEnd(28)} ... `);
    const r = await upsert(task.table, task.rows);
    console.log(r.ok ? `✅ ${task.rows.length} baris` : `❌ HTTP ${r.status}`);
  }
}

// ─── Main ─────────────────────────────────────────────────────
async function main() {
  // Mode: hanya seed
  if (process.argv.includes('--seed-only')) {
    console.log('🌱 Mode: Seed Only\n');
    const ok = await checkTable('categories');
    if (!ok) {
      console.error('❌ Tabel belum ada. Jalankan migration SQL dulu di Supabase SQL Editor.');
      process.exit(1);
    }
    await runSeed();
    await verify();
    return;
  }

  // Mode: hanya verify
  if (process.argv.includes('--verify')) {
    const done = await verify();
    process.exit(done ? 0 : 1);
  }

  // ─── Mode utama: cek apakah tabel sudah ada ──────────────────
  console.log('🔌 Mengecek koneksi Supabase...');
  
  // Test auth
  const authTest = await fetch(`${SUPABASE_URL}/rest/v1/`, {
    headers: { 'apikey': SERVICE_KEY, 'Authorization': `Bearer ${SERVICE_KEY}` }
  });
  console.log(`   REST API: HTTP ${authTest.status} ${authTest.ok ? '✅' : '❌'}\n`);

  const migrated = await checkTable('categories');

  if (migrated) {
    console.log('✅ Tabel sudah ada! Langsung ke seed data...\n');
    await runSeed();
    await verify();
    return;
  }

  // ─── Tabel belum ada — jalankan SQL via berbagai cara ────────
  console.log('📦 Tabel belum ada. Menjalankan migration...\n');

  // Coba via pg_meta API yang Supabase expose
  const sql001 = readFileSync(join(ROOT, 'supabase/migrations/001_initial_schema.sql'), 'utf8');
  const sql002 = readFileSync(join(ROOT, 'supabase/migrations/002_rls_policies.sql'), 'utf8');
  const sql003 = readFileSync(join(ROOT, 'supabase/migrations/003_functions.sql'), 'utf8');

  // Endpoint yang didukung Supabase untuk DDL
  const endpoints = [
    `${SUPABASE_URL}/pg/query`,
    `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`,
  ];

  async function tryExec(sql, label) {
    for (const endpoint of endpoints) {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': SERVICE_KEY,
          'Authorization': `Bearer ${SERVICE_KEY}`,
        },
        body: JSON.stringify({ query: sql }),
      });
      if (r.ok) {
        console.log(`  ✅ ${label}`);
        return true;
      }
    }
    console.log(`  ❌ ${label} — tidak bisa via API`);
    return false;
  }

  const r1 = await tryExec(sql001, '001 — Schema');
  const r2 = await tryExec(sql002, '002 — RLS');
  const r3 = await tryExec(sql003, '003 — Functions');

  if (!r1) {
    // Tidak bisa via API — tampilkan instruksi manual yang sangat jelas
    console.log('\n');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('  ⚠️  MIGRATION HARUS DILAKUKAN MANUAL DI SUPABASE SQL EDITOR');
    console.log('═══════════════════════════════════════════════════════════════');
    console.log('\n  Supabase tidak mengizinkan DDL (CREATE TABLE) via REST API.');
    console.log('  Ikuti langkah berikut:\n');
    console.log(`  1. Buka: https://supabase.com/dashboard/project/${PROJECT_REF}/sql/new`);
    console.log('\n  2. Copy-paste dan jalankan file ini satu per satu:\n');
    console.log('     📄 supabase/migrations/001_initial_schema.sql');
    console.log('     📄 supabase/migrations/002_rls_policies.sql');  
    console.log('     📄 supabase/migrations/003_functions.sql');
    console.log('\n  3. Setelah selesai, jalankan:');
    console.log('     node scripts/migrate-supabase.mjs --seed-only\n');
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Buat file gabungan untuk kemudahan
    const combined = [sql001, sql002, sql003].join('\n\n-- ═══════════════════\n\n');
    const outFile = join(ROOT, 'supabase/migrations/ALL_MIGRATIONS.sql');
    writeFileSync(outFile, combined);
    console.log(`  💾 File gabungan disimpan di: supabase/migrations/ALL_MIGRATIONS.sql`);
    console.log('     (Paste seluruh isinya ke SQL Editor Supabase sekaligus)\n');
    process.exit(0);
  }

  // Kalau berhasil, lanjut seed
  await runSeed();
  await verify();
}

main().catch(err => {
  console.error('\n❌ Error:', err.message);
  process.exit(1);
});
