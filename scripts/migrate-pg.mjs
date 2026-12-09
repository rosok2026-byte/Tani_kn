// AgroPOS — Migration via pg (direct PostgreSQL connection to Supabase)
import pg from 'pg';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const { Client } = pg;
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
const PROJECT_REF = env.NEXT_PUBLIC_SUPABASE_URL.replace('https://', '').split('.')[0];
const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;

console.log('═══════════════════════════════════════════════════');
console.log('  AgroPOS — Supabase Migration via pg');
console.log(`  Project: ${PROJECT_REF}`);
console.log('═══════════════════════════════════════════════════\n');

// ─── Upsert via REST (tidak perlu pg untuk seed) ─────────────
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
  return { ok: r.ok || r.status === 201, status: r.status, text: await r.text() };
}

async function checkTable(tableName) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${tableName}?select=*&limit=1`, {
    headers: { 'apikey': SERVICE_KEY, 'Authorization': `Bearer ${SERVICE_KEY}` }
  });
  return r.status === 200 || r.status === 206;
}

// ─── Koneksi PostgreSQL langsung ke Supabase ─────────────────
// Supabase expose PostgreSQL di port 5432 (direct) dan 6543 (pooler)
// Password = DB password dari Settings > Database > Connection String
// Kita coba parse dari service_role key atau pakai format khusus

async function connectAndMigrate(dbPassword) {
  const connectionString = `postgresql://postgres.${PROJECT_REF}:${dbPassword}@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres`;
  
  const client = new Client({
    connectionString,
    ssl: { rejectUnauthorized: false }
  });

  try {
    console.log('🔌 Connecting to PostgreSQL...');
    await client.connect();
    console.log('✅ Connected!\n');

    // Run migrations
    const files = [
      { path: join(ROOT, 'supabase/migrations/001_initial_schema.sql'), label: '001 — Schema' },
      { path: join(ROOT, 'supabase/migrations/002_rls_policies.sql'),   label: '002 — RLS' },
      { path: join(ROOT, 'supabase/migrations/003_functions.sql'),       label: '003 — Functions' },
    ];

    for (const f of files) {
      process.stdout.write(`  ⏳ ${f.label} ... `);
      const sql = readFileSync(f.path, 'utf8');
      try {
        await client.query(sql);
        console.log('✅');
      } catch (err) {
        if (err.message.includes('already exists')) {
          console.log('⏭️  (sudah ada)');
        } else {
          console.log(`❌ ${err.message.slice(0, 80)}`);
        }
      }
    }

    await client.end();
    return true;
  } catch (err) {
    console.log(`❌ Connection failed: ${err.message}`);
    await client.end().catch(() => {});
    return false;
  }
}

async function runSeed() {
  console.log('\n🌱 Menyimpan data awal...\n');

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
    if (r.ok) {
      console.log(`✅ ${task.rows.length} baris`);
    } else {
      let errMsg = '';
      try { errMsg = JSON.parse(r.text)?.message || r.text; } catch { errMsg = r.text; }
      console.log(`❌ HTTP ${r.status}: ${errMsg.slice(0, 60)}`);
    }
  }
}

async function verify() {
  console.log('\n🔍 Verifikasi...\n');
  const tables = ['categories','units','products','product_units',
    'inventory_balances','customers','suppliers','harvest_seasons','store_settings'];
  let ok = 0;
  for (const t of tables) {
    const exists = await checkTable(t);
    console.log(`  ${exists ? '✅' : '❌'} ${t}`);
    if (exists) ok++;
  }
  console.log(`\n  ${ok}/${tables.length} tabel accessible`);
  if (ok === tables.length) console.log('  🎉 Migrasi LENGKAP!\n');
  return ok === tables.length;
}

async function main() {
  const dbPassword = process.argv[2];

  if (process.argv.includes('--seed-only') || process.argv.includes('--verify')) {
    const migrated = await checkTable('categories');
    if (!migrated && process.argv.includes('--seed-only')) {
      console.error('❌ Tabel belum ada. Jalankan migration SQL dulu.');
      process.exit(1);
    }
    if (process.argv.includes('--seed-only')) await runSeed();
    await verify();
    return;
  }

  if (!dbPassword) {
    console.log('Cara pakai:\n');
    console.log('  node scripts/migrate-pg.mjs [DB_PASSWORD]');
    console.log('  node scripts/migrate-pg.mjs --seed-only');
    console.log('  node scripts/migrate-pg.mjs --verify\n');
    console.log('DB Password ada di:');
    console.log(`  https://supabase.com/dashboard/project/${PROJECT_REF}/settings/database\n`);

    // Coba seed dulu kalau tabel sudah ada
    const migrated = await checkTable('categories');
    if (migrated) {
      console.log('✅ Tabel sudah ada! Langsung seed data...\n');
      await runSeed();
      await verify();
    } else {
      console.log('⚠️  Tabel belum ada.\n');
      console.log('Jalankan SQL ini di Supabase SQL Editor:');
      console.log(`https://supabase.com/dashboard/project/${PROJECT_REF}/sql/new\n`);
      console.log('File: supabase/migrations/ALL_MIGRATIONS.sql\n');
    }
    return;
  }

  // Jalankan migration via pg
  const ok = await connectAndMigrate(dbPassword);
  if (ok) {
    await runSeed();
    await verify();
  }
}

main().catch(err => {
  console.error('\n❌ Error:', err.message);
  process.exit(1);
});
