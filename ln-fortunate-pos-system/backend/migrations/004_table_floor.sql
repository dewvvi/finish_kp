DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'tables'
      AND column_name = 'floor'
  ) THEN
    ALTER TABLE tables
      ADD COLUMN floor SMALLINT NOT NULL DEFAULT 1
      CHECK (floor IN (1, 2));

    UPDATE tables
    SET floor = CASE
      WHEN NULLIF(REGEXP_REPLACE(table_number, '\D', '', 'g'), '')::INTEGER BETWEEN 1 AND 5 THEN 1
      WHEN NULLIF(REGEXP_REPLACE(table_number, '\D', '', 'g'), '')::INTEGER BETWEEN 6 AND 14 THEN 2
      ELSE 1
    END;
  END IF;
END $$;