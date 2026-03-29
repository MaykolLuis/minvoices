# Business Data Migration

This migration script updates your database to support business-specific data for all finance tables.

## What It Does

The migration script will:

1. **Create Business-Specific Copies**: For each existing global record, it creates copies for each business
2. **Preserve Global Data**: Original records remain as global (business_id = null) 
3. **Add Sample Data**: Adds sample business-specific records for testing
4. **Update All Tables**: Currencies, Tax Rates, Payment Methods, Invoice Status, and Job Titles

## Tables Updated

- ✅ **currencies** - Adds business_id column and creates business-specific currencies
- ✅ **tax_rates** - Adds business_id column and creates business-specific tax rates  
- ✅ **payment_methods** - Adds business_id column and creates business-specific payment methods
- ✅ **invoice_status** - Adds business_id column and creates business-specific invoice statuses
- ✅ **job_titles** - Adds business_id column and creates business-specific job titles

## How to Run

### Option 1: Using npm script (Recommended)

```bash
npm run migrate-business-data
```

### Option 2: Direct execution

```bash
node migrate-business-data.js
```

## What Happens During Migration

### 1. Business Detection
- Finds all existing businesses in the database
- If no businesses exist, creates a sample "Sample Business"

### 2. Data Duplication
For each existing global record, the script creates business-specific copies:

**Example - Currencies:**
- Original: `CZK` (global, business_id = null)
- Copies: `MIN-CZK`, `BUS2-CZK`, etc. (business-specific)

**Example - Tax Rates:**
- Original: `cz-standard` (global, business_id = null)  
- Copies: `{business-id}-cz-standard` (business-specific)

### 3. Sample Data Addition
Adds sample business-specific records for testing:
- **Currencies**: BTC (Bitcoin), ETH (Ethereum)
- **Tax Rates**: Digital Services Tax (5%), Import Tax (15%)
- **Payment Methods**: Cryptocurrency, Bank Transfer
- **Invoice Statuses**: Pending Review, Approved
- **Job Titles**: Blockchain Developer, Data Scientist

### 4. Summary Report
Displays a complete summary showing:
- Total records per table
- Global vs business-specific counts
- Business list with IDs

## Migration Output Example

```
🚀 Starting business data migration...

Found 2 businesses
Updating currencies...
  ✓ Created currency: MIN-CZK for business: Minvoice HQ
  ✓ Created currency: MIN-EUR for business: Minvoice HQ
✓ Updated 4 currencies for 2 businesses

Updating tax rates...
  ✓ Created tax rate: abc12345-cz-standard for business: Minvoice HQ
✓ Updated 4 tax rates for 2 businesses

=== DATABASE SUMMARY ===
currencies:
  Total: 12
  Global (business_id = null): 4
  Business-specific: 8

Businesses: 2
  - Minvoice HQ (abc12345-...)
  - Business Two (def67890-...)

✅ Migration completed successfully!
```

## After Migration

### Testing Business Isolation

1. **Restart your application**: `npm run dev`
2. **Navigate to finance sections**: Currencies, Taxes, Payment Methods, Invoice Status
3. **Verify data isolation**: 
   - Each business sees its own data + global data
   - New records are assigned to the active business
   - Cross-business access is prevented

### Data Structure

**Global Records** (shared across all businesses):
```sql
SELECT * FROM currencies WHERE business_id IS NULL;
```

**Business-Specific Records** (visible only to specific business):
```sql
SELECT * FROM currencies WHERE business_id = 'business-123';
```

**Combined View** (what users see):
```sql
SELECT * FROM currencies 
WHERE business_id IS NULL OR business_id = 'active-business-id';
```

## Safety Features

- ✅ **Non-destructive**: Original global data is preserved
- ✅ **Idempotent**: Can be run multiple times safely
- ✅ **Error handling**: Skips duplicates gracefully
- ✅ **Rollback friendly**: Manual rollback possible if needed

## Manual Rollback (if needed)

If you need to remove the migration data:

```sql
-- Remove business-specific records
DELETE FROM currencies WHERE business_id IS NOT NULL;
DELETE FROM tax_rates WHERE business_id IS NOT NULL;
DELETE FROM payment_methods WHERE business_id IS NOT NULL;
DELETE FROM invoice_status WHERE business_id IS NOT NULL;
DELETE FROM job_titles WHERE business_id IS NOT NULL;
```

## Troubleshooting

### "No businesses found"
The script automatically creates a sample business if none exist.

### "Database locked"
Make sure your application is not running when executing the migration.

### "Permission denied"
Ensure you have write permissions to the database file.

### "Module not found: better-sqlite3"
Install the dependency: `npm install better-sqlite3`

## Next Steps

After migration:

1. ✅ Test the UI to verify business-specific data display
2. ✅ Create new records to verify business assignment
3. ✅ Switch between businesses to test data isolation
4. ✅ Verify audit logs include business IDs

Your application is now ready for multi-business finance management! 🎯
