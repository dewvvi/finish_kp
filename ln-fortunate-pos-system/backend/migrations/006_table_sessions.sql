-- ============================================================================
-- Sesi Meja QR (Klaim Nama & No. Telp Sebelum Masuk Katalog + TTL 30 Menit)
-- ============================================================================

CREATE TABLE IF NOT EXISTS table_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id UUID UNIQUE NOT NULL REFERENCES tables(id) ON DELETE CASCADE,
  session_token VARCHAR(128) NOT NULL,
  customer_name VARCHAR(100) NOT NULL,
  customer_phone VARCHAR(30) NOT NULL,
  order_id VARCHAR(40) NULL REFERENCES orders(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_table_sessions_unorder_expiry
  ON table_sessions(expires_at)
  WHERE order_id IS NULL;