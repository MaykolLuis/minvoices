-- Create payment_methods table
CREATE TABLE IF NOT EXISTS payment_methods (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Insert default payment methods
INSERT OR IGNORE INTO payment_methods (id, name, description, is_active) VALUES
  ('cash', 'Cash', 'Physical cash payments', 1),
  ('credit_card', 'Credit Card', 'Credit card payments', 1),
  ('debit_card', 'Debit Card', 'Debit card payments', 1),
  ('bank_transfer', 'Bank Transfer', 'Direct bank transfers', 1),
  ('paypal', 'PayPal', 'PayPal payments', 1),
  ('apple_pay', 'Apple Pay', 'Apple Pay mobile payments', 1),
  ('google_pay', 'Google Pay', 'Google Pay mobile payments', 1);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_payment_methods_active ON payment_methods(is_active);
CREATE INDEX IF NOT EXISTS idx_payment_methods_name ON payment_methods(name);
