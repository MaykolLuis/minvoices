-- Create tax_rates table
CREATE TABLE IF NOT EXISTS tax_rates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  rate REAL NOT NULL,
  description TEXT,
  is_default BOOLEAN NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Insert default tax rates
INSERT OR IGNORE INTO tax_rates (id, name, rate, description, is_default) VALUES
  ('standard', 'Standard rate', 21.0, 'Standard VAT rate', 1),
  ('reduced', 'Reduced rate', 15.0, 'Reduced VAT rate for food, books, etc.', 0),
  ('zero', 'Zero rate', 0.0, 'Zero-rated goods and services', 0);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_tax_rates_name ON tax_rates(name);
CREATE INDEX IF NOT EXISTS idx_tax_rates_active ON tax_rates(is_active);
CREATE INDEX IF NOT EXISTS idx_tax_rates_default ON tax_rates(is_default);
