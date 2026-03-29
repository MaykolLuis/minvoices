-- Create currencies table
CREATE TABLE IF NOT EXISTS currencies (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  symbol TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Insert default currencies
INSERT OR IGNORE INTO currencies (id, code, name, symbol, is_default) VALUES
  ('czk', 'CZK', 'Czech Koruna', 'Kč', 1),
  ('eur', 'EUR', 'Euro', '€', 0),
  ('usd', 'USD', 'US Dollar', '$', 0);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_currencies_code ON currencies(code);
CREATE INDEX IF NOT EXISTS idx_currencies_active ON currencies(is_active);
CREATE INDEX IF NOT EXISTS idx_currencies_default ON currencies(is_default);
