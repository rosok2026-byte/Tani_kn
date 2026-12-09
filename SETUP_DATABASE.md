# AgroPOS — Panduan Setup Database Supabase

## Langkah 1 — Buat Project Supabase

1. Buka https://app.supabase.com
2. Klik **New project**
3. Isi nama project: `agropos`, pilih region terdekat (Singapore), buat password database
4. Tunggu ~2 menit sampai project siap

## Langkah 2 — Ambil Credentials

Buka **Settings → API**:
- `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
- `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `service_role secret` → `SUPABASE_SERVICE_ROLE_KEY`

## Langkah 3 — Buat file .env.local

```bash
cp .env.local.example .env.local
```

Isi nilai dari langkah 2:
```env
NEXT_PUBLIC_SUPABASE_URL=https://abcdefghijkl.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

## Langkah 4 — Jalankan Migration

Buka **SQL Editor** di dashboard Supabase, lalu jalankan file berikut **secara berurutan**:

### 4a. Schema utama
Salin isi `supabase/migrations/001_initial_schema.sql` → paste → Run

### 4b. RLS Policies
Salin isi `supabase/migrations/002_rls_policies.sql` → paste → Run

### 4c. Fungsi & Trigger
Salin isi `supabase/migrations/003_functions.sql` → paste → Run

### 4d. Hak akses database
Salin isi `supabase/migrations/004_grant_permissions.sql` → paste → Run

### 4e. Perbaikan jenis penyesuaian stok
Salin isi `supabase/migrations/005_stock_adjustment_type.sql` → paste → Run

### 4f. Seed data (opsional, untuk development)
Salin isi `supabase/seed/seed.sql` → paste → Run

## Langkah 5 — Buat Akun Owner

Di SQL Editor:
```sql
-- Daftarkan user owner melalui Supabase Auth
-- Ganti email dan password sesuai kebutuhan
select supabase_auth.create_user(
  '{"email": "owner@toko.id", "password": "password_aman_123",
    "user_metadata": {"full_name": "Pak Budi", "role": "owner"}}'::jsonb
);
```

Atau lewat **Authentication → Users → Add user** di dashboard.

## Langkah 6 — Restart App

```bash
npm run dev
```

Buka http://localhost:3000 → Login dengan akun yang dibuat di langkah 5.

---

## Struktur File Database

```
supabase/
├── migrations/
│   ├── 001_initial_schema.sql   # Semua tabel (PRD Bagian 11)
│   ├── 002_rls_policies.sql     # Row Level Security per role
│   └── 003_functions.sql        # finalize_sale, post_purchase_receipt, dll.
└── seed/
    └── seed.sql                 # Data awal (kategori, satuan, produk contoh)
```

## Koneksi Frontend → Database

```
src/lib/
├── supabase/
│   ├── client.ts    # Browser client (useState, useEffect)
│   ├── server.ts    # Server client (RSC, Server Actions)
│   └── types.ts     # TypeScript types dari schema
└── db/
    ├── products.ts   # Query produk, kategori, satuan
    ├── inventory.ts  # Query stok, mutasi, post_stock_adjustment
    ├── sales.ts      # Query penjualan, finalize_sale, void_sale
    ├── purchases.ts  # Query pembelian, post_purchase_receipt
    ├── customers.ts  # Query pelanggan, bon
    ├── expenses.ts   # Query pengeluaran
    └── dashboard.ts  # KPI, tren, summary
```

## Mode Demo (tanpa database)

Jika `.env.local` belum diisi, app otomatis berjalan dengan **mock data**
(data statis dari `src/data/mockData.ts`). Cocok untuk demo UI.

---

## Environment Variables di Vercel

Di **Project Settings → Environment Variables**, tambahkan untuk Production, Preview, dan Development:

- `NEXT_PUBLIC_SUPABASE_URL` — Project URL dari Supabase.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — publishable/anon key dari Supabase.

## Catatan Keamanan

- `SUPABASE_SERVICE_ROLE_KEY` **JANGAN** pernah di-expose ke browser
- Semua tabel punya RLS aktif — akses dikontrol per role
- `audit_logs` dan `inventory_movements` tidak bisa di-UPDATE/DELETE
- Fungsi `finalize_sale` berjalan atomik — tidak ada transaksi setengah jadi
