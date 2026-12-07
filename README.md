# AgroPOS 🌱

**Web Kasir dan Manajemen Toko Pertanian**

AgroPOS adalah aplikasi kasir berbasis web untuk toko pertanian yang mengelola penjualan, persediaan, pembelian dari supplier, pelanggan, bon musiman, biaya operasional, dan laporan.

---

## ✨ Fitur Utama

- **Kasir / POS** — transaksi tunai & bon musiman, scan barcode, cetak struk thermal
- **Produk** — katalog ±250 produk, satuan & konversi (sak/kg/liter), flag subsidi
- **Stok & Gudang** — ledger mutasi append-only, penyesuaian stok, nilai persediaan
- **Pembelian** — PO ke supplier, posting penerimaan, avg cost otomatis
- **Pelanggan** — profil, pelanggan tetap, blokir/unblokir
- **Bon Musiman** — kredit musim tanam, plafon Rp3jt, markup transparan, cicilan FIFO
- **Pengeluaran** — kategori, bukti, void/reversal
- **Laporan** — rekap sesuai PRD (penjualan neto, uang masuk, arus kas, laba kotor), export CSV
- **Dashboard** — KPI real-time, grafik tren, alert stok rendah

---

## 🛠️ Tech Stack

| Layer | Teknologi |
|---|---|
| Frontend | Next.js 15 App Router + TypeScript |
| Styling | Tailwind CSS + Radix UI |
| Charts | Recharts |
| Database | PGlite (PostgreSQL in Node.js) |
| API Server | Express.js + JWT Auth |
| Icons | Lucide React |

---

## 🚀 Cara Menjalankan

### Prerequisites
- Node.js ≥ 18

### Install & Run

```bash
# Clone repo
git clone https://github.com/wwwassadar97-coder/agroPos.git
cd agroPos

# Install dependencies
npm install

# Jalankan API server (terminal 1)
node --experimental-wasm-stack-switching server/api.mjs

# Jalankan Next.js (terminal 2)
npm run dev
```

Buka **http://localhost:3000**

### Login Demo
| Email | Password | Role |
|---|---|---|
| owner@agropos.id | admin123 | Pemilik |
| admin@agropos.id | admin123 | Admin |
| kasir@agropos.id | admin123 | Kasir |

---

## 📁 Struktur Proyek

```
agroPos/
├── src/
│   ├── app/              # Next.js App Router pages
│   │   ├── dashboard/    # Dashboard KPI & grafik
│   │   ├── pos/          # Kasir / POS
│   │   ├── products/     # Manajemen produk
│   │   ├── inventory/    # Stok & gudang
│   │   ├── purchases/    # Pembelian & supplier
│   │   ├── customers/    # Pelanggan
│   │   ├── bon/          # Bon / kredit musiman
│   │   ├── expenses/     # Pengeluaran
│   │   ├── transactions/ # Riwayat transaksi
│   │   ├── reports/      # Laporan & export
│   │   └── settings/     # Pengaturan toko
│   ├── components/       # Reusable components
│   ├── lib/              # Utils & API client
│   ├── types/            # TypeScript types
│   ├── hooks/            # Custom hooks
│   └── data/             # Mock data (development)
├── server/
│   ├── api.mjs           # Express API server
│   └── db.mjs            # PGlite database setup
└── supabase/
    └── migrations/       # SQL migration files (untuk Supabase Cloud)
```

---

## 🗺️ Roadmap

| Rilis | Status | Fitur |
|---|---|---|
| **R1 MVP** | ✅ Selesai | POS tunai, Produk, Stok, Pembelian, Pengeluaran, Laporan dasar |
| **R2** | 🔶 Sebagian | Bon musiman, Retur, Dashboard KPI+grafik, Rekap |
| **R3** | 📋 Planned | Shift kas, Opname, Batch/expiry, Pembelian kredit |
| **R4** | 📋 Planned | Multi-cabang, ESC/POS, Analitik lanjutan |

---

## 📄 Lisensi

MIT License — bebas digunakan dan dimodifikasi.
