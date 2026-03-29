-- Create invoice_status table
CREATE TABLE IF NOT EXISTS invoice_status (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  color TEXT NOT NULL DEFAULT '#6B7280',
  is_active BOOLEAN NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Insert default invoice statuses
INSERT OR IGNORE INTO invoice_status (id, name, description, color, is_active) VALUES
  ('paid', 'Paid', 'Invoice has been fully paid', '#10B981', 1),
  ('pending', 'Pending', 'Payment is pending verification', '#F59E0B', 1),
  ('unpaid', 'Unpaid', 'Invoice has not been paid yet', '#EF4444', 1),
  ('draft', 'Draft', 'Invoice is still in draft mode', '#6B7280', 1),
  ('overdue', 'Overdue', 'Invoice payment is overdue', '#DC2626', 1),
  ('cancelled', 'Cancelled', 'Invoice has been cancelled', '#7C3AED', 1),
  ('refunded', 'Refunded', 'Invoice has been fully refunded', '#0891B2', 1),
  ('partially_paid', 'Partially Paid', 'Invoice has been partially paid', '#8B5CF6', 1);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_invoice_status_active ON invoice_status(is_active);
CREATE INDEX IF NOT EXISTS idx_invoice_status_name ON invoice_status(name);
