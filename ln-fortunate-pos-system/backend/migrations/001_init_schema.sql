-- ============================================================================
-- LN Fortunate Coffee - PostgreSQL Relational Schema
-- Menjamin integritas transaksi:
--   1. Satu meja maksimal memiliki satu nota aktif (Partial Unique Index)
--   2. Snapshot harga & nama menu pada setiap item pesanan
--   3. Dukungan penambahan batch pesanan berulang pada nota aktif yang sama
--   4. Penguncian nota lunas & audit pembayaran QRIS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Tabel Pengguna (Kasir / Admin)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(100) NOT NULL DEFAULT 'Kasir',
  role VARCHAR(20) NOT NULL DEFAULT 'CASHIER' CHECK (role IN ('ADMIN', 'CASHIER')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Kategori Menu
CREATE TABLE IF NOT EXISTS categories (
  id VARCHAR(80) PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel Menu
CREATE TABLE IF NOT EXISTS menus (
  id VARCHAR(100) PRIMARY KEY,
  category_id VARCHAR(80) NOT NULL REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  name VARCHAR(150) NOT NULL,
  short_name VARCHAR(100) NULL,
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK (price >= 0),
  image_url TEXT NOT NULL,
  tag VARCHAR(30) NULL,
  calories VARCHAR(30) NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_menus_category ON menus(category_id);
CREATE INDEX IF NOT EXISTS idx_menus_active ON menus(is_active, is_deleted);

-- 4. Tabel Meja & Token QR Code
CREATE TABLE IF NOT EXISTS tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_code VARCHAR(20) UNIQUE NOT NULL,
  table_number VARCHAR(10) UNIQUE NOT NULL,
  capacity INTEGER NOT NULL DEFAULT 4 CHECK (capacity >= 1 AND capacity <= 50),
  qr_token VARCHAR(128) UNIQUE NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'Tersedia'
    CHECK (status IN ('Tersedia', 'Sedang digunakan', 'Menunggu Dibersihkan')),
  active_order_id VARCHAR(40) NULL,
  cleaning_since VARCHAR(20) NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tables_status ON tables(status);

-- 5. Tabel Nota Pemesanan (Orders)
CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(40) PRIMARY KEY,
  order_seq BIGSERIAL NOT NULL,
  table_id UUID NOT NULL REFERENCES tables(id) ON DELETE RESTRICT,
  table_number VARCHAR(10) NOT NULL,
  session_token VARCHAR(128) NOT NULL,
  customer_name VARCHAR(100) NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Diproses'
    CHECK (status IN ('Diproses', 'Selesai', 'Dibatalkan')),
  note TEXT NOT NULL DEFAULT '',
  subtotal INTEGER NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_amount INTEGER NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount INTEGER NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  batch_count INTEGER NOT NULL DEFAULT 1 CHECK (batch_count >= 1),
  payment_method VARCHAR(40) NULL,
  paid_at TIMESTAMPTZ NULL,
  paid_at_label VARCHAR(30) NULL,
  is_printed BOOLEAN NOT NULL DEFAULT FALSE,
  printed_at_label VARCHAR(30) NULL,
  created_at_label VARCHAR(30) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- CONSTRAINT KUNCI: Satu meja maksimal hanya boleh memiliki 1 nota aktif ('Diproses') pada waktu bersamaan
CREATE UNIQUE INDEX IF NOT EXISTS uq_one_active_order_per_table
  ON orders (table_id)
  WHERE status = 'Diproses';

CREATE INDEX IF NOT EXISTS idx_orders_table_status ON orders(table_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);

-- 6. Tabel Detail Item Pesanan (Mendukung Multi-Batch & Snapshot Harga)
CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id VARCHAR(40) NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_id VARCHAR(100) NOT NULL REFERENCES menus(id) ON DELETE RESTRICT,
  batch_number INTEGER NOT NULL DEFAULT 1 CHECK (batch_number >= 1),
  menu_name_snapshot VARCHAR(150) NOT NULL,
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  image_snapshot TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);

-- 7. Tabel Riwayat Pembayaran (QRIS Manual Verification & Ready for Gateway Webhook)
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id VARCHAR(40) UNIQUE NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  cashier_username VARCHAR(50) NOT NULL,
  payment_method VARCHAR(40) NOT NULL DEFAULT 'QRIS Kasir',
  provider VARCHAR(30) NOT NULL DEFAULT 'MANUAL_QRIS',
  verification_status VARCHAR(30) NOT NULL DEFAULT 'VERIFIED_MANUAL'
    CHECK (verification_status IN ('PENDING_VERIFICATION', 'VERIFIED_MANUAL', 'VERIFIED_WEBHOOK', 'FAILED')),
  reference_code VARCHAR(100) UNIQUE NOT NULL,
  qris_payload TEXT NULL,
  amount_due INTEGER NOT NULL CHECK (amount_due >= 0),
  amount_paid INTEGER NOT NULL CHECK (amount_paid >= 0),
  gateway_raw_response JSONB NULL,
  verified_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_reference ON payments(reference_code);
