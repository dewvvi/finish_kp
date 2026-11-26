# LN Fortunate Coffee — Integrated POS & QR Ordering System

Arsitektur terintegrasi untuk operasional **Program Kasir (`frontend-kasir`)** dan **Program QR Menu Pelanggan (`frontend-qr`)** menggunakan satu **Backend Terpusat (Node.js + Express + TypeScript)** dan satu database **PostgreSQL** dengan komunikasi real-time **Server-Sent Events (SSE)**.

## Struktur Proyek

```text
ln-fortunate-pos-system/
├── backend/                     # Backend terpusat (Express + TypeScript + PostgreSQL + SSE)
│   ├── migrations/
│   │   └── 001_init_schema.sql  # DDL PostgreSQL lengkap (constraint, index parsial, relasi)
│   ├── src/
│   │   ├── config/env.ts        # Validasi environment variables
│   │   ├── db/
│   │   │   ├── pool.ts          # Koneksi PostgreSQL pool & helper transaksi ACID
│   │   │   ├── migrate.ts       # Runner migrasi SQL otomatis
│   │   │   └── seed.ts          # Seeder kategori, menu awal, & 17 meja dengan QR token unik
│   │   ├── middlewares/
│   │   │   └── auth.ts          # Autentikasi sesi Kasir & validasi token QR Meja
│   │   ├── realtime/
│   │   │   └── sse.ts           # Server-Sent Events (SSE) broadcaster (Kasir & QR Table)
│   │   ├── routes/
│   │   │   ├── public.routes.ts # Endpoint publik QR Menu (session, menu, orders, SSE)
│   │   │   └── admin.routes.ts  # Endpoint terproteksi Kasir (CRUD menu/kategori/meja, QRIS, SSE)
│   │   ├── services/
│   │   │   ├── menuService.ts   # Logika CRUD kategori & menu
│   │   │   ├── tableService.ts  # Logika CRUD meja, generator token acak, & QR Code PNG
│   │   │   ├── orderService.ts  # Logika nota aktif, multi-batch item, & row locking
│   │   │   └── paymentService.ts# Logika pembayaran QRIS (verifikasi kasir + siap webhook)
│   │   ├── types/pos.ts         # Kontrak DTO terpadu
│   │   ├── utils/crypto.ts      # Scrypt password hash, HMAC token, random QR token, WIB time
│   │   └── index.ts             # Entry point Express server
│   ├── .env.example
│   ├── package.json
│   └── tsconfig.json
├── frontend-kasir-patch/        # File integrasi siap pakai untuk repository tableflow-admin
│   ├── src/types/pos.ts
│   ├── src/services/api.ts
│   ├── src/hooks/usePOSRealtime.ts
│   ├── src/components/TableQRModal.tsx
│   └── .env.example
└── frontend-qr-patch/           # File integrasi siap pakai untuk repository ln-fortunate-coffee
    ├── src/types.ts
    ├── src/services/api.ts
    ├── src/App.tsx
    └── .env.example
```

## Cara Menjalankan

### 1. Setup Database & Backend
```bash
cd backend
cp .env.example .env
# Sesuaikan DATABASE_URL, QR_MENU_BASE_URL, dan kredensial kasir di .env
npm install
npm run migrate
npm run seed
npm run dev
```

### 2. Integrasi Frontend Kasir (`tableflow-admin`)
1. Salin seluruh folder `public/assets/menu/` dari `tableflow-admin` ke `backend/public/assets/menu/` agar satu sumber gambar melayani kedua frontend.
2. Salin file di `frontend-kasir-patch/src/` ke dalam folder `src/` pada `tableflow-admin`.
3. Tambahkan komponen `<TableQRModal />` dan tombol tambah/edit/hapus meja pada `TableStatusPage.tsx` (panduan lengkap tersedia di `INTEGRATION_GUIDE.md`).

### 3. Integrasi Frontend QR Menu (`ln-fortunate-coffee`)
1. Salin file di `frontend-qr-patch/src/` ke dalam folder `src/` pada `ln-fortunate-coffee`.
2. Seluruh tampilan layar (`WelcomeScreen`, `CatalogScreen`, `MenuDetailScreen`, `CartScreen`, `ReceiptScreen`) dipertahankan 100% tanpa perubahan desain.
