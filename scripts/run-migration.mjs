// Jalankan migration SQL ke Supabase via pg pooler (port 6543)
import pg from 'pg';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const { Client } = pg;

const PROJECT_REF = 'czambrukyzwwpnicqbor';
const DB_PASSWORD  = process.argv[2];

if (!DB_PASSWORD) {
  console.log('\nUsage: node scripts/run-migration.mjs <DB_PASSWORD>\n');
  console.log('DB Password ada di:');
  console.log(`https://supabase.com/dashboard/project/${PROJECT_REF}/settings/database\n`);
  console.log('Scroll ke "Connection string" dan lihat bagian password\n');
  process.exit(0);
}

const client = new Client({
  connectionString: `postgresql://postgres:${DB_PASSWORD}@db.${PROJECT_REF}.supabase.co:5432/postgres`,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 15000,
});

// Paksa IPv4 agar tidak mencoba IPv6
const dns = await import('dns');
dns.default.setDefaultResultOrder('ipv4first');

async function run() {
  console.log('\n🔌 Connecting to Supabase PostgreSQL...');
  await client.connect();
  console.log('✅ Connected!\n');

  const files = [
    { path: join(ROOT, 'supabase/migrations/001_initial_schema.sql'), label: '001 — Schema' },
    { path: join(ROOT, 'supabase/migrations/002_rls_policies.sql'),   label: '002 — RLS' },
    { path: join(ROOT, 'supabase/migrations/003_functions.sql'),       label: '003 — Functions' },
    { path: join(ROOT, 'supabase/seed/seed.sql'),                      label: 'Seed Data' },
  ];

  for (const f of files) {
    process.stdout.write(`  ⏳ ${f.label} ... `);
    const sql = readFileSync(f.path, 'utf8');
    try {
      await client.query(sql);
      console.log('✅ OK');
    } catch (err) {
      if (err.message.includes('already exists')) {
        console.log('⏭️  (sudah ada, skip)');
      } else {
        console.log(`❌ ${err.message.slice(0, 100)}`);
      }
    }
  }

  await client.end();
  console.log('\n✅ Selesai!\n');
}

run().catch(err => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});
