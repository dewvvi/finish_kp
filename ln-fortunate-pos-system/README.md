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

# LN Fortunate Coffee — POS Kasir & QR Digital Ordering System

Sistem informasi pemesanan mandiri berbasis **QR Code Meja** yang terintegrasi secara *real-time* (Server-Sent Events) dengan **Dashboard Kasir (POS)** dan database **PostgreSQL**.

---

## Arsitektur Sistem & Port Layanan

Proyek ini terdiri dari **3 aplikasi** yang berjalan secara bersamaan:

| Folder | Peran Aplikasi | Port Default | Alamat Lokal |
| :--- | :--- | :---: | :--- |
| `backend` | REST API Server, SSE Real-Time & Koneksi PostgreSQL | `3000` | `http://localhost:3000` |
| `frontend-kasir` | Dashboard Operasional Kasir, Manajemen Meja & Menu | `5173` | `http://localhost:5173` |
| `frontend-qr` | Katalog Menu & Pemesanan Pelanggan via Scan QR Meja | `5174` | `http://localhost:5174` |

---

## 1. Prasyarat Perangkat Lunak (Device Baru)

Pastikan perangkat baru sudah terpasang komponen berikut sebelum menjalankan program:

1. **Node.js** versi **18 LTS atau lebih baru** (sudah termasuk `npm`). Verifikasi melalui terminal:
   ```bash
   node -v
   npm -v
   ```
2. **PostgreSQL** versi **14 atau lebih baru** (beserta **pgAdmin 4** atau CLI `psql`) dengan status service **Running / Aktif**.
3. **Browser Modern** (Google Chrome atau Microsoft Edge).

> **Catatan Khusus Pengguna Windows (PowerShell):**
> Jika muncul error *"running scripts is disabled on this system"* saat menjalankan perintah `npm` atau `npx`, jalankan perintah berikut **satu kali** di PowerShell:
> ```powershell
> Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
> ```

---

## 2. Persiapan Database PostgreSQL

1. Buka **pgAdmin 4** (atau terminal `psql`).
2. Buat database kosong baru dengan nama **`ln_fortunate_pos`**:
   ```sql
   CREATE DATABASE ln_fortunate_pos;
   ```
3. Pastikan Anda mengingat **username** (default: `postgres`), **password**, dan **port** (default: `5432`) PostgreSQL pada perangkat tersebut.

---

## 3. Konfigurasi Environment (`.env`)

Buat file `.env` di dalam masing-masing folder berikut. Ganti `password_postgres` pada `backend/.env` sesuai password PostgreSQL di perangkat yang digunakan.

### A. `backend/.env`
```env
PORT=3000
DATABASE_URL=postgresql://postgres:password_postgres@localhost:5432/ln_fortunate_pos
QR_FRONTEND_URL=http://localhost:5174
FRONTEND_QR_URL=http://localhost:5174
CORS_ORIGINS=http://localhost:5173,http://localhost:5174
JWT_SECRET=ln-fortunate-coffee-secret-key-2026
CASHIER_USERNAME=admin
CASHIER_PASSWORD=admin123
```

### B. `frontend-kasir/.env`
```env
VITE_API_BASE_URL=http://localhost:3000
```

### C. `frontend-qr/.env`
```env
VITE_API_BASE_URL=http://localhost:3000
```

---

## 4. Instalasi Dependensi & Inisialisasi Data Awal (`Seed`)

Buka terminal pada folder utama proyek (`ln-fortunate-pos-system`), lalu jalankan langkah berikut secara berurutan:

### Langkah 4.1 — Install Dependensi di Ketiga Folder
```bash
# 1. Install dependensi Backend
cd backend
npm install

# 2. Install dependensi Frontend Kasir
cd ../frontend-kasir
npm install

# 3. Install dependensi Frontend QR Menu
cd ../frontend-qr
npm install
cd ..
```

### Langkah 4.2 — Buat Tabel & Isi Data Awal Database (Cukup 1 Kali)
Jalankan skrip `seed` di dalam folder `backend` untuk membuat seluruh tabel PostgreSQL secara otomatis sekaligus mengisi data awal (**12 kategori**, **147 item menu**, **17 meja awal `M01`–`M17` dengan token QR unik**, dan **akun kasir default**):

```bash
cd backend
npm run seed
```

> **Penting:** Perintah `npm run seed` **hanya perlu dijalankan satu kali** saat instalasi awal di perangkat baru.

---

## 5. Menjalankan Aplikasi (3 Terminal Terpisah)

Buka **3 tab/jendela terminal terpisah** dari folder utama proyek (`ln-fortunate-pos-system`) dan jalankan ketiga layanan berikut secara bersamaan:

### Terminal 1 — Backend Server (Port `3000`)
```bash
cd backend
npm run dev
```
*Verifikasi: Muncul keterangan server berjalan di port `3000` dan terhubung ke database PostgreSQL.*

### Terminal 2 — Dashboard Kasir (Port `5173`)
```bash
cd frontend-kasir
npx vite --port 5173
```
*Verifikasi: Dashboard Kasir aktif dan dapat dibuka di **`http://localhost:5173`**.*

### Terminal 3 — Server Frontend QR Menu (Port `5174`)
```bash
cd frontend-qr
npx vite --port 5174
```
*Verifikasi: Server frontend QR aktif di port `5174`. **Jangan** membuka `http://localhost:5174` secara langsung tanpa token meja—ambil link bertokennya melalui langkah pada Bagian 6.*

---

## 6. Cara Membuka QR Menu Pelanggan (Link Bertoken)

Setiap meja memiliki satu URL unik dengan token keamanan (`http://localhost:5174/?table=M05&token=...`). Anda dapat memperoleh link tersebut melalui salah satu dari dua cara berikut:

### Cara A — Melalui Perintah PowerShell (Ambil Link Token via Terminal)
Buka jendela **PowerShell** baru (pastikan Backend di Terminal 1 sudah berjalan), lalu jalankan perintah berikut untuk mendapatkan link bertoken **Meja 05** (ganti `05` dengan nomor meja yang diinginkan), masukan secara terpisah jadi 2 step:
```powershell
-- 1
$login = Invoke-RestMethod -Uri "http://localhost:3000/api/auth/login" -Method POST -ContentType "application/json" -Body '{"username":"admin","password":"admin123"}'
--2
(Invoke-RestMethod -Uri "http://localhost:3000/api/qr-code/05" -Headers @{ Authorization = "Bearer $($login.token)" }).orderUrl
```
*Salin URL hasil output PowerShell (format: `http://localhost:5174/?table=M05&token=...`) dan tempel ke browser untuk membuka halaman pemesanan Meja 05.*

### Cara B — Melalui Dashboard Kasir (Salin Link / Unduh Gambar QR)
1. Buka **`http://localhost:5173`** di browser dan login menggunakan akun kasir default:
   - **Username:** `admin`
   - **Password:** `admin123`
2. Masuk ke menu **Status Meja** di sidebar kiri.
3. Klik tombol **QR Code Meja** pada kartu meja yang diinginkan (misalnya **Meja 05**).
4. Klik ikon **Salin URL** untuk menyalin link bertoken ke clipboard, atau klik **Unduh QR (.png)** / **Cetak QR**.
5. Tempel URL tersebut ke tab browser baru (gunakan *Inspect Element -> Toggle Device Toolbar* untuk tampilan mobile) untuk mulai menguji pemesanan pelanggan.

---

## 7. Menjalankan Ulang Aplikasi di Hari Berikutnya

Seluruh data meja baru, perubahan menu, kategori, dan riwayat transaksi tersimpan secara permanen di database PostgreSQL `ln_fortunate_pos`. Saat perangkat dimatikan atau aplikasi dijalankan ulang di lain waktu:
- **Tidak perlu** membuat database ulang maupun menjalankan `npm run seed` lagi.
- Cukup jalankan kembali **3 perintah pada Bagian 5** (`backend`, `frontend-kasir`, dan `frontend-qr`).

---
