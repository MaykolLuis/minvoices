-- Migration Script: Standardize Product Types
-- Run this script to migrate legacy 'product'/'products' types to 'physical'
-- 
-- Canonical product types: physical, service, digital, fee
-- Legacy types to migrate: product, products -> physical

-- Step 1: Update existing rows with legacy types
UPDATE products SET type = 'physical' WHERE type IN ('product', 'products');

-- Step 2: Verify the migration
SELECT type, COUNT(*) as count FROM products GROUP BY type;

-- Note: The CHECK constraint in the database schema has been updated to:
-- CHECK(type IN ('physical', 'product', 'service', 'digital', 'fee'))
-- 
-- The 'product' type is kept in the constraint for backward compatibility
-- with any old backups, but all new products should use 'physical'.
