-- Migration Script: Update Products Table CHECK Constraint
-- This script updates the products table to include 'physical' in the type constraint
-- 
-- IMPORTANT: This script recreates the products table. Make sure to backup your database first!

-- Step 1: Create backup of existing data
CREATE TABLE products_backup AS SELECT * FROM products;

-- Step 2: Drop the original table
DROP TABLE products;

-- Step 3: Recreate the table with updated CHECK constraint
CREATE TABLE products (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('physical', 'product', 'service', 'digital', 'fee')),
  name TEXT NOT NULL,
  description TEXT,
  sku TEXT,
  category_id TEXT,
  unit_id TEXT,
  default_unit_price REAL NOT NULL DEFAULT 0,
  currency_code TEXT NOT NULL DEFAULT 'CZK',
  cost_price REAL,
  tax_rate_id TEXT,
  track_inventory INTEGER NOT NULL DEFAULT 0 CHECK(track_inventory IN (0,1)),
  stock_on_hand REAL NOT NULL DEFAULT 0,
  file_path TEXT,
  image_path TEXT,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES product_categories(id) ON DELETE SET NULL,
  FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE SET NULL,
  FOREIGN KEY (tax_rate_id) REFERENCES tax_rates(id) ON DELETE SET NULL
);

-- Step 4: Restore data from backup
INSERT INTO products SELECT * FROM products_backup;

-- Step 5: Recreate indexes
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_business_name ON products(business_id, name);
CREATE INDEX IF NOT EXISTS idx_products_business_type ON products(business_id, type);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_business_active ON products(business_id, is_active);
CREATE INDEX IF NOT EXISTS idx_products_inventory ON products(business_id, track_inventory, stock_on_hand);
CREATE INDEX IF NOT EXISTS idx_products_tax_rate_id ON products(tax_rate_id);

-- Step 6: Create partial unique index for SKU (allows multiple NULLs)
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_business_sku ON products(business_id, sku) WHERE sku IS NOT NULL;

-- Step 7: Migrate legacy types to 'physical'
UPDATE products SET type = 'physical' WHERE type IN ('product', 'products');

-- Step 8: Clean up backup table
DROP TABLE products_backup;

-- Step 9: Verify the migration
SELECT type, COUNT(*) as count FROM products GROUP BY type;
