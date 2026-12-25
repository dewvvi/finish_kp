BEGIN;

-- 1. Tabel penghitung nomor pesanan tahunan (reset tiap 1 Januari waktu WIB)
CREATE TABLE IF NOT EXISTS order_counters (
  order_year INTEGER PRIMARY KEY,
  last_seq INTEGER NOT NULL DEFAULT 0 CHECK (last_seq >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tambah kolom nomor urut tahunan (kolom id & order_seq lama tetap utuh)
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS order_year INTEGER,
  ADD COLUMN IF NOT EXISTS order_year_seq INTEGER,
  ADD COLUMN IF NOT EXISTS order_number VARCHAR(12);

-- 3. Backfill pesanan lama berdasarkan urutan waktu per tahun WIB (termasuk Dibatalkan)
WITH base AS (
  SELECT
    o.id,
    EXTRACT(YEAR FROM (o.created_at AT TIME ZONE 'Asia/Jakarta'))::INTEGER AS yr,
    COALESCE(
      (
        SELECT MAX(o2.order_year_seq)
        FROM orders o2
        WHERE o2.order_year = EXTRACT(YEAR FROM (o.created_at AT TIME ZONE 'Asia/Jakarta'))::INTEGER
      ),
      0
    ) AS max_existing,
    o.created_at,
    o.order_seq
  FROM orders o
  WHERE o.order_year IS NULL OR o.order_year_seq IS NULL
),
ranked AS (
  SELECT
    id,
    yr,
    (
      max_existing + ROW_NUMBER() OVER (
        PARTITION BY yr
        ORDER BY created_at ASC, order_seq ASC, id ASC
      )
    )::INTEGER AS seq
  FROM base
)
UPDATE orders o
SET
  order_year = r.yr,
  order_year_seq = r.seq,
  order_number = CASE
    WHEN r.seq < 100000 THEN LPAD(r.seq::TEXT, 5, '0')
    ELSE r.seq::TEXT
  END
FROM ranked r
WHERE o.id = r.id;

-- Jika ada baris yang sudah punya order_year_seq tetapi order_number masih kosong
UPDATE orders
SET order_number = CASE
  WHEN order_year_seq < 100000 THEN LPAD(order_year_seq::TEXT, 5, '0')
  ELSE order_year_seq::TEXT
END
WHERE order_number IS NULL AND order_year_seq IS NOT NULL;

-- 4. Sinkronkan counter ke angka terakhir tiap tahun (aman bila dijalankan ulang)
INSERT INTO order_counters (order_year, last_seq, updated_at)
SELECT
  order_year,
  MAX(order_year_seq),
  NOW()
FROM orders
WHERE order_year IS NOT NULL AND order_year_seq IS NOT NULL
GROUP BY order_year
ON CONFLICT (order_year) DO UPDATE
SET
  last_seq = GREATEST(order_counters.last_seq, EXCLUDED.last_seq),
  updated_at = NOW();

-- 5. Kunci integritas & indeks pencarian
ALTER TABLE orders
  ALTER COLUMN order_year SET NOT NULL,
  ALTER COLUMN order_year_seq SET NOT NULL,
  ALTER COLUMN order_number SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_year_seq
  ON orders (order_year, order_year_seq);

CREATE INDEX IF NOT EXISTS idx_orders_order_number
  ON orders (order_number);

COMMIT;