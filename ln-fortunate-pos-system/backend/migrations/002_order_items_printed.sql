ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS is_printed BOOLEAN NOT NULL DEFAULT FALSE;

-- Tandai item lama yang notanya sudah berstatus tercetak agar tidak tercetak ulang
UPDATE order_items oi
SET is_printed = TRUE
FROM orders o
WHERE oi.order_id = o.id
  AND o.is_printed = TRUE
  AND oi.is_printed = FALSE;