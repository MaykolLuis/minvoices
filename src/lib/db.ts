import "server-only"

import Database from "better-sqlite3"
import { randomUUID } from "node:crypto"
import fs from "node:fs"
import path from "node:path"

const dbDirectory = path.join(process.cwd(), "data")
const dbPath = path.join(dbDirectory, "minvoices.db")

if (!fs.existsSync(dbDirectory)) {
  fs.mkdirSync(dbDirectory, { recursive: true })
}

const globalForDb = globalThis as unknown as {
  sqliteDb?: Database.Database
}

export const db =
  globalForDb.sqliteDb ??
  new Database(dbPath, {
    fileMustExist: false,
  })

const roleSeeds = [
  {
    value: "owner",
    label: "Owner",
    description:
      "Full control across the workspace, including managing businesses and promoting members.",
  },
  {
    value: "admin",
    label: "Admin",
    description:
      "Manages invoicing and teams but cannot delete the workspace or demote owners.",
  },
  {
    value: "employee",
    label: "Employee",
    description:
      "Can create and manage invoices assigned to them but cannot change workspace settings.",
  },
]

const ensureColumn = (table: string, column: string, definition: string) => {
  const columns = db
    .prepare(`PRAGMA table_info(${table})`)
    .all() as { name: string }[]
  const exists = columns.some((col) => col.name === column)
  if (!exists) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
  }
}

const cleanupBusinessesTable = () => {
  // Check if old columns exist that need to be removed
  const columns = db
    .prepare("PRAGMA table_info(businesses)")
    .all() as { name: string }[]
  
  const hasOldCurrency = columns.some((col) => col.name === "currency")
  const hasOldTaxId = columns.some((col) => col.name === "tax_id")
  
  if (!hasOldCurrency && !hasOldTaxId) {
    return // Already clean
  }
  
  // SQLite doesn't support DROP COLUMN directly, so we need to recreate the table
  // First, migrate any data from old currency column to currency_code if needed
  db.prepare(`
    UPDATE businesses 
    SET currency_code = COALESCE(currency_code, 'CZK')
    WHERE currency_code IS NULL OR currency_code = ''
  `).run()
  
  // Disable foreign keys temporarily to prevent cascade deletes
  db.exec(`PRAGMA foreign_keys = OFF;`)
  
  // Create new table with correct schema
  db.exec(`
    CREATE TABLE IF NOT EXISTS businesses_new (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      address_line TEXT,
      city TEXT,
      state TEXT,
      postal_code TEXT,
      country TEXT,
      phone TEXT,
      email TEXT,
      website TEXT,
      identification_number TEXT,
      currency_code TEXT DEFAULT 'CZK',
      default_tax_rate_id TEXT,
      bank_account TEXT,
      logo_path TEXT
    );
  `)
  
  // Copy data from old table to new table
  db.exec(`
    INSERT INTO businesses_new (id, name, created_at, address_line, city, state, postal_code, country, phone, email, website, identification_number, currency_code, default_tax_rate_id, bank_account, logo_path)
    SELECT id, name, created_at, address_line, city, state, postal_code, country, phone, email, website, identification_number, 
           COALESCE(currency_code, 'CZK'), default_tax_rate_id, bank_account, logo_path
    FROM businesses;
  `)
  
  // Drop old table and rename new one
  db.exec(`DROP TABLE businesses;`)
  db.exec(`ALTER TABLE businesses_new RENAME TO businesses;`)
  
  // Re-enable foreign keys
  db.exec(`PRAGMA foreign_keys = ON;`)
}

const ensureUserProfileColumns = () => {
  ensureColumn("users", "job_title", "TEXT")
  ensureColumn("users", "phone", "TEXT")
  ensureColumn("users", "address_line", "TEXT")
  ensureColumn("users", "city", "TEXT")
  ensureColumn("users", "state", "TEXT")
  ensureColumn("users", "postal_code", "TEXT")
  ensureColumn("users", "country", "TEXT")
  ensureColumn("users", "identification_number", "TEXT")
  ensureColumn("users", "bank_account", "TEXT")
  ensureColumn("users", "password_changed_at", "TEXT DEFAULT CURRENT_TIMESTAMP")
  ensureColumn("users", "suspended_at", "TEXT")
  ensureColumn("users", "suspended_by", "TEXT")
  ensureColumn("users", "profile_image", "TEXT")
  ensureColumn("users", "thumbnail_path", "TEXT")
  
  // Business profile columns
  ensureColumn("businesses", "address_line", "TEXT")
  ensureColumn("businesses", "city", "TEXT")
  ensureColumn("businesses", "state", "TEXT")
  ensureColumn("businesses", "postal_code", "TEXT")
  ensureColumn("businesses", "country", "TEXT")
  ensureColumn("businesses", "phone", "TEXT")
  ensureColumn("businesses", "email", "TEXT")
  ensureColumn("businesses", "website", "TEXT")
  ensureColumn("businesses", "identification_number", "TEXT")
  ensureColumn("businesses", "currency_code", "TEXT DEFAULT 'CZK'")
  ensureColumn("businesses", "default_tax_rate_id", "TEXT")
  ensureColumn("businesses", "bank_account", "TEXT")
  ensureColumn("businesses", "logo_path", "TEXT")

  // Reorder suggestions global toggle
  ensureColumn("businesses", "reorder_suggestions_enabled", "INTEGER NOT NULL DEFAULT 1")
  
  // Clean up old/duplicate columns from businesses table
  cleanupBusinessesTable()
  db.prepare(
    `
    UPDATE users
    SET password_changed_at = COALESCE(password_changed_at, created_at, datetime('now'))
  `,
  ).run()
}

const ensureRolesTable = () => {
  db.exec(
    `
    CREATE TABLE IF NOT EXISTS roles (
      value TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      description TEXT DEFAULT ''
    );
  `.trim(),
  )

  ensureColumn("roles", "description", "TEXT DEFAULT ''")

  const insertRole = db.prepare(
    "INSERT INTO roles (value, label, description) VALUES (?, ?, ?) ON CONFLICT(value) DO UPDATE SET label=excluded.label, description=excluded.description",
  )

  for (const role of roleSeeds) {
    insertRole.run(role.value, role.label, role.description)
  }
}

const ensureAuditLogTable = () => {
  db.exec(
    `
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `.trim(),
  )
  
  // Add business_id column for multi-business support
  ensureColumn("audit_logs", "business_id", "TEXT")
  // Add archived_at column for data retention
  ensureColumn("audit_logs", "archived_at", "TEXT")
}

const ensureAuditLogIndexes = () => {
  db.exec(
    `
    CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON audit_logs (created_at DESC);
    CREATE INDEX IF NOT EXISTS audit_logs_user_id_idx ON audit_logs (user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS audit_logs_action_idx ON audit_logs (action, created_at DESC);
    CREATE INDEX IF NOT EXISTS audit_logs_business_id_idx ON audit_logs (business_id, created_at DESC);
  `.trim(),
  )
}

// DEPRECATED: This function was syncing roles from users table to user_businesses,
// but roles are now stored per-business in user_businesses table.
// This was causing a bug where inviting a user with a specific role (e.g., admin)
// would get overwritten by their global users.role value on next app startup.
const syncUserBusinessRoles = () => {
  // No longer needed - roles are managed per-business in user_businesses table
  // The old code was:
  // db.exec(`
  //   UPDATE user_businesses
  //   SET role = (SELECT role FROM users WHERE users.id = user_businesses.user_id)
  //   WHERE role != (SELECT role FROM users WHERE users.id = user_businesses.user_id)
  //     AND EXISTS (SELECT 1 FROM users WHERE users.id = user_businesses.user_id);
  // `)
}

const currencySeeds = [
  { code: "CZK", name: "Czech Koruna", symbol: "Kč", decimal_places: 2 },
  { code: "EUR", name: "Euro", symbol: "€", decimal_places: 2 },
  { code: "USD", name: "US Dollar", symbol: "$", decimal_places: 2 },
  { code: "PLN", name: "Polish Zloty", symbol: "zł", decimal_places: 2 },
  { code: "GBP", name: "British Pound", symbol: "£", decimal_places: 2 },
]

const ensureCurrenciesTable = () => {
  // Add business_id column if it doesn't exist
  ensureColumn("currencies", "business_id", "TEXT")
  
  // Create index for business_id for better performance
  try {
    db.prepare("CREATE INDEX IF NOT EXISTS idx_currencies_business_id ON currencies(business_id)").run()
  } catch (error) {
    // Index might already exist, ignore error
  }

  // Note: Currencies are now created only during setup process with proper business_id
  // to ensure complete business isolation. No global currencies are created automatically.
}

const taxRateSeeds = [
  { id: "cz-standard", name: "Standard rate", rate: 21, country: "CZ", is_default: 1 },
  { id: "cz-reduced-1", name: "First reduced rate", rate: 15, country: "CZ", is_default: 0 },
  { id: "cz-reduced-2", name: "Second reduced rate", rate: 10, country: "CZ", is_default: 0 },
  { id: "cz-zero", name: "Zero rate", rate: 0, country: "CZ", is_default: 0 },
]

const jobTitleSeeds = [
  { id: "app-owner", name: "App Owner", description: "Primary owner and administrator of the application" },
  { id: "finance-manager", name: "Finance Manager", description: "Manages financial operations and reporting" },
  { id: "accountant", name: "Accountant", description: "Handles accounting tasks and invoice processing" },
  { id: "invoice-clerk", name: "Invoice Clerk", description: "Creates and manages invoices" },
  { id: "admin-assistant", name: "Administrative Assistant", description: "Provides administrative support" },
]

const ensureTaxRatesTable = () => {
  // Add business_id column if it doesn't exist
  ensureColumn("tax_rates", "business_id", "TEXT")
  
  // Create index for business_id for better performance
  try {
    db.prepare("CREATE INDEX IF NOT EXISTS idx_tax_rates_business_id ON tax_rates(business_id)").run()
  } catch (error) {
    // Index might already exist, ignore error
  }

  db.exec(
    `
    CREATE TABLE IF NOT EXISTS tax_rates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      rate REAL NOT NULL,
      country TEXT NOT NULL DEFAULT 'CZ',
      is_default INTEGER DEFAULT 0,
      business_id TEXT
    );
  `.trim(),
  )

  // Note: Tax rates are now created only during setup process with proper business_id
  // to ensure complete business isolation. No global tax rates are created automatically.
}

const ensureJobTitlesTable = () => {
  // Add business_id column if it doesn't exist
  ensureColumn("job_titles", "business_id", "TEXT")
  
  // Create index for business_id for better performance
  try {
    db.prepare("CREATE INDEX IF NOT EXISTS idx_job_titles_business_id ON job_titles(business_id)").run()
  } catch (error) {
    // Index might already exist, ignore error
  }

  // Note: Job titles are now created only during setup process with proper business_id
  // to ensure complete business isolation. No global job titles are created automatically.
}

const ensurePaymentMethodsTable = () => {
  // Add business_id column if it doesn't exist
  ensureColumn("payment_methods", "business_id", "TEXT")
  
  // Create index for business_id for better performance
  try {
    db.prepare("CREATE INDEX IF NOT EXISTS idx_payment_methods_business_id ON payment_methods(business_id)").run()
  } catch (error) {
    // Index might already exist, ignore error
  }

  db.exec(
    `
    CREATE TABLE IF NOT EXISTS payment_methods (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      business_id TEXT
    );
    `.trim(),
  )
}

const ensureInvoiceStatusTable = () => {
  // Add business_id column if it doesn't exist
  ensureColumn("invoice_status", "business_id", "TEXT")
  
  // Create index for business_id for better performance
  try {
    db.prepare("CREATE INDEX IF NOT EXISTS idx_invoice_status_business_id ON invoice_status(business_id)").run()
  } catch (error) {
    // Index might already exist, ignore error
  }

  db.exec(
    `
    CREATE TABLE IF NOT EXISTS invoice_status (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      color TEXT DEFAULT '#6B7280',
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      business_id TEXT
    );
    `.trim(),
  )
}

const ensureInvoicesTable = () => {
  db.exec(
    `
    CREATE TABLE IF NOT EXISTS invoices (
      id TEXT PRIMARY KEY,
      invoice_number TEXT NOT NULL,
      client_name TEXT,
      client_email TEXT,
      total_amount REAL DEFAULT 0,
      currency_code TEXT DEFAULT 'USD',
      status_id TEXT REFERENCES invoice_status(id),
      due_date TEXT,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      business_id TEXT,
      created_by TEXT REFERENCES users(id)
    );
    `.trim(),
  )
}

const ensureInvoiceItemsTable = () => {
  db.exec(
    `
    CREATE TABLE IF NOT EXISTS invoice_items (
      id TEXT PRIMARY KEY,
      invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      description TEXT NOT NULL,
      quantity REAL DEFAULT 1,
      unit_price REAL DEFAULT 0,
      total REAL DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    `.trim(),
  )
  ensureColumn("invoice_items", "product_id", "TEXT")
  // Snapshot columns for financial immutability
  ensureColumn("invoice_items", "item_name", "TEXT")
  ensureColumn("invoice_items", "sku_snapshot", "TEXT")
  ensureColumn("invoice_items", "unit_label", "TEXT")
  ensureColumn("invoice_items", "currency_code", "TEXT")
  ensureColumn("invoice_items", "tax_rate_snapshot", "REAL DEFAULT 0")
  ensureColumn("invoice_items", "tax_amount", "REAL DEFAULT 0")
  ensureColumn("invoice_items", "discount_amount", "REAL DEFAULT 0")
  ensureColumn("invoice_items", "line_total", "REAL DEFAULT 0")
}

// ─── Storage Locations ──────────────────────────────────────────────
const ensureStorageLocationsTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS storage_locations (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      name TEXT NOT NULL,
      code TEXT,
      parent_id TEXT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES storage_locations(id) ON DELETE SET NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_storage_loc_biz_name ON storage_locations(business_id, name);
    CREATE INDEX IF NOT EXISTS idx_storage_loc_business ON storage_locations(business_id, is_active);
  `)
}

// ─── Inventory Balances (fast current stock by location) ────────────
const ensureInventoryBalancesTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS inventory_balances (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      location_id TEXT NOT NULL,
      quantity REAL NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (location_id) REFERENCES storage_locations(id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_inv_bal_product_location ON inventory_balances(product_id, location_id);
    CREATE INDEX IF NOT EXISTS idx_inv_bal_business ON inventory_balances(business_id);
    CREATE INDEX IF NOT EXISTS idx_inv_bal_location ON inventory_balances(location_id);
  `)
}

const ensureInventoryMovementsTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS inventory_movements (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      invoice_id TEXT NOT NULL,
      invoice_item_id TEXT,
      movement_type TEXT NOT NULL CHECK(movement_type IN ('decrease', 'increase')),
      quantity REAL NOT NULL CHECK(quantity > 0),
      reason TEXT NOT NULL,
      notes TEXT,
      created_by TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
      FOREIGN KEY (invoice_item_id) REFERENCES invoice_items(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_inv_movements_unique
      ON inventory_movements(invoice_id, invoice_item_id, movement_type, reason);
    CREATE INDEX IF NOT EXISTS idx_inv_movements_product
      ON inventory_movements(product_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_inv_movements_invoice
      ON inventory_movements(invoice_id);
    CREATE INDEX IF NOT EXISTS idx_inv_movements_business
      ON inventory_movements(business_id, created_at);
  `)
}

// ─── Inventory Movements migration: nullable invoice_id + location/source columns ───
const migrateInventoryMovementsForLocations = () => {
  const columns = db.prepare("PRAGMA table_info(inventory_movements)").all() as { name: string; notnull: number }[]
  const invoiceIdCol = columns.find(c => c.name === 'invoice_id')
  const hasSourceType = columns.some(c => c.name === 'source_type')

  if (invoiceIdCol && invoiceIdCol.notnull === 1) {
    // Full migration: recreate table with invoice_id nullable + new columns
    db.pragma("foreign_keys = OFF")
    try {
      db.exec(`
        CREATE TABLE inventory_movements_new (
          id TEXT PRIMARY KEY,
          business_id TEXT NOT NULL,
          product_id TEXT NOT NULL,
          invoice_id TEXT,
          invoice_item_id TEXT,
          movement_type TEXT NOT NULL CHECK(movement_type IN ('decrease', 'increase')),
          quantity REAL NOT NULL CHECK(quantity > 0),
          reason TEXT NOT NULL,
          notes TEXT,
          created_by TEXT,
          location_id_from TEXT,
          location_id_to TEXT,
          source_type TEXT,
          source_id TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
          FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
          FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
          FOREIGN KEY (invoice_item_id) REFERENCES invoice_items(id) ON DELETE SET NULL,
          FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
          FOREIGN KEY (location_id_from) REFERENCES storage_locations(id) ON DELETE SET NULL,
          FOREIGN KEY (location_id_to) REFERENCES storage_locations(id) ON DELETE SET NULL
        );

        INSERT INTO inventory_movements_new
          (id, business_id, product_id, invoice_id, invoice_item_id, movement_type, quantity, reason, notes, created_by, source_type, source_id, created_at)
        SELECT id, business_id, product_id, invoice_id, invoice_item_id, movement_type, quantity, reason, notes, created_by, 'invoice', invoice_id, created_at
        FROM inventory_movements;

        DROP TABLE inventory_movements;
        ALTER TABLE inventory_movements_new RENAME TO inventory_movements;
      `)
    } finally {
      db.pragma("foreign_keys = ON")
    }
  } else if (!hasSourceType) {
    // Partial migration: just add new columns
    ensureColumn("inventory_movements", "location_id_from", "TEXT")
    ensureColumn("inventory_movements", "location_id_to", "TEXT")
    ensureColumn("inventory_movements", "source_type", "TEXT")
    ensureColumn("inventory_movements", "source_id", "TEXT")
    // Backfill existing invoice-linked rows
    db.prepare("UPDATE inventory_movements SET source_type = 'invoice', source_id = invoice_id WHERE source_type IS NULL AND invoice_id IS NOT NULL").run()
  }

  // Add archived_at column for data retention
  ensureColumn("inventory_movements", "archived_at", "TEXT")

  // Ensure indexes (idempotent)
  try {
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_inv_movements_product ON inventory_movements(product_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_inv_movements_invoice ON inventory_movements(invoice_id);
      CREATE INDEX IF NOT EXISTS idx_inv_movements_business ON inventory_movements(business_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_inv_movements_loc_from ON inventory_movements(location_id_from);
      CREATE INDEX IF NOT EXISTS idx_inv_movements_loc_to ON inventory_movements(location_id_to);
      CREATE INDEX IF NOT EXISTS idx_inv_movements_source ON inventory_movements(source_type, source_id);
    `)
  } catch { /* indexes may already exist */ }
}

// ─── Inventory Receipts (bulk receive shipments) ────────────────────
const ensureInventoryReceiptsTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS inventory_receipts (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      location_id TEXT NOT NULL,
      receipt_number TEXT,
      supplier_name TEXT,
      reference_number TEXT,
      notes TEXT,
      received_at TEXT DEFAULT CURRENT_TIMESTAMP,
      status TEXT NOT NULL DEFAULT 'completed',
      total_items INTEGER NOT NULL DEFAULT 0,
      total_quantity REAL NOT NULL DEFAULT 0,
      created_by TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (location_id) REFERENCES storage_locations(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_inv_receipts_business ON inventory_receipts(business_id, received_at DESC);
    CREATE INDEX IF NOT EXISTS idx_inv_receipts_location ON inventory_receipts(location_id);
  `)
}

const ensureInventoryReceiptItemsTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS inventory_receipt_items (
      id TEXT PRIMARY KEY,
      receipt_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      quantity REAL NOT NULL,
      unit_label_snapshot TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (receipt_id) REFERENCES inventory_receipts(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_inv_receipt_items_receipt ON inventory_receipt_items(receipt_id);
    CREATE INDEX IF NOT EXISTS idx_inv_receipt_items_product ON inventory_receipt_items(product_id);
  `)
}

const ensureInvoiceSettingsTable = () => {
  db.exec(
    `
    CREATE TABLE IF NOT EXISTS invoice_settings (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL UNIQUE,
      number_prefix TEXT DEFAULT 'INV',
      number_format TEXT DEFAULT 'prefix-number',
      number_padding INTEGER DEFAULT 4,
      include_year INTEGER DEFAULT 0,
      year_format TEXT DEFAULT 'full',
      separator TEXT DEFAULT '-',
      next_number INTEGER DEFAULT 1,
      thanks_message TEXT,
      footer_text TEXT,
      default_payment_method_id TEXT,
      default_due_days INTEGER DEFAULT 7,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    `.trim(),
  )
}

const ensureCountriesTable = () => {
  db.exec(
    `
    CREATE TABLE IF NOT EXISTS countries (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      is_default INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      business_id TEXT
    );
    `.trim(),
  )
  
  // Add business_id column if it doesn't exist
  ensureColumn("countries", "business_id", "TEXT")
  // Add is_default column if it doesn't exist
  ensureColumn("countries", "is_default", "INTEGER DEFAULT 0")
}

const ensureUserJobTitleColumn = () => {
  ensureColumn("users", "job_title_id", "TEXT REFERENCES job_titles(id)")
}

if (!globalForDb.sqliteDb) {
  db.pragma("journal_mode = WAL")
  db.pragma("busy_timeout = 5000")
  db.exec(
    `
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      session_token TEXT NOT NULL UNIQUE,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS businesses (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS user_businesses (
      user_id TEXT NOT NULL,
      business_id TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      PRIMARY KEY (user_id, business_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );
  `.trim(),
  )

  const businessRow = db
    .prepare("SELECT COUNT(*) as count FROM businesses")
    .get() as { count: number }

  if (businessRow.count === 0) {
    db.prepare("INSERT INTO businesses (id, name) VALUES (?, ?)").run(
      randomUUID(),
      "Minvoice HQ",
    )
  }

  globalForDb.sqliteDb = db
}

ensureUserProfileColumns()
ensureRolesTable()
ensureAuditLogTable()
ensureAuditLogIndexes()
syncUserBusinessRoles()
ensureColumn("user_businesses", "display_order", "INTEGER DEFAULT 0")
ensureColumn("user_businesses", "is_active", "INTEGER DEFAULT 0")
ensureCurrenciesTable()
ensureTaxRatesTable()
ensureJobTitlesTable()
ensurePaymentMethodsTable()
ensureInvoiceStatusTable()
ensureInvoicesTable()
ensureColumn("invoices", "status_id", "TEXT REFERENCES invoice_status(id)")
ensureInvoiceItemsTable()
ensureInventoryMovementsTable()
ensureStorageLocationsTable()
ensureInventoryBalancesTable()
migrateInventoryMovementsForLocations()
ensureInventoryReceiptsTable()
ensureInventoryReceiptItemsTable()
ensureColumn("inventory_receipts", "archived_at", "TEXT")
ensureInvoiceSettingsTable()
ensureColumn("invoices", "payment_method_id", "TEXT")
ensureColumn("invoices", "notes", "TEXT")
ensureColumn("invoices", "tax_rate_id", "TEXT")
ensureColumn("invoices", "tax_rate", "REAL DEFAULT 0")
ensureColumn("invoices", "discount", "REAL DEFAULT 0")
ensureColumn("invoices", "client_address", "TEXT")
ensureColumn("invoices", "client_id", "TEXT")

// Index for client_id lookups and filtering
try {
  db.prepare("CREATE INDEX IF NOT EXISTS idx_invoices_client_id ON invoices(client_id)").run()
} catch { /* index may already exist */ }

// Backfill invoices.client_id from clients by matching email + business_id
try {
  const backfilled = db.prepare(`
    UPDATE invoices
    SET client_id = (
      SELECT c.id FROM clients c
      WHERE c.business_id = invoices.business_id
        AND c.email IS NOT NULL
        AND invoices.client_email IS NOT NULL
        AND LOWER(TRIM(c.email)) = LOWER(TRIM(invoices.client_email))
      LIMIT 1
    )
    WHERE client_id IS NULL
      AND client_email IS NOT NULL
      AND client_email != ''
  `).run()
  if (backfilled.changes > 0) {
    console.log(`[migration] Backfilled client_id on ${backfilled.changes} invoices`)
  }
} catch (err) {
  console.error("[migration] client_id backfill error:", err)
}

ensureColumn("invoice_settings", "invoice_language", "TEXT DEFAULT 'en'")
ensureColumn("invoice_settings", "show_business_logo", "INTEGER DEFAULT 1")
ensureColumn("invoice_settings", "billed_by_source", "TEXT DEFAULT 'business'")
ensureColumn("invoice_settings", "show_qr_code", "INTEGER DEFAULT 1")
ensureColumn("invoice_settings", "signature_path", "TEXT")
ensureCountriesTable()
ensureUserJobTitleColumn()
db.prepare("UPDATE users SET role = 'employee' WHERE role = 'user'").run()

// Migration: Deactivate "Overdue" and "Viewed" statuses — they are smart filters / events, not workflow statuses
db.prepare("UPDATE invoice_status SET is_active = 0 WHERE LOWER(name) IN ('overdue', 'viewed')").run()

// Migration: Fix currencies table to support per-business data
// The old schema had code as PRIMARY KEY, which prevented same currency for different businesses
const migrateCurrenciesTable = () => {
  try {
    // Check if migration is needed by looking at the table structure
    const tableInfo = db.prepare("PRAGMA table_info(currencies)").all() as { name: string; pk: number }[]
    const codeColumn = tableInfo.find(col => col.name === "code")
    
    // If code is still the primary key (pk=1), we need to migrate
    if (codeColumn && codeColumn.pk === 1) {
      console.log("Migrating currencies table to support per-business data...")
      
      // Backup existing data
      const existingData = db.prepare("SELECT * FROM currencies").all()
      
      // Drop and recreate table with new schema
      db.exec(`
        DROP TABLE IF EXISTS currencies_backup;
        ALTER TABLE currencies RENAME TO currencies_backup;
        
        CREATE TABLE currencies (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          code TEXT NOT NULL,
          name TEXT NOT NULL,
          symbol TEXT NOT NULL,
          decimal_places INTEGER DEFAULT 2,
          is_default INTEGER DEFAULT 0,
          is_active INTEGER DEFAULT 1,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          business_id TEXT,
          UNIQUE(code, business_id)
        );
        
        CREATE INDEX IF NOT EXISTS idx_currencies_business_id ON currencies(business_id);
        CREATE INDEX IF NOT EXISTS idx_currencies_code ON currencies(code);
      `)
      
      // Restore data with new id column
      for (const row of existingData as any[]) {
        db.prepare(`
          INSERT INTO currencies (id, code, name, symbol, decimal_places, is_default, is_active, updated_at, business_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          randomUUID(),
          row.code,
          row.name,
          row.symbol,
          row.decimal_places,
          row.is_default,
          row.is_active,
          row.updated_at,
          row.business_id
        )
      }
      
      // Drop backup table
      db.exec("DROP TABLE IF EXISTS currencies_backup")
      console.log("Currencies table migration completed.")
    }
  } catch (error) {
    console.error("Error migrating currencies table:", error)
  }
}

// Migration: Fix countries table to support per-business data
const migrateCountriesTable = () => {
  try {
    // Check if migration is needed by looking at the table structure
    const tableInfo = db.prepare("PRAGMA table_info(countries)").all() as { name: string; pk: number }[]
    const codeColumn = tableInfo.find(col => col.name === "code")
    
    // If code is still the primary key (pk=1), we need to migrate
    if (codeColumn && codeColumn.pk === 1) {
      console.log("Migrating countries table to support per-business data...")
      
      // Backup existing data
      const existingData = db.prepare("SELECT * FROM countries").all()
      
      // Drop and recreate table with new schema
      db.exec(`
        DROP TABLE IF EXISTS countries_backup;
        ALTER TABLE countries RENAME TO countries_backup;
        
        CREATE TABLE countries (
          id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
          code TEXT NOT NULL,
          name TEXT NOT NULL,
          is_default INTEGER DEFAULT 0,
          is_active INTEGER DEFAULT 1,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          business_id TEXT,
          UNIQUE(code, business_id)
        );
        
        CREATE INDEX IF NOT EXISTS idx_countries_business_id ON countries(business_id);
        CREATE INDEX IF NOT EXISTS idx_countries_code ON countries(code);
      `)
      
      // Restore data with new id column
      for (const row of existingData as any[]) {
        db.prepare(`
          INSERT INTO countries (id, code, name, is_default, is_active, updated_at, business_id)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
          randomUUID(),
          row.code,
          row.name,
          row.is_default || 0,
          row.is_active,
          row.updated_at,
          row.business_id
        )
      }
      
      // Drop backup table
      db.exec("DROP TABLE IF EXISTS countries_backup")
      console.log("Countries table migration completed.")
    }
  } catch (error) {
    console.error("Error migrating countries table:", error)
  }
}

// Migration: Fix payment_methods table to support per-business data
const migratePaymentMethodsTable = () => {
  try {
    const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='payment_methods'").get() as { sql: string } | undefined
    if (schema?.sql?.includes('name TEXT NOT NULL UNIQUE')) {
      console.log("Migrating payment_methods table to support per-business data...")
      
      const existingData = db.prepare("SELECT * FROM payment_methods").all()
      
      db.exec(`
        DROP TABLE IF EXISTS payment_methods_backup;
        ALTER TABLE payment_methods RENAME TO payment_methods_backup;
        
        CREATE TABLE payment_methods (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          is_active INTEGER DEFAULT 1,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          business_id TEXT,
          UNIQUE(name, business_id)
        );
        
        CREATE INDEX IF NOT EXISTS idx_payment_methods_business_id ON payment_methods(business_id);
      `)
      
      for (const row of existingData as any[]) {
        db.prepare(`
          INSERT INTO payment_methods (id, name, description, is_active, created_at, updated_at, business_id)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(row.id, row.name, row.description, row.is_active ? 1 : 0, row.created_at, row.updated_at, row.business_id)
      }
      
      db.exec("DROP TABLE IF EXISTS payment_methods_backup")
      console.log("Payment methods table migration completed.")
    }
  } catch (error) {
    console.error("Error migrating payment_methods table:", error)
  }
}

// Migration: Fix invoice_status table to support per-business data
const migrateInvoiceStatusTable = () => {
  try {
    const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='invoice_status'").get() as { sql: string } | undefined
    if (schema?.sql?.includes('name TEXT NOT NULL UNIQUE')) {
      console.log("Migrating invoice_status table to support per-business data...")
      
      const existingData = db.prepare("SELECT * FROM invoice_status").all()
      
      db.exec(`
        DROP TABLE IF EXISTS invoice_status_backup;
        ALTER TABLE invoice_status RENAME TO invoice_status_backup;
        
        CREATE TABLE invoice_status (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          color TEXT DEFAULT '#6B7280',
          is_active INTEGER DEFAULT 1,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
          business_id TEXT,
          UNIQUE(name, business_id)
        );
        
        CREATE INDEX IF NOT EXISTS idx_invoice_status_business_id ON invoice_status(business_id);
      `)
      
      for (const row of existingData as any[]) {
        db.prepare(`
          INSERT INTO invoice_status (id, name, description, color, is_active, created_at, updated_at, business_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(row.id, row.name, row.description, row.color, row.is_active ? 1 : 0, row.created_at, row.updated_at, row.business_id)
      }
      
      db.exec("DROP TABLE IF EXISTS invoice_status_backup")
      console.log("Invoice status table migration completed.")
    }
  } catch (error) {
    console.error("Error migrating invoice_status table:", error)
  }
}

// Migration: Backfill invoices.status_id from invoices.status TEXT
const migrateInvoiceStatusIds = () => {
  try {
    db.prepare(`
      UPDATE invoices
      SET status_id = (
        SELECT s.id FROM invoice_status s
        WHERE LOWER(s.name) = LOWER(invoices.status)
          AND s.business_id = invoices.business_id
        LIMIT 1
      )
      WHERE invoices.status_id IS NULL
        AND invoices.status IS NOT NULL
        AND invoices.status != ''
    `).run()
  } catch (error) {
    console.error("Error migrating invoice status IDs:", error)
  }
}

// Migration: Fix job_titles table to support per-business data
const migrateJobTitlesTable = () => {
  try {
    const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='job_titles'").get() as { sql: string } | undefined
    if (schema?.sql?.includes('name TEXT NOT NULL UNIQUE')) {
      console.log("Migrating job_titles table to support per-business data...")
      
      // Disable foreign keys for migration
      db.pragma('foreign_keys = OFF')
      
      const existingData = db.prepare("SELECT * FROM job_titles").all()
      
      db.exec(`
        DROP TABLE IF EXISTS job_titles_backup;
        ALTER TABLE job_titles RENAME TO job_titles_backup;
        
        CREATE TABLE job_titles (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          archived_at TEXT,
          business_id TEXT,
          UNIQUE(name, business_id)
        );
        
        CREATE INDEX IF NOT EXISTS idx_job_titles_business_id ON job_titles(business_id);
      `)
      
      for (const row of existingData as any[]) {
        db.prepare(`
          INSERT INTO job_titles (id, name, description, created_at, archived_at, business_id)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(row.id, row.name, row.description, row.created_at, row.archived_at, row.business_id)
      }
      
      db.exec("DROP TABLE IF EXISTS job_titles_backup")
      
      // Re-enable foreign keys
      db.pragma('foreign_keys = ON')
      
      console.log("Job titles table migration completed.")
    }
  } catch (error) {
    console.error("Error migrating job_titles table:", error)
    // Make sure to re-enable foreign keys even on error
    db.pragma('foreign_keys = ON')
  }
}

// Ensure clients table exists
const ensureClientsTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS clients (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      company_name TEXT,
      email TEXT,
      phone TEXT,
      address_line TEXT,
      city TEXT,
      state TEXT,
      postal_code TEXT,
      country TEXT,
      identification_number TEXT,
      vat_number TEXT,
      notes TEXT,
      is_favorite INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      archived_at TEXT,
      business_id TEXT NOT NULL,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );
    
    CREATE INDEX IF NOT EXISTS idx_clients_business_id ON clients(business_id);
    CREATE INDEX IF NOT EXISTS idx_clients_name ON clients(name);
    CREATE INDEX IF NOT EXISTS idx_clients_email ON clients(email);
  `)
}

ensureClientsTable()

// Add image columns to clients table if they don't exist
ensureColumn("clients", "image_path", "TEXT")
ensureColumn("clients", "thumbnail_path", "TEXT")

// Ensure tiers table exists
const ensureTiersTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS tiers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      discount_percentage REAL,
      description TEXT,
      is_default INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      business_id TEXT NOT NULL,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );
    
    CREATE INDEX IF NOT EXISTS idx_tiers_business_id ON tiers(business_id);
    CREATE INDEX IF NOT EXISTS idx_tiers_name ON tiers(name);
    CREATE INDEX IF NOT EXISTS idx_tiers_sort_order ON tiers(sort_order);
  `)
  
  // Add is_active column if it doesn't exist
  ensureColumn("tiers", "is_active", "INTEGER DEFAULT 1")
}

ensureTiersTable()

// Ensure client tags tables exist
const ensureClientTagsTables = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS client_tags (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      archived_at TEXT,
      business_id TEXT NOT NULL,
      UNIQUE(name, business_id),
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS client_tag_links (
      client_id TEXT NOT NULL,
      tag_id TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (client_id, tag_id),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES client_tags(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_client_tags_business_id ON client_tags(business_id);
    CREATE INDEX IF NOT EXISTS idx_client_tags_name ON client_tags(name);
    CREATE INDEX IF NOT EXISTS idx_client_tag_links_client_id ON client_tag_links(client_id);
    CREATE INDEX IF NOT EXISTS idx_client_tag_links_tag_id ON client_tag_links(tag_id);
  `)
}

ensureClientTagsTables()

// Migration: Add color column to client_tags table
const migrateClientTagsColor = () => {
  const tableInfo = db.prepare("PRAGMA table_info(client_tags)").all() as { name: string }[]
  const hasColor = tableInfo.some((col) => col.name === "color")
  if (!hasColor) {
    db.exec("ALTER TABLE client_tags ADD COLUMN color TEXT DEFAULT '#6b7280'")
  }
}

migrateClientTagsColor()

// Migration: Add is_favorite column to clients table
const migrateClientsTable = () => {
  const tableInfo = db.prepare("PRAGMA table_info(clients)").all() as { name: string }[]
  const hasIsFavorite = tableInfo.some((col) => col.name === "is_favorite")
  if (!hasIsFavorite) {
    db.exec("ALTER TABLE clients ADD COLUMN is_favorite INTEGER DEFAULT 0")
  }
}

// Migration: Add status column to clients table
const migrateClientsStatusTable = () => {
  const tableInfo = db.prepare("PRAGMA table_info(clients)").all() as { name: string }[]
  const hasStatus = tableInfo.some((col) => col.name === "status")
  if (!hasStatus) {
    db.exec("ALTER TABLE clients ADD COLUMN status TEXT DEFAULT 'active'")
    // Update existing clients based on archived_at field
    db.exec(`
      UPDATE clients 
      SET status = CASE 
        WHEN archived_at IS NOT NULL THEN 'archived'
        ELSE 'active'
      END
    `)
  }
}

// Migration: Add inactive_at and blocked_at columns to clients table
const migrateClientsStatusTimestamps = () => {
  const tableInfo = db.prepare("PRAGMA table_info(clients)").all() as { name: string }[]
  const hasInactiveAt = tableInfo.some((col) => col.name === "inactive_at")
  const hasBlockedAt = tableInfo.some((col) => col.name === "blocked_at")
  
  if (!hasInactiveAt) {
    db.exec("ALTER TABLE clients ADD COLUMN inactive_at TEXT DEFAULT NULL")
  }
  
  if (!hasBlockedAt) {
    db.exec("ALTER TABLE clients ADD COLUMN blocked_at TEXT DEFAULT NULL")
  }
}

// Migration: Add tier_id column to clients table
const migrateClientsTierColumn = () => {
  const tableInfo = db.prepare("PRAGMA table_info(clients)").all() as { name: string }[]
  const hasTierId = tableInfo.some((col) => col.name === "tier_id")
  if (!hasTierId) {
    db.exec("ALTER TABLE clients ADD COLUMN tier_id TEXT")
    db.exec("CREATE INDEX IF NOT EXISTS idx_clients_tier_id ON clients(tier_id)")
  }
}

migrateClientsTable()
migrateClientsStatusTable()
migrateClientsStatusTimestamps()
migrateClientsTierColumn()

// Run migrations
migrateCurrenciesTable()
migrateCountriesTable()
migratePaymentMethodsTable()
migrateInvoiceStatusTable()
migrateInvoiceStatusIds()
migrateJobTitlesTable()

// Migration: Backfill invoice_items snapshot columns from existing data
const migrateInvoiceItemSnapshots = () => {
  try {
    // Backfill item_name: use description, fallback to 'Item'
    db.prepare(`
      UPDATE invoice_items
      SET item_name = COALESCE(NULLIF(item_name, ''), NULLIF(description, ''), 'Item')
      WHERE item_name IS NULL OR item_name = ''
    `).run()
    // Backfill line_total from total where line_total is 0 or NULL
    db.prepare(`
      UPDATE invoice_items SET line_total = total
      WHERE (line_total IS NULL OR line_total = 0) AND total != 0
    `).run()
    // Backfill currency_code from parent invoice, fallback to 'USD'
    db.prepare(`
      UPDATE invoice_items SET currency_code = COALESCE(
        (SELECT i.currency_code FROM invoices i WHERE i.id = invoice_items.invoice_id),
        'USD'
      )
      WHERE currency_code IS NULL
    `).run()
    // Backfill tax_rate_snapshot from parent invoice
    db.prepare(`
      UPDATE invoice_items SET tax_rate_snapshot = COALESCE(
        (SELECT COALESCE(i.tax_rate, 0) FROM invoices i WHERE i.id = invoice_items.invoice_id),
        0
      )
      WHERE tax_rate_snapshot IS NULL
    `).run()
    // Backfill unit_label: 'pcs' for product items, '-' for manual items
    db.prepare(`
      UPDATE invoice_items SET unit_label = 'pcs'
      WHERE unit_label IS NULL AND product_id IS NOT NULL
    `).run()
    db.prepare(`
      UPDATE invoice_items SET unit_label = '-'
      WHERE unit_label IS NULL AND product_id IS NULL
    `).run()
  } catch (error) {
    console.error("Error migrating invoice item snapshots:", error)
  }
}
migrateInvoiceItemSnapshots()

// Indexes for invoice_items performance
try {
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_id ON invoice_items(invoice_id);
    CREATE INDEX IF NOT EXISTS idx_invoice_items_product_id ON invoice_items(product_id) WHERE product_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_sort ON invoice_items(invoice_id, sort_order);
  `)
} catch { /* indexes may already exist */ }

// ─── Product Bundles ─────────────────────────────────────────────────
ensureColumn("products", "is_bundle", "INTEGER NOT NULL DEFAULT 0")

// ─── Bundles (standalone entity, NOT a product type) ─────────────────
const ensureBundlesTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS bundles (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      name TEXT NOT NULL,
      code TEXT,
      description TEXT,
      pricing_mode TEXT NOT NULL DEFAULT 'fixed_total' CHECK(pricing_mode IN ('fixed_total', 'components_plus_labor')),
      fixed_total_price REAL,
      labor_price REAL DEFAULT 0,
      tax_rate_id TEXT,
      currency_code TEXT NOT NULL DEFAULT 'CZK',
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'archived')),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (tax_rate_id) REFERENCES tax_rates(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_bundles_business ON bundles(business_id);
    CREATE INDEX IF NOT EXISTS idx_bundles_status ON bundles(business_id, status);
  `)
}
ensureBundlesTable()

const ensureBundleComponentsTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS bundle_components (
      id TEXT PRIMARY KEY,
      bundle_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      quantity REAL NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      allow_missing INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (bundle_id) REFERENCES bundles(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      UNIQUE(bundle_id, product_id)
    );
    CREATE INDEX IF NOT EXISTS idx_bundle_components_bundle ON bundle_components(bundle_id);
    CREATE INDEX IF NOT EXISTS idx_bundle_components_product ON bundle_components(product_id);
  `)
}
ensureBundleComponentsTable()

// Add bundle_id to invoice_items for linking bundle lines
ensureColumn("invoice_items", "bundle_id", "TEXT")

// ─── Bundle types ────────────────────────────────────────────────────
export type Bundle = {
  id: string
  business_id: string
  name: string
  code: string | null
  description: string | null
  pricing_mode: 'fixed_total' | 'components_plus_labor'
  fixed_total_price: number | null
  labor_price: number
  tax_rate_id: string | null
  currency_code: string
  status: 'active' | 'archived'
  created_at: string
  updated_at: string
}

export type BundleWithComponents = Bundle & {
  components: BundleComponentWithProduct[]
  tax_rate?: number | null
  tax_rate_name?: string | null
  components_cost_total?: number
  components_sell_total?: number
  components_tax_total?: number
  labor_tax?: number
  computed_price?: number
  effective_tax_rate?: number
}

export type BundleComponentWithProduct = {
  id: string
  bundle_id: string
  product_id: string
  quantity: number
  sort_order: number
  allow_missing: number
  // Joined product fields
  product_name: string
  product_sku: string | null
  product_type: string
  product_price: number
  product_cost_price: number | null
  product_currency: string
  product_track_inventory: number
  product_stock_on_hand: number
  product_is_active: number
  product_thumbnail_path: string | null
  product_tax_rate: number | null
}

// ─── Bundle CRUD ─────────────────────────────────────────────────────
export function getBundles(businessId: string, options: { includeArchived?: boolean; search?: string } = {}): BundleWithComponents[] {
  let query = `
    SELECT b.*,
      tr.rate as tax_rate,
      tr.name as tax_rate_name
    FROM bundles b
    LEFT JOIN tax_rates tr ON tr.id = b.tax_rate_id
    WHERE b.business_id = ?
  `
  const params: any[] = [businessId]

  if (!options.includeArchived) {
    query += " AND b.status = 'active'"
  }
  if (options.search) {
    query += " AND (b.name LIKE ? OR b.code LIKE ? OR b.description LIKE ?)"
    const s = `%${options.search}%`
    params.push(s, s, s)
  }
  query += " ORDER BY b.name"

  const bundles = db.prepare(query).all(...params) as (Bundle & { tax_rate?: number | null; tax_rate_name?: string | null })[]

  return bundles.map(b => {
    const components = getBundleComponentsById(b.id)
    const componentsCostTotal = components.reduce((sum, c) => sum + (c.product_cost_price || 0) * c.quantity, 0)
    const componentsSellTotal = components.reduce((sum, c) => sum + c.product_price * c.quantity, 0)
    let computedPrice = b.fixed_total_price ?? 0
    let componentsTaxTotal = 0
    let laborTax = 0
    let effectiveTaxRate = b.tax_rate ?? 0

    if (b.pricing_mode === 'components_plus_labor') {
      computedPrice = componentsSellTotal + (b.labor_price || 0)
      // Each component taxed at its own rate; bundle tax rate applies only to labor
      componentsTaxTotal = Math.round(components.reduce((sum, c) => sum + c.product_price * c.quantity * ((c.product_tax_rate || 0) / 100), 0) * 100) / 100
      laborTax = Math.round((b.labor_price || 0) * ((b.tax_rate || 0) / 100) * 100) / 100
      const totalTax = componentsTaxTotal + laborTax
      effectiveTaxRate = computedPrice > 0 ? Math.round((totalTax / computedPrice) * 10000) / 100 : 0
    }

    return {
      ...b, components,
      components_cost_total: componentsCostTotal,
      components_sell_total: componentsSellTotal,
      components_tax_total: componentsTaxTotal,
      labor_tax: laborTax,
      computed_price: computedPrice,
      effective_tax_rate: effectiveTaxRate,
    }
  })
}

export function getBundleById(id: string): BundleWithComponents | undefined {
  const bundle = db.prepare(`
    SELECT b.*,
      tr.rate as tax_rate,
      tr.name as tax_rate_name
    FROM bundles b
    LEFT JOIN tax_rates tr ON tr.id = b.tax_rate_id
    WHERE b.id = ?
  `).get(id) as (Bundle & { tax_rate?: number | null; tax_rate_name?: string | null }) | undefined

  if (!bundle) return undefined

  const components = getBundleComponentsById(id)
  const componentsCostTotal = components.reduce((sum, c) => sum + (c.product_cost_price || 0) * c.quantity, 0)
  const componentsSellTotal = components.reduce((sum, c) => sum + c.product_price * c.quantity, 0)
  let computedPrice = bundle.fixed_total_price ?? 0
  let componentsTaxTotal = 0
  let laborTax = 0
  let effectiveTaxRate = bundle.tax_rate ?? 0

  if (bundle.pricing_mode === 'components_plus_labor') {
    computedPrice = componentsSellTotal + (bundle.labor_price || 0)
    // Each component taxed at its own rate; bundle tax rate applies only to labor
    componentsTaxTotal = Math.round(components.reduce((sum, c) => sum + c.product_price * c.quantity * ((c.product_tax_rate || 0) / 100), 0) * 100) / 100
    laborTax = Math.round((bundle.labor_price || 0) * ((bundle.tax_rate || 0) / 100) * 100) / 100
    const totalTax = componentsTaxTotal + laborTax
    effectiveTaxRate = computedPrice > 0 ? Math.round((totalTax / computedPrice) * 10000) / 100 : 0
  }

  return {
    ...bundle, components,
    components_cost_total: componentsCostTotal,
    components_sell_total: componentsSellTotal,
    components_tax_total: componentsTaxTotal,
    labor_tax: laborTax,
    computed_price: computedPrice,
    effective_tax_rate: effectiveTaxRate,
  }
}

export function getBundleComponentsById(bundleId: string): BundleComponentWithProduct[] {
  return db.prepare(`
    SELECT 
      bc.*,
      p.name as product_name,
      p.sku as product_sku,
      p.type as product_type,
      p.default_unit_price as product_price,
      p.cost_price as product_cost_price,
      p.currency_code as product_currency,
      p.track_inventory as product_track_inventory,
      p.stock_on_hand as product_stock_on_hand,
      p.is_active as product_is_active,
      COALESCE(pi.thumbnail_path, p.image_path) as product_thumbnail_path,
      tr.rate as product_tax_rate
    FROM bundle_components bc
    JOIN products p ON p.id = bc.product_id
    LEFT JOIN tax_rates tr ON tr.id = p.tax_rate_id
    LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
    WHERE bc.bundle_id = ?
    ORDER BY bc.sort_order, p.name
  `).all(bundleId) as BundleComponentWithProduct[]
}

export function createBundle(data: {
  business_id: string
  name: string
  code?: string | null
  description?: string | null
  pricing_mode: 'fixed_total' | 'components_plus_labor'
  fixed_total_price?: number | null
  labor_price?: number
  tax_rate_id?: string | null
  currency_code?: string
  components?: { product_id: string; quantity: number; sort_order: number; allow_missing?: boolean }[]
}): BundleWithComponents {
  const id = randomUUID()
  db.prepare(`
    INSERT INTO bundles (id, business_id, name, code, description, pricing_mode, fixed_total_price, labor_price, tax_rate_id, currency_code)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    data.business_id,
    data.name.trim(),
    data.code?.trim() || null,
    data.description?.trim() || null,
    data.pricing_mode,
    data.fixed_total_price ?? null,
    data.labor_price ?? 0,
    data.tax_rate_id || null,
    data.currency_code || 'CZK',
  )

  if (data.components && data.components.length > 0) {
    replaceBundleComponents(id, data.components)
  }

  return getBundleById(id)!
}

export function updateBundle(id: string, data: {
  name?: string
  code?: string | null
  description?: string | null
  pricing_mode?: 'fixed_total' | 'components_plus_labor'
  fixed_total_price?: number | null
  labor_price?: number
  tax_rate_id?: string | null
  currency_code?: string
  status?: 'active' | 'archived'
  components?: { product_id: string; quantity: number; sort_order: number; allow_missing?: boolean }[]
}): BundleWithComponents | undefined {
  const bundle = getBundleById(id)
  if (!bundle) return undefined

  const fields: string[] = []
  const params: any[] = []

  if (data.name !== undefined) { fields.push("name = ?"); params.push(data.name.trim()) }
  if (data.code !== undefined) { fields.push("code = ?"); params.push(data.code?.trim() || null) }
  if (data.description !== undefined) { fields.push("description = ?"); params.push(data.description?.trim() || null) }
  if (data.pricing_mode !== undefined) { fields.push("pricing_mode = ?"); params.push(data.pricing_mode) }
  if (data.fixed_total_price !== undefined) { fields.push("fixed_total_price = ?"); params.push(data.fixed_total_price) }
  if (data.labor_price !== undefined) { fields.push("labor_price = ?"); params.push(data.labor_price) }
  if (data.tax_rate_id !== undefined) { fields.push("tax_rate_id = ?"); params.push(data.tax_rate_id || null) }
  if (data.currency_code !== undefined) { fields.push("currency_code = ?"); params.push(data.currency_code) }
  if (data.status !== undefined) { fields.push("status = ?"); params.push(data.status) }

  if (fields.length > 0) {
    fields.push("updated_at = CURRENT_TIMESTAMP")
    params.push(id)
    db.prepare(`UPDATE bundles SET ${fields.join(", ")} WHERE id = ?`).run(...params)
  }

  if (data.components !== undefined) {
    replaceBundleComponents(id, data.components)
  }

  return getBundleById(id)
}

export function replaceBundleComponents(
  bundleId: string,
  components: { product_id: string; quantity: number; sort_order: number; allow_missing?: boolean }[]
): void {
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM bundle_components WHERE bundle_id = ?").run(bundleId)
    const insertStmt = db.prepare(`
      INSERT INTO bundle_components (id, bundle_id, product_id, quantity, sort_order, allow_missing)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    for (const comp of components) {
      insertStmt.run(randomUUID(), bundleId, comp.product_id, comp.quantity, comp.sort_order, comp.allow_missing ? 1 : 0)
    }
  })
  tx()
}

export function deleteBundle(id: string): boolean {
  const result = db.prepare("DELETE FROM bundles WHERE id = ?").run(id)
  return result.changes > 0
}

export function archiveBundle(id: string): BundleWithComponents | undefined {
  return updateBundle(id, { status: 'archived' })
}

export function unarchiveBundle(id: string): BundleWithComponents | undefined {
  return updateBundle(id, { status: 'active' })
}

export type JobTitle = {
  id: string
  name: string
  description: string | null
  created_at: string
  archived_at: string | null
  business_id: string | null
}

export type UserRecord = {
  id: string
  name: string
  email: string
  password_hash: string
  role: string
  created_at?: string | null
  job_title?: string | null
  job_title_id?: string | null
  phone?: string | null
  address_line?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country?: string | null
  identification_number?: string | null
  bank_account?: string | null
  password_changed_at?: string | null
  suspended_at?: string | null
  suspended_by?: string | null
  profile_image?: string | null
  thumbnail_path?: string | null
}

export type Business = {
  id: string
  name: string
  description: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string | null
  phone: string | null
  email: string | null
  website: string | null
  identification_number: string | null
  bank_account: string | null
  logo_path: string | null
  created_at: string
  created_by: string
}

export function getBusinesses(includeArchived: boolean = false): Business[] {
  let query = "SELECT * FROM businesses"
  const conditions: string[] = []
  
  if (!includeArchived) {
    conditions.push("archived_at IS NULL")
  }
  
  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ")
  }
  
  query += " ORDER BY name"
  
  return db.prepare(query).all() as Business[]
}

export function getBusinessById(id: string): Business | undefined {
  return db.prepare("SELECT * FROM businesses WHERE id = ?").get(id) as Business | undefined
}

export function createBusiness(data: {
  name: string
  description?: string
  address?: string
  phone?: string
  email?: string
  website?: string
  taxId?: string
  registrationNumber?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
  identificationNumber?: string
  bankAccount?: string
  createdBy: string
}): Business {
  const id = randomUUID()
  const now = new Date().toISOString()
  
  db.prepare(`
    INSERT INTO businesses (
      id, name, address_line, city, state, postal_code, country, 
      phone, email, website, identification_number, bank_account, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    data.name,
    data.address || null,
    data.city || null,
    data.state || null,
    data.postalCode || null,
    data.country || null,
    data.phone || null,
    data.email || null,
    data.website || null,
    data.identificationNumber || null,
    data.bankAccount || null,
    now
  )

  // Bootstrap default storage location for the new business
  ensureDefaultLocation(id)
  
  return getBusinessById(id)!
}

export function getJobTitles(includeArchived: boolean = false, businessId?: string | null): JobTitle[] {
  let query = "SELECT * FROM job_titles"
  const conditions: string[] = []
  const params: any[] = []
  
  if (!includeArchived) {
    conditions.push("archived_at IS NULL")
  }
  
  if (businessId) {
    // Only get job titles for this specific business
    conditions.push("business_id = ?")
    params.push(businessId)
  } else {
    // If no businessId specified, get all job titles (both global and business-specific)
    // This is typically for admin purposes
  }
  
  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ")
  }
  
  query += " ORDER BY name"
  
  return db.prepare(query).all(...params) as JobTitle[]
}

export function getJobTitleById(id: string): JobTitle | undefined {
  return db.prepare("SELECT * FROM job_titles WHERE id = ?").get(id) as JobTitle | undefined
}

export function createJobTitle(id: string, name: string, description?: string, businessId?: string | null): JobTitle {
  db.prepare("INSERT OR IGNORE INTO job_titles (id, name, description, business_id) VALUES (?, ?, ?, ?)").run(id, name, description || null, businessId || null)
  return getJobTitleById(id) || { id, name, description: description || null, business_id: businessId || null, archived_at: null } as JobTitle
}

export function updateJobTitle(id: string, name: string, description?: string): JobTitle | undefined {
  db.prepare("UPDATE job_titles SET name = ?, description = ? WHERE id = ?").run(name, description || null, id)
  return getJobTitleById(id)
}

export function archiveJobTitle(id: string): void {
  db.prepare("UPDATE job_titles SET archived_at = CURRENT_TIMESTAMP WHERE id = ?").run(id)
}

export function restoreJobTitle(id: string): void {
  db.prepare("UPDATE job_titles SET archived_at = NULL WHERE id = ?").run(id)
}

export function deleteJobTitle(id: string): void {
  // First, set job_title_id to NULL for any users with this job title
  db.prepare("UPDATE users SET job_title_id = NULL WHERE job_title_id = ?").run(id)
  db.prepare("DELETE FROM job_titles WHERE id = ?").run(id)
}

// Client Tags
export type ClientTag = {
  id: string
  name: string
  description: string | null
  color: string
  created_at: string
  archived_at: string | null
  business_id: string
}

export function getClientTags(includeArchived: boolean = false, businessId?: string | null): ClientTag[] {
  let query = "SELECT * FROM client_tags"
  const conditions: string[] = []
  const params: any[] = []

  if (!includeArchived) {
    conditions.push("archived_at IS NULL")
  }

  if (businessId) {
    conditions.push("business_id = ?")
    params.push(businessId)
  }

  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ")
  }

  query += " ORDER BY name"
  return db.prepare(query).all(...params) as ClientTag[]
}

export function getClientTagById(id: string): ClientTag | undefined {
  return db.prepare("SELECT * FROM client_tags WHERE id = ?").get(id) as ClientTag | undefined
}

export function createClientTag(id: string, name: string, description?: string | null, color?: string, businessId?: string | null): ClientTag {
  db.prepare(
    "INSERT OR IGNORE INTO client_tags (id, name, description, color, business_id) VALUES (?, ?, ?, ?, ?)"
  ).run(id, name.trim(), description?.trim() || null, color || '#6b7280', businessId || null)
  return getClientTagById(id) || ({
    id,
    name: name.trim(),
    description: description?.trim() || null,
    color: color || '#6b7280',
    business_id: businessId || null,
    archived_at: null,
    created_at: new Date().toISOString(),
  } as ClientTag)
}

export function updateClientTag(id: string, name: string, description?: string | null, color?: string): ClientTag | undefined {
  db.prepare("UPDATE client_tags SET name = ?, description = ?, color = ? WHERE id = ?").run(
    name.trim(),
    description?.trim() || null,
    color || '#6b7280',
    id,
  )
  return getClientTagById(id)
}

export function archiveClientTag(id: string): void {
  db.prepare("UPDATE client_tags SET archived_at = CURRENT_TIMESTAMP WHERE id = ?").run(id)
}

export function restoreClientTag(id: string): void {
  db.prepare("UPDATE client_tags SET archived_at = NULL WHERE id = ?").run(id)
}

export function deleteClientTag(id: string): void {
  db.prepare("DELETE FROM client_tags WHERE id = ?").run(id)
}

export function getClientTagsForClient(clientId: string): ClientTag[] {
  return db
    .prepare(
      `SELECT ct.* FROM client_tags ct
       INNER JOIN client_tag_links ctl ON ctl.tag_id = ct.id
       WHERE ctl.client_id = ?
       ORDER BY ct.name`
    )
    .all(clientId) as ClientTag[]
}

export function setClientTags(clientId: string, tagIds: string[]) {
  const uniqueTagIds = Array.from(new Set(tagIds))
  
  // Validate that all tag IDs exist before attempting to link them
  const validTagIds = uniqueTagIds.filter((tagId) => {
    const tagExists = db.prepare("SELECT id FROM client_tags WHERE id = ?").get(tagId)
    if (!tagExists) {
      console.warn(`Tag ID ${tagId} does not exist in client_tags table, skipping`)
    }
    return tagExists !== undefined
  })
  
  const tx = db.transaction(() => {
    db.prepare("DELETE FROM client_tag_links WHERE client_id = ?").run(clientId)
    const insert = db.prepare("INSERT INTO client_tag_links (client_id, tag_id) VALUES (?, ?)")
    validTagIds.forEach((tagId) => {
      insert.run(clientId, tagId)
    })
  })
  tx()
}

// Payment Methods
export interface PaymentMethod {
  id: string
  name: string
  description: string | null
  is_active: boolean
  created_at: string
  updated_at: string
  business_id: string | null
}

export function getPaymentMethods(includeInactive: boolean = false, businessId?: string | null): PaymentMethod[] {
  let query = "SELECT * FROM payment_methods"
  const conditions: string[] = []
  const params: any[] = []
  
  if (!includeInactive) {
    conditions.push("is_active = 1")
  }
  
  if (businessId) {
    // Only get payment methods for this specific business
    conditions.push("business_id = ?")
    params.push(businessId)
  } else {
    // If no businessId specified, get all payment methods (both global and business-specific)
    // This is typically for admin purposes
  }
  
  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ")
  }
  
  query += " ORDER BY name"
  
  return db.prepare(query).all(...params) as PaymentMethod[]
}

export function getPaymentMethodById(id: string): PaymentMethod | undefined {
  return db.prepare("SELECT * FROM payment_methods WHERE id = ?").get(id) as PaymentMethod | undefined
}

export function createPaymentMethod(id: string, name: string, description?: string, businessId?: string | null): PaymentMethod {
  db.prepare("INSERT OR IGNORE INTO payment_methods (id, name, description, business_id) VALUES (?, ?, ?, ?)").run(id, name, description || null, businessId || null)
  return getPaymentMethodById(id) || { id, name, description: description || null, is_active: true, business_id: businessId || null } as PaymentMethod
}

export function updatePaymentMethod(id: string, name: string, description?: string): PaymentMethod | undefined {
  db.prepare("UPDATE payment_methods SET name = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(name, description || null, id)
  return getPaymentMethodById(id)
}

export function togglePaymentMethod(id: string): PaymentMethod | undefined {
  const paymentMethod = getPaymentMethodById(id)
  if (paymentMethod) {
    db.prepare("UPDATE payment_methods SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(!paymentMethod.is_active ? 1 : 0, id)
    return getPaymentMethodById(id)
  }
  return undefined
}

export function deletePaymentMethod(id: string): void {
  db.prepare("DELETE FROM payment_methods WHERE id = ?").run(id)
}

// Invoice Status
export interface InvoiceStatus {
  id: string
  name: string
  description: string | null
  color: string
  is_active: boolean
  created_at: string
  updated_at: string
  business_id: string | null
}

export function getInvoiceStatuses(includeInactive: boolean = false, businessId?: string | null): InvoiceStatus[] {
  let query = "SELECT * FROM invoice_status"
  const conditions: string[] = []
  const params: any[] = []
  
  if (!includeInactive) {
    conditions.push("is_active = 1")
  }
  
  if (businessId) {
    // Only get invoice statuses for this specific business
    conditions.push("business_id = ?")
    params.push(businessId)
  } else {
    // If no businessId specified, get all invoice statuses (both global and business-specific)
    // This is typically for admin purposes
  }
  
  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ")
  }
  
  query += " ORDER BY name"
  
  return db.prepare(query).all(...params) as InvoiceStatus[]
}

export function getInvoiceStatusById(id: string): InvoiceStatus | undefined {
  return db.prepare("SELECT * FROM invoice_status WHERE id = ?").get(id) as InvoiceStatus | undefined
}

export function createInvoiceStatus(id: string, name: string, description?: string, color?: string, businessId?: string | null): InvoiceStatus {
  db.prepare("INSERT OR IGNORE INTO invoice_status (id, name, description, color, business_id) VALUES (?, ?, ?, ?, ?)").run(id, name, description || null, color || '#6B7280', businessId || null)
  return getInvoiceStatusById(id) || { id, name, description: description || null, color: color || '#6B7280', is_active: true, business_id: businessId || null } as InvoiceStatus
}

export function updateInvoiceStatus(id: string, name: string, description?: string, color?: string): InvoiceStatus | undefined {
  db.prepare("UPDATE invoice_status SET name = ?, description = ?, color = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(name, description || null, color || '#6B7280', id)
  return getInvoiceStatusById(id)
}

export function toggleInvoiceStatus(id: string): InvoiceStatus | undefined {
  const invoiceStatus = getInvoiceStatusById(id)
  if (invoiceStatus) {
    db.prepare("UPDATE invoice_status SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(!invoiceStatus.is_active ? 1 : 0, id)
    return getInvoiceStatusById(id)
  }
  return undefined
}

export function deleteInvoiceStatus(id: string): void {
  db.prepare("DELETE FROM invoice_status WHERE id = ?").run(id)
}

// Invoices
export interface Invoice {
  id: string
  invoice_number: string
  client_name: string | null
  client_email: string | null
  client_id: string | null
  total_amount: number
  currency_code: string
  status: string | null
  status_id: string | null
  due_date: string | null
  notes: string | null
  created_at: string
  updated_at: string
  business_id: string | null
  created_by: string | null
  payment_method_id: string | null
  // Joined from invoice_status
  status_name?: string | null
  status_color?: string | null
  // Joined from clients
  client_thumbnail_path?: string | null
  // Joined from users
  created_by_name?: string | null
}

export interface GetInvoicesOptions {
  search?: string
  statusId?: string
  page?: number
  pageSize?: number
  sortBy?: string
  sortDir?: "asc" | "desc"
  // Advanced filters
  createdFrom?: string  // ISO date
  createdTo?: string
  dueFrom?: string
  dueTo?: string
  year?: number          // shortcut: filter by created_at year
  amountMin?: number
  amountMax?: number
  currencyCode?: string
  paymentMethodId?: string
  clientId?: string
  createdById?: string
  discountMin?: number
  discountMax?: number
  productId?: string
  productType?: string   // physical | service | digital | fee
}

export function getInvoices(businessId: string, options: GetInvoicesOptions = {}): { invoices: Invoice[]; total: number; page: number; pageSize: number; totalPages: number } {
  const {
    search = "",
    statusId,
    page = 1,
    pageSize = 10,
    sortBy = "created_at",
    sortDir = "desc",
  } = options

  const allowedSortColumns = ["invoice_number", "client_name", "total_amount", "due_date", "created_at", "updated_at", "status_name"]
  const safeSortBy = allowedSortColumns.includes(sortBy) ? sortBy : "created_at"
  const safeSortDir = sortDir === "asc" ? "ASC" : "DESC"
  const offset = (page - 1) * pageSize

  let whereConditions = "i.business_id = ?"
  const params: any[] = [businessId]

  if (search) {
    whereConditions += " AND (i.invoice_number LIKE ? OR i.client_name LIKE ? OR i.client_email LIKE ?)"
    params.push(`%${search}%`, `%${search}%`, `%${search}%`)
  }

  if (statusId) {
    whereConditions += " AND i.status_id = ?"
    params.push(statusId)
  }

  // Advanced filters
  if (options.createdFrom) {
    whereConditions += " AND i.created_at >= ?"
    params.push(options.createdFrom)
  }
  if (options.createdTo) {
    whereConditions += " AND i.created_at <= ?"
    params.push(options.createdTo + "T23:59:59.999Z")
  }
  if (options.dueFrom) {
    whereConditions += " AND i.due_date >= ?"
    params.push(options.dueFrom)
  }
  if (options.dueTo) {
    whereConditions += " AND i.due_date <= ?"
    params.push(options.dueTo)
  }
  if (options.year) {
    whereConditions += " AND strftime('%Y', i.created_at) = ?"
    params.push(String(options.year))
  }
  if (options.amountMin !== undefined) {
    whereConditions += " AND i.total_amount >= ?"
    params.push(options.amountMin)
  }
  if (options.amountMax !== undefined) {
    whereConditions += " AND i.total_amount <= ?"
    params.push(options.amountMax)
  }
  if (options.currencyCode) {
    whereConditions += " AND i.currency_code = ?"
    params.push(options.currencyCode)
  }
  if (options.paymentMethodId) {
    whereConditions += " AND i.payment_method_id = ?"
    params.push(options.paymentMethodId)
  }
  if (options.clientId) {
    whereConditions += " AND i.client_id = ?"
    params.push(options.clientId)
  }
  if (options.createdById) {
    whereConditions += " AND i.created_by = ?"
    params.push(options.createdById)
  }
  if (options.discountMin !== undefined) {
    whereConditions += " AND i.discount >= ?"
    params.push(options.discountMin)
  }
  if (options.discountMax !== undefined) {
    whereConditions += " AND i.discount <= ?"
    params.push(options.discountMax)
  }

  // Product-based filters use subqueries on invoice_items
  if (options.productId) {
    whereConditions += " AND i.id IN (SELECT ii.invoice_id FROM invoice_items ii WHERE ii.product_id = ?)"
    params.push(options.productId)
  }
  if (options.productType) {
    whereConditions += " AND i.id IN (SELECT ii.invoice_id FROM invoice_items ii JOIN products p ON p.id = ii.product_id WHERE p.type = ?)"
    params.push(options.productType)
  }

  // Sort column mapping for joined fields
  const sortColumn = safeSortBy === "status_name" ? "s.name" : `i.${safeSortBy}`

  const invoices = db.prepare(`
    SELECT 
      i.*,
      s.name as status_name,
      s.color as status_color,
      c.thumbnail_path as client_thumbnail_path,
      u.name as created_by_name,
      u.email as created_by_email,
      u.thumbnail_path as created_by_thumbnail
    FROM invoices i
    LEFT JOIN invoice_status s ON s.id = i.status_id
    LEFT JOIN clients c ON c.id = i.client_id
    LEFT JOIN users u ON u.id = i.created_by
    WHERE ${whereConditions}
    ORDER BY ${sortColumn} ${safeSortDir}
    LIMIT ? OFFSET ?
  `).all(...params, pageSize, offset) as Invoice[]

  const totalResult = db.prepare(`
    SELECT COUNT(*) as total
    FROM invoices i
    LEFT JOIN invoice_status s ON s.id = i.status_id
    WHERE ${whereConditions}
  `).get(...params) as { total: number }

  const total = totalResult?.total || 0
  const totalPages = Math.ceil(total / pageSize)

  return { invoices, total, page, pageSize, totalPages }
}

export function getInvoiceById(id: string): Invoice | undefined {
  return db.prepare(`
    SELECT 
      i.*,
      s.name as status_name,
      s.color as status_color,
      c.thumbnail_path as client_thumbnail_path
    FROM invoices i
    LEFT JOIN invoice_status s ON s.id = i.status_id
    LEFT JOIN clients c ON c.id = i.client_id
    WHERE i.id = ?
  `).get(id) as Invoice | undefined
}

export function getInvoicesByStatusId(statusId: string, businessId?: string | null): Invoice[] {
  let query = "SELECT i.*, s.name as status_name, s.color as status_color FROM invoices i LEFT JOIN invoice_status s ON s.id = i.status_id WHERE i.status_id = ?"
  const params: any[] = [statusId]
  
  if (businessId) {
    query += " AND i.business_id = ?"
    params.push(businessId)
  }
  
  query += " ORDER BY i.created_at DESC"
  
  return db.prepare(query).all(...params) as Invoice[]
}

export function getInvoiceCountByStatusId(statusId: string, businessId?: string | null): number {
  let query = "SELECT COUNT(*) as count FROM invoices WHERE status_id = ?"
  const params: any[] = [statusId]
  
  if (businessId) {
    query += " AND business_id = ?"
    params.push(businessId)
  }
  
  const result = db.prepare(query).get(...params) as { count: number }
  return result.count
}

export function getInvoiceStatusesWithCount(includeInactive: boolean = false, businessId?: string | null): (InvoiceStatus & { invoiceCount: number })[] {
  let query = `
    SELECT 
      s.*,
      (SELECT COUNT(*) FROM invoices i WHERE i.status_id = s.id${businessId ? " AND i.business_id = ?" : ""}) as invoiceCount
    FROM invoice_status s
  `
  const conditions: string[] = []
  const params: any[] = []
  
  // Add businessId param for subquery if needed
  if (businessId) {
    params.push(businessId)
  }
  
  if (!includeInactive) {
    conditions.push("s.is_active = 1")
  }
  
  if (businessId) {
    conditions.push("s.business_id = ?")
    params.push(businessId)
  }
  
  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ")
  }
  
  query += " ORDER BY s.name"
  
  return db.prepare(query).all(...params) as (InvoiceStatus & { invoiceCount: number })[]
}

// Smart filter counts (computed conditions, not stored statuses)
export interface SmartFilterCounts {
  overdue: number    // due_date < today AND status NOT IN (paid, cancelled, refunded, draft)
  due_soon: number   // due_date within next 7 days AND status NOT IN (paid, cancelled, refunded, draft)
  unpaid: number     // status NOT IN (paid, cancelled, refunded, draft)
}

export function getSmartFilterCounts(businessId: string): SmartFilterCounts {
  const excludedStatuses = db.prepare(
    "SELECT id FROM invoice_status WHERE LOWER(name) IN ('paid', 'cancelled', 'refunded', 'draft') AND business_id = ?"
  ).all(businessId) as { id: string }[]
  const excludedIds = excludedStatuses.map(s => s.id)

  if (excludedIds.length === 0) {
    return { overdue: 0, due_soon: 0, unpaid: 0 }
  }

  const placeholders = excludedIds.map(() => "?").join(",")
  const today = new Date().toISOString().split("T")[0]
  const soon = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]

  const overdue = db.prepare(`
    SELECT COUNT(*) as count FROM invoices
    WHERE business_id = ? AND due_date IS NOT NULL AND due_date < ?
    AND (status_id IS NULL OR status_id NOT IN (${placeholders}))
  `).get(businessId, today, ...excludedIds) as { count: number }

  const dueSoon = db.prepare(`
    SELECT COUNT(*) as count FROM invoices
    WHERE business_id = ? AND due_date IS NOT NULL AND due_date >= ? AND due_date <= ?
    AND (status_id IS NULL OR status_id NOT IN (${placeholders}))
  `).get(businessId, today, soon, ...excludedIds) as { count: number }

  const unpaid = db.prepare(`
    SELECT COUNT(*) as count FROM invoices
    WHERE business_id = ?
    AND (status_id IS NULL OR status_id NOT IN (${placeholders}))
  `).get(businessId, ...excludedIds) as { count: number }

  return {
    overdue: overdue.count,
    due_soon: dueSoon.count,
    unpaid: unpaid.count,
  }
}

// --- Invoice query helpers for client/product/business views ---

export function getInvoicesByClientName(businessId: string, clientName: string, clientEmail?: string | null, limit = 100): Invoice[] {
  const conditions = ["i.business_id = ?"]
  const params: any[] = [businessId]

  if (clientEmail) {
    conditions.push("(i.client_name = ? OR i.client_email = ?)")
    params.push(clientName, clientEmail)
  } else {
    conditions.push("i.client_name = ?")
    params.push(clientName)
  }

  return db.prepare(`
    SELECT i.*, s.name as status_name, s.color as status_color
    FROM invoices i
    LEFT JOIN invoice_status s ON s.id = i.status_id
    WHERE ${conditions.join(" AND ")}
    ORDER BY i.created_at DESC
    LIMIT ?
  `).all(...params, limit) as Invoice[]
}

export function getClientInvoiceStats(businessId: string, clientName: string, clientEmail?: string | null): {
  invoiceCount: number
  totalSpent: number
  lastOrderDate: string | null
  currencyCode: string | null
} {
  const conditions = ["i.business_id = ?"]
  const params: any[] = [businessId]

  if (clientEmail) {
    conditions.push("(i.client_name = ? OR i.client_email = ?)")
    params.push(clientName, clientEmail)
  } else {
    conditions.push("i.client_name = ?")
    params.push(clientName)
  }

  const result = db.prepare(`
    SELECT 
      COUNT(*) as invoiceCount,
      COALESCE(SUM(i.total_amount), 0) as totalSpent,
      MAX(i.created_at) as lastOrderDate,
      i.currency_code as currencyCode
    FROM invoices i
    WHERE ${conditions.join(" AND ")}
  `).get(...params) as { invoiceCount: number; totalSpent: number; lastOrderDate: string | null; currencyCode: string | null }

  return result
}

export function getInvoicesByProductId(businessId: string, productId: string, limit = 100): (Invoice & { item_quantity: number; item_total: number })[] {
  return db.prepare(`
    SELECT i.*, s.name as status_name, s.color as status_color,
      ii.quantity as item_quantity, ii.total as item_total
    FROM invoice_items ii
    JOIN invoices i ON i.id = ii.invoice_id
    LEFT JOIN invoice_status s ON s.id = i.status_id
    WHERE ii.product_id = ? AND i.business_id = ?
    ORDER BY i.created_at DESC
    LIMIT ?
  `).all(productId, businessId, limit) as (Invoice & { item_quantity: number; item_total: number })[]
}

export function getProductInvoiceStats(businessId: string, productId: string): {
  usedOnInvoices: number
  revenueGenerated: number
  lastUsedDate: string | null
  currencyCode: string | null
} {
  const result = db.prepare(`
    SELECT 
      COUNT(DISTINCT i.id) as usedOnInvoices,
      COALESCE(SUM(ii.total), 0) as revenueGenerated,
      MAX(i.created_at) as lastUsedDate,
      i.currency_code as currencyCode
    FROM invoice_items ii
    JOIN invoices i ON i.id = ii.invoice_id
    WHERE ii.product_id = ? AND i.business_id = ?
  `).get(productId, businessId) as { usedOnInvoices: number; revenueGenerated: number; lastUsedDate: string | null; currencyCode: string | null }

  return result
}

export function getBundleInvoiceStats(businessId: string, bundleId: string): {
  usedOnInvoices: number
  revenueGenerated: number
  lastUsedDate: string | null
  currencyCode: string | null
} {
  const result = db.prepare(`
    SELECT 
      COUNT(DISTINCT i.id) as usedOnInvoices,
      COALESCE(SUM(ii.total), 0) as revenueGenerated,
      MAX(i.created_at) as lastUsedDate,
      i.currency_code as currencyCode
    FROM invoice_items ii
    JOIN invoices i ON i.id = ii.invoice_id
    WHERE ii.bundle_id = ? AND i.business_id = ?
  `).get(bundleId, businessId) as { usedOnInvoices: number; revenueGenerated: number; lastUsedDate: string | null; currencyCode: string | null }

  return result
}

export function getInvoicesByBundleId(businessId: string, bundleId: string, limit = 100): (Invoice & { item_quantity: number; item_total: number })[] {
  return db.prepare(`
    SELECT i.*, s.name as status_name, s.color as status_color,
      ii.quantity as item_quantity, ii.total as item_total
    FROM invoice_items ii
    JOIN invoices i ON i.id = ii.invoice_id
    LEFT JOIN invoice_status s ON s.id = i.status_id
    WHERE ii.bundle_id = ? AND i.business_id = ?
    ORDER BY i.created_at DESC
    LIMIT ?
  `).all(bundleId, businessId, limit) as (Invoice & { item_quantity: number; item_total: number })[]
}

export function getLatestInvoices(businessId: string, limit = 5): Invoice[] {
  return db.prepare(`
    SELECT i.*, s.name as status_name, s.color as status_color
    FROM invoices i
    LEFT JOIN invoice_status s ON s.id = i.status_id
    WHERE i.business_id = ?
    ORDER BY i.created_at DESC
    LIMIT ?
  `).all(businessId, limit) as Invoice[]
}

// Invoice Items
export interface InvoiceItem {
  id: string
  invoice_id: string
  description: string
  quantity: number
  unit_price: number
  total: number
  sort_order: number
  product_id: string | null
  item_name: string | null
  sku_snapshot: string | null
  unit_label: string | null
  currency_code: string | null
  tax_rate_snapshot: number
  tax_amount: number
  discount_amount: number
  line_total: number
  created_at: string
}

// Inventory Movements
export interface InventoryMovement {
  id: string
  business_id: string
  product_id: string
  invoice_id: string | null
  invoice_item_id: string | null
  movement_type: 'decrease' | 'increase'
  quantity: number
  reason: string
  notes: string | null
  created_by: string | null
  location_id_from: string | null
  location_id_to: string | null
  source_type: string | null
  source_id: string | null
  created_at: string
}

export interface StockChange {
  product_id: string
  product_name: string
  quantity: number
  direction: 'decreased' | 'restored'
  location_name?: string
}

export interface CreateInvoiceData {
  invoice_number: string
  client_name?: string | null
  client_email?: string | null
  client_id?: string | null
  client_address?: string | null
  total_amount: number
  currency_code: string
  status_id?: string | null
  due_date?: string | null
  issued_date?: string | null
  notes?: string | null
  business_id: string
  created_by: string
  items: {
    description: string
    quantity: number
    unit_price: number
    total: number
    product_id?: string | null
    item_name?: string | null
    sku_snapshot?: string | null
    unit_label?: string | null
    currency_code?: string | null
    tax_rate_snapshot?: number
    tax_amount?: number
    discount_amount?: number
    line_total?: number
    bundle_id?: string | null
  }[]
  tax_rate?: number
  tax_rate_id?: string | null
  discount?: number
  subtotal?: number
  payment_method_id?: string | null
}

export function invoiceNumberExists(businessId: string, invoiceNumber: string, excludeId?: string): boolean {
  let query = "SELECT COUNT(*) as count FROM invoices WHERE business_id = ? AND invoice_number = ?"
  const params: any[] = [businessId, invoiceNumber]
  if (excludeId) {
    query += " AND id != ?"
    params.push(excludeId)
  }
  const result = db.prepare(query).get(...params) as { count: number }
  return result.count > 0
}

export function createInvoice(data: CreateInvoiceData): Invoice {
  const id = crypto.randomUUID()
  const now = new Date().toISOString()

  // Check for duplicate invoice number
  if (invoiceNumberExists(data.business_id, data.invoice_number)) {
    throw new Error(`Invoice number '${data.invoice_number}' already exists`)
  }

  // Validate total amount is not zero
  if (data.total_amount <= 0) {
    throw new Error("Invoice total amount must be greater than zero")
  }

  db.prepare(`
    INSERT INTO invoices (id, invoice_number, client_name, client_email, client_address, client_id, total_amount, currency_code, status_id, due_date, notes, created_at, updated_at, business_id, created_by, payment_method_id, tax_rate_id, tax_rate, discount)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    data.invoice_number,
    data.client_name || null,
    data.client_email || null,
    data.client_address || null,
    data.client_id || null,
    data.total_amount,
    data.currency_code || "USD",
    data.status_id || null,
    data.due_date || null,
    data.notes || null,
    now,
    now,
    data.business_id,
    data.created_by,
    data.payment_method_id || null,
    data.tax_rate_id || null,
    data.tax_rate || 0,
    data.discount || 0,
  )

  // Insert line items with snapshot data (no stock deduction — that happens on "Sent")
  const insertItem = db.prepare(`
    INSERT INTO invoice_items (id, invoice_id, description, quantity, unit_price, total, sort_order, product_id, item_name, sku_snapshot, unit_label, currency_code, tax_rate_snapshot, tax_amount, discount_amount, line_total, bundle_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  data.items.forEach((item, index) => {
    const itemId = crypto.randomUUID()
    // Build snapshot: use provided values or resolve from product
    let itemName = item.item_name || item.description
    let skuSnapshot: string | null = item.sku_snapshot || null
    let unitLabel: string | null = item.unit_label || null
    let currencyCode = item.currency_code || data.currency_code || "USD"
    let taxRateSnapshot = item.tax_rate_snapshot ?? 0

    if (item.product_id) {
      const product = getProductById(item.product_id)
      if (product) {
        itemName = itemName || product.name
        skuSnapshot = skuSnapshot || product.sku
        if (product.unit_id) {
          const unit = getUnitById(product.unit_id)
          if (unit) unitLabel = unitLabel || unit.abbreviation || unit.name
        }
      }
    }

    // Canonical per-line calculation
    const netTotal = item.quantity * item.unit_price
    const discountAmt = item.discount_amount ?? 0
    const netAfterDiscount = netTotal - discountAmt
    const taxAmt = item.tax_amount ?? (netAfterDiscount * (taxRateSnapshot / 100))
    const lineTotal = item.line_total ?? (netAfterDiscount + taxAmt)

    insertItem.run(
      itemId,
      id,
      item.description,
      item.quantity,
      item.unit_price,
      netTotal,
      index,
      item.product_id || null,
      itemName,
      skuSnapshot,
      unitLabel,
      currencyCode,
      taxRateSnapshot,
      taxAmt,
      discountAmt,
      lineTotal,
      item.bundle_id || null,
      now,
    )
  })

  // Increment the next invoice number in settings
  incrementInvoiceNumber(data.business_id)

  return getInvoiceById(id)!
}

export function updateInvoice(id: string, data: Partial<CreateInvoiceData>): Invoice | undefined {
  const now = new Date().toISOString()
  const fields: string[] = []
  const params: any[] = []

  // Fail fast: if items are being edited, check stock state BEFORE any DB writes.
  // Only block if stock is currently decreased (items deducted, not restored).
  // Allow editing on invoices where stock was restored (cancelled/refunded) or never deducted (draft).
  if (data.items) {
    const stockState = getInvoiceStockState(id)
    if (stockState.isCurrentlyDecreased) {
      throw new Error("Cannot edit items while stock is deducted. Cancel or refund the invoice first to restore stock, then edit.")
    }
  }

  // Check for duplicate invoice number on update
  if (data.invoice_number !== undefined && data.business_id) {
    if (invoiceNumberExists(data.business_id, data.invoice_number, id)) {
      throw new Error(`Invoice number '${data.invoice_number}' already exists`)
    }
  }

  // Validate total amount is not zero on update
  if (data.total_amount !== undefined && data.total_amount <= 0) {
    throw new Error("Invoice total amount must be greater than zero")
  }

  if (data.invoice_number !== undefined) { fields.push("invoice_number = ?"); params.push(data.invoice_number) }
  if (data.client_name !== undefined) { fields.push("client_name = ?"); params.push(data.client_name) }
  if (data.client_email !== undefined) { fields.push("client_email = ?"); params.push(data.client_email) }
  if (data.total_amount !== undefined) { fields.push("total_amount = ?"); params.push(data.total_amount) }
  if (data.currency_code !== undefined) { fields.push("currency_code = ?"); params.push(data.currency_code) }
  if (data.status_id !== undefined) { fields.push("status_id = ?"); params.push(data.status_id) }
  if (data.due_date !== undefined) { fields.push("due_date = ?"); params.push(data.due_date) }
  if (data.notes !== undefined) { fields.push("notes = ?"); params.push(data.notes) }
  if (data.payment_method_id !== undefined) { fields.push("payment_method_id = ?"); params.push(data.payment_method_id) }
  if (data.tax_rate_id !== undefined) { fields.push("tax_rate_id = ?"); params.push(data.tax_rate_id) }
  if (data.tax_rate !== undefined) { fields.push("tax_rate = ?"); params.push(data.tax_rate) }
  if (data.discount !== undefined) { fields.push("discount = ?"); params.push(data.discount) }
  if (data.client_address !== undefined) { fields.push("client_address = ?"); params.push(data.client_address) }
  if (data.client_id !== undefined) { fields.push("client_id = ?"); params.push(data.client_id) }

  fields.push("updated_at = ?")
  params.push(now)
  params.push(id)

  if (fields.length > 1) {
    db.prepare(`UPDATE invoices SET ${fields.join(", ")} WHERE id = ?`).run(...params)
  }

  // Update line items if provided (movement check already done above)
  if (data.items) {
    db.prepare("DELETE FROM invoice_items WHERE invoice_id = ?").run(id)
    const insertItem = db.prepare(`
      INSERT INTO invoice_items (id, invoice_id, description, quantity, unit_price, total, sort_order, product_id, item_name, sku_snapshot, unit_label, currency_code, tax_rate_snapshot, tax_amount, discount_amount, line_total, bundle_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    data.items.forEach((item, index) => {
      const itemId = crypto.randomUUID()
      let itemName = item.item_name || item.description
      let skuSnapshot: string | null = item.sku_snapshot || null
      let unitLabel: string | null = item.unit_label || null
      let currencyCode = item.currency_code || data.currency_code || "USD"
      let taxRateSnapshot = item.tax_rate_snapshot ?? 0

      if (item.product_id) {
        const product = getProductById(item.product_id)
        if (product) {
          itemName = itemName || product.name
          skuSnapshot = skuSnapshot || product.sku
          if (product.unit_id) {
            const unit = getUnitById(product.unit_id)
            if (unit) unitLabel = unitLabel || unit.abbreviation || unit.name
          }
        }
      }

      // Canonical per-line calculation
      const netTotal = item.quantity * item.unit_price
      const discountAmt = item.discount_amount ?? 0
      const netAfterDiscount = netTotal - discountAmt
      const taxAmt = item.tax_amount ?? (netAfterDiscount * (taxRateSnapshot / 100))
      const lineTotal = item.line_total ?? (netAfterDiscount + taxAmt)

      insertItem.run(
        itemId, id, item.description, item.quantity, item.unit_price, netTotal, index,
        item.product_id || null, itemName, skuSnapshot, unitLabel, currencyCode, taxRateSnapshot,
        taxAmt, discountAmt, lineTotal, item.bundle_id || null, now
      )
    })
  }

  return getInvoiceById(id)
}

export function deleteInvoice(id: string, userId?: string): boolean {
  const invoice = getInvoiceById(id)
  if (!invoice) return false

  // Only reverse stock if it's currently in a decreased state (net-aware)
  const stockState = getInvoiceStockState(id)
  if (stockState.isCurrentlyDecreased) {
    const changes = reverseStockDecrease(id, invoice.business_id || "", "invoice_deleted", userId)
    // changes are logged but not returned since deleteInvoice returns boolean
  }

  const result = db.prepare("DELETE FROM invoices WHERE id = ?").run(id)
  return result.changes > 0
}

export function getInvoiceItems(invoiceId: string): InvoiceItem[] {
  return db.prepare("SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY sort_order").all(invoiceId) as InvoiceItem[]
}

export function getInventoryMovements(invoiceId: string): InventoryMovement[] {
  return db.prepare("SELECT * FROM inventory_movements WHERE invoice_id = ? ORDER BY created_at").all(invoiceId) as InventoryMovement[]
}

export function getInventoryMovementsByProduct(productId: string, limit = 50): InventoryMovement[] {
  return db.prepare("SELECT * FROM inventory_movements WHERE product_id = ? ORDER BY created_at DESC LIMIT ?").all(productId, limit) as InventoryMovement[]
}

// Status names that trigger stock decrease
const STOCK_DECREASE_STATUSES = ["sent"]
// Status names that trigger automatic stock reversal (increase)
const STOCK_REVERSAL_STATUSES = ["cancelled"]
// Status names where stock reversal is optional (user chooses)
const STOCK_OPTIONAL_RESTOCK_STATUSES = ["refunded"]

function normalizeStatusName(name: string | null | undefined): string {
  return (name || "").toLowerCase().trim()
}

/**
 * Get the net stock state for an invoice: total decreased and total increased per item.
 * Returns whether stock is currently "decreased" (net decrease > net increase).
 */
export function getInvoiceStockState(invoiceId: string): {
  hasDecrease: boolean
  isCurrentlyDecreased: boolean
  itemStates: Map<string, { decreased: number; increased: number }>
} {
  const movements = db.prepare(
    "SELECT invoice_item_id, movement_type, SUM(quantity) as total_qty FROM inventory_movements WHERE invoice_id = ? GROUP BY invoice_item_id, movement_type"
  ).all(invoiceId) as { invoice_item_id: string | null; movement_type: string; total_qty: number }[]

  const itemStates = new Map<string, { decreased: number; increased: number }>()
  let hasDecrease = false

  for (const mov of movements) {
    const key = mov.invoice_item_id || "__no_item__"
    if (!itemStates.has(key)) itemStates.set(key, { decreased: 0, increased: 0 })
    const state = itemStates.get(key)!
    if (mov.movement_type === "decrease") {
      state.decreased += mov.total_qty
      hasDecrease = true
    } else {
      state.increased += mov.total_qty
    }
  }

  // Stock is currently decreased if any item has net decrease > 0
  let isCurrentlyDecreased = false
  for (const [, state] of itemStates) {
    if (state.decreased > state.increased) {
      isCurrentlyDecreased = true
      break
    }
  }

  return { hasDecrease, isCurrentlyDecreased, itemStates }
}

/**
 * Change invoice status with proper stock movement handling.
 * Returns the updated invoice and any stock changes that occurred.
 * 
 * Stock logic:
 * - Decrease only happens if stock hasn't been decreased yet (or was fully restored)
 * - Restore only happens if stock is currently in a decreased state
 * - This prevents double-decrease and double-restore regardless of transition path
 */
/**
 * For each tracked physical product on an invoice, return the list of locations
 * that hold stock for that product, along with available quantities.
 * Used by the StockLocationSelector dialog before sending an invoice.
 */
export function getInvoiceStockLocationOptions(invoiceId: string, businessId: string): {
  needsSelection: boolean
  products: {
    product_id: string
    product_name: string
    sku: string | null
    required_qty: number
    total_available: number
    needs_split: boolean
    locations: { location_id: string; location_name: string; available: number }[]
    suggested_location_id: string | null
  }[]
} {
  // Get regular product items
  const regularItems = db.prepare(
    "SELECT product_id, SUM(quantity) as total_qty, MIN(item_name) as item_name FROM invoice_items WHERE invoice_id = ? AND product_id IS NOT NULL AND (bundle_id IS NULL OR bundle_id = '') GROUP BY product_id"
  ).all(invoiceId) as { product_id: string; total_qty: number; item_name: string | null }[]

  // Get bundle items and expand to component products
  const bundleItems = db.prepare(
    "SELECT bundle_id, quantity, item_name FROM invoice_items WHERE invoice_id = ? AND bundle_id IS NOT NULL AND bundle_id != ''"
  ).all(invoiceId) as { bundle_id: string; quantity: number; item_name: string | null }[]

  // Merge bundle component quantities into the product list
  const productQtyMap = new Map<string, { total_qty: number; item_name: string | null }>()
  for (const item of regularItems) {
    productQtyMap.set(item.product_id, { total_qty: item.total_qty, item_name: item.item_name })
  }
  for (const bItem of bundleItems) {
    const components = getBundleComponentsById(bItem.bundle_id)
    for (const comp of components) {
      const existing = productQtyMap.get(comp.product_id)
      const addQty = comp.quantity * bItem.quantity
      if (existing) {
        existing.total_qty += addQty
      } else {
        productQtyMap.set(comp.product_id, { total_qty: addQty, item_name: comp.product_name })
      }
    }
  }

  const invoiceItems = Array.from(productQtyMap.entries()).map(([product_id, data]) => ({
    product_id,
    total_qty: data.total_qty,
    item_name: data.item_name,
  }))

  const defaultLoc = getDefaultLocation(businessId) || ensureDefaultLocation(businessId)
  let needsSelection = false

  const products = invoiceItems.map(item => {
    const product = getProductById(item.product_id)
    if (!product || product.type !== 'physical' || !product.track_inventory) return null

    // Get all locations with stock for this product
    const balances = db.prepare(`
      SELECT ib.location_id, sl.name as location_name, ib.quantity as available
      FROM inventory_balances ib
      JOIN storage_locations sl ON sl.id = ib.location_id AND sl.is_active = 1
      WHERE ib.product_id = ? AND ib.business_id = ?
      ORDER BY sl.name
    `).all(item.product_id, businessId) as { location_id: string; location_name: string; available: number }[]

    // Also include active locations with 0 stock (for visibility)
    const existingLocIds = new Set(balances.map(b => b.location_id))
    const allLocations = db.prepare(
      "SELECT id as location_id, name as location_name FROM storage_locations WHERE business_id = ? AND is_active = 1"
    ).all(businessId) as { location_id: string; location_name: string }[]

    const locations = [
      ...balances,
      ...allLocations.filter(l => !existingLocIds.has(l.location_id)).map(l => ({ ...l, available: 0 })),
    ]

    // Determine suggested location: default if sufficient, else highest available
    let suggestedId: string | null = null
    const defaultBalance = balances.find(b => b.location_id === defaultLoc.id)
    if (defaultBalance && defaultBalance.available >= item.total_qty) {
      suggestedId = defaultLoc.id
    } else {
      // Pick location with highest available qty that can fulfill
      const sufficient = balances.filter(b => b.available >= item.total_qty).sort((a, b) => b.available - a.available)
      if (sufficient.length > 0) {
        suggestedId = sufficient[0].location_id
      } else {
        // No single location can fulfill; suggest the one with most stock
        const sorted = [...balances].sort((a, b) => b.available - a.available)
        suggestedId = sorted[0]?.location_id || defaultLoc.id
      }
    }

    // Need selection if product has stock in multiple locations with qty > 0
    const locationsWithStock = balances.filter(b => b.available > 0)
    if (locationsWithStock.length > 1) needsSelection = true

    // Total available across all locations
    const totalAvailable = balances.reduce((sum, b) => sum + Math.max(0, b.available), 0)
    // Needs split if no single location can fulfill but total across locations can
    const canSingleFulfill = balances.some(b => b.available >= item.total_qty)
    const needsSplit = !canSingleFulfill && totalAvailable >= item.total_qty

    // If needs_split, also trigger selection dialog
    if (needsSplit) needsSelection = true

    return {
      product_id: item.product_id,
      product_name: item.item_name || product.name,
      sku: product.sku || null,
      required_qty: item.total_qty,
      total_available: totalAvailable,
      needs_split: needsSplit,
      locations,
      suggested_location_id: suggestedId,
    }
  }).filter((p): p is NonNullable<typeof p> => p !== null)

  return { needsSelection, products }
}

/**
 * stockSelections: map of product_id -> location_id (single) OR array of {location_id, qty} (multi-location split).
 * If not provided, the default location is used.
 */
export type StockSelection = string | Array<{ location_id: string; qty: number }>
export type StockSelections = Record<string, StockSelection>

export function changeInvoiceStatus(
  invoiceId: string,
  newStatusId: string,
  userId?: string,
  options?: { restock?: boolean; stockSelections?: StockSelections }
): { invoice: Invoice; stockChanges: StockChange[] } {
  const invoice = getInvoiceById(invoiceId)
  if (!invoice) throw new Error("Invoice not found")

  const oldStatusId = invoice.status_id
  const oldStatusName = normalizeStatusName(invoice.status_name)
  const newStatus = getInvoiceStatusById(newStatusId)
  if (!newStatus) throw new Error("Status not found")
  const newStatusName = normalizeStatusName(newStatus.name)

  // Update the status
  db.prepare("UPDATE invoices SET status_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(newStatusId, invoiceId)

  const stockChanges: StockChange[] = []
  const stockState = getInvoiceStockState(invoiceId)

  // Determine stock action based on status transition
  if (STOCK_DECREASE_STATUSES.includes(newStatusName)) {
    // Only decrease if stock is NOT currently decreased
    if (!stockState.isCurrentlyDecreased) {
      const reason = newStatusName === "sent" ? "invoice_sent" : `invoice_${newStatusName}`
      const changes = applyStockDecrease(invoiceId, invoice.business_id || "", reason, userId, options?.stockSelections)
      stockChanges.push(...changes)
    }
  } else if (STOCK_REVERSAL_STATUSES.includes(newStatusName)) {
    // Only restore if stock IS currently decreased — restock to ORIGINAL locations
    if (stockState.isCurrentlyDecreased) {
      const reason = "invoice_cancelled"
      const changes = reverseStockDecrease(invoiceId, invoice.business_id || "", reason, userId)
      stockChanges.push(...changes)
    }
  } else if (STOCK_OPTIONAL_RESTOCK_STATUSES.includes(newStatusName) && options?.restock) {
    // Only restore if stock IS currently decreased — restock to ORIGINAL locations
    if (stockState.isCurrentlyDecreased) {
      const reason = "invoice_refunded"
      const changes = reverseStockDecrease(invoiceId, invoice.business_id || "", reason, userId)
      stockChanges.push(...changes)
    }
  }
  // All other statuses (Draft, Paid, Partial, Refunded without restock): no stock changes

  return { invoice: getInvoiceById(invoiceId)!, stockChanges }
}

/**
 * Decrease stock for physical products with inventory tracking on this invoice.
 * Safety: caller (changeInvoiceStatus) must check getInvoiceStockState() first.
 * 
 * stockSelections: optional map of product_id → location_id (single) OR array of {location_id, qty} (multi-location split).
 * If a product is not in the map, the default location is used.
 * Validates that every location has sufficient stock (blocks negative by default).
 */
function applyStockDecrease(
  invoiceId: string,
  businessId: string,
  reason: string,
  userId?: string,
  stockSelections?: StockSelections
): StockChange[] {
  // Get regular product items
  const productItems = db.prepare(
    "SELECT id, product_id, quantity, item_name FROM invoice_items WHERE invoice_id = ? AND product_id IS NOT NULL AND (bundle_id IS NULL OR bundle_id = '')"
  ).all(invoiceId) as { id: string; product_id: string; quantity: number; item_name: string | null }[]

  // Get bundle items
  const bundleItems = db.prepare(
    "SELECT id, bundle_id, quantity, item_name FROM invoice_items WHERE invoice_id = ? AND bundle_id IS NOT NULL AND bundle_id != ''"
  ).all(invoiceId) as { id: string; bundle_id: string; quantity: number; item_name: string | null }[]

  const changes: StockChange[] = []
  const uniqueReason = `${reason}:${Date.now()}`
  const defaultLoc = getDefaultLocation(businessId) || ensureDefaultLocation(businessId)

  // Helper to deduct stock for a single product — supports multi-location splits
  const deductProduct = (
    invoiceItemId: string,
    productId: string,
    qty: number,
    displayName: string,
    bundleName?: string
  ) => {
    const product = getProductById(productId)
    if (!product || product.type !== 'physical' || !product.track_inventory) return

    const selection = stockSelections?.[productId]

    // Resolve to array of { location_id, qty } deductions
    let deductions: Array<{ location_id: string; qty: number }>
    if (Array.isArray(selection)) {
      // Multi-location split provided by user
      deductions = selection.filter(s => s.qty > 0)
      const totalSelected = deductions.reduce((sum, s) => sum + s.qty, 0)
      if (totalSelected < qty) {
        throw new Error(
          `Total selected quantity (${totalSelected}) is less than required (${qty}) for "${product.name}"${bundleName ? ` (from bundle "${bundleName}")` : ''}`
        )
      }
    } else {
      // Single location (string or default)
      const locationId = selection || defaultLoc.id
      deductions = [{ location_id: locationId, qty }]
    }

    // Validate and deduct from each location
    for (const d of deductions) {
      const available = getInventoryBalance(productId, d.location_id)
      if (available < d.qty) {
        const locName = getStorageLocationById(d.location_id)?.name || d.location_id
        throw new Error(
          `Insufficient stock for "${product.name}" at "${locName}". Available: ${available}, required: ${d.qty}${bundleName ? ` (from bundle "${bundleName}")` : ''}`
        )
      }

      const movementReason = deductions.length > 1 ? `${uniqueReason}:loc:${d.location_id}` : uniqueReason
      db.prepare(`
        INSERT INTO inventory_movements (id, business_id, product_id, invoice_id, invoice_item_id, movement_type, quantity, reason, created_by, location_id_from, source_type, source_id)
        VALUES (?, ?, ?, ?, ?, 'decrease', ?, ?, ?, ?, 'invoice', ?)
      `).run(randomUUID(), businessId, productId, invoiceId, invoiceItemId, d.qty, movementReason, userId || null, d.location_id, invoiceId)

      upsertInventoryBalance(businessId, productId, d.location_id, -d.qty)

      const locName = getStorageLocationById(d.location_id)?.name || "Unknown"
      changes.push({
        product_id: productId,
        product_name: bundleName ? `${product.name} (${bundleName})` : (displayName || product.name),
        quantity: d.qty,
        direction: 'decreased',
        location_name: locName,
      })
    }

    recomputeProductStockOnHand(productId)
  }

  // Deduct regular product items
  for (const item of productItems) {
    deductProduct(item.id, item.product_id, item.quantity, item.item_name || "")
  }

  // Deduct bundle component items
  for (const item of bundleItems) {
    const components = getBundleComponentsById(item.bundle_id)
    for (const comp of components) {
      const totalQty = comp.quantity * item.quantity
      deductProduct(item.id, comp.product_id, totalQty, comp.product_name, item.item_name || undefined)
    }
  }

  return changes
}

/**
 * Reverse previous stock decreases for this invoice.
 * Safety: caller (changeInvoiceStatus) must check getInvoiceStockState() first.
 * Only restores the net outstanding decrease amount per item.
 * Restocks to the SAME location(s) used in the original decrease movements.
 */
function reverseStockDecrease(invoiceId: string, businessId: string, reason: string, userId?: string): StockChange[] {
  // Get all decrease movements for this invoice, grouped by (invoice_item_id, location_id_from)
  const decreaseMovements = db.prepare(`
    SELECT invoice_item_id, location_id_from, SUM(quantity) as total_qty
    FROM inventory_movements
    WHERE invoice_id = ? AND movement_type = 'decrease'
    GROUP BY invoice_item_id, location_id_from
  `).all(invoiceId) as { invoice_item_id: string | null; location_id_from: string | null; total_qty: number }[]

  // Get all increase (reversal) movements already applied
  const increaseMovements = db.prepare(`
    SELECT invoice_item_id, location_id_to, SUM(quantity) as total_qty
    FROM inventory_movements
    WHERE invoice_id = ? AND movement_type = 'increase'
    GROUP BY invoice_item_id, location_id_to
  `).all(invoiceId) as { invoice_item_id: string | null; location_id_to: string | null; total_qty: number }[]

  // Build a map of already-restored amounts per (item, location)
  const restored = new Map<string, number>()
  for (const inc of increaseMovements) {
    const key = `${inc.invoice_item_id || "__no_item__"}:${inc.location_id_to || "__no_loc__"}`
    restored.set(key, (restored.get(key) || 0) + inc.total_qty)
  }

  // Derive product list from actual decrease movements (handles both regular and bundle items)
  const movementProducts = db.prepare(`
    SELECT DISTINCT product_id, invoice_item_id
    FROM inventory_movements
    WHERE invoice_id = ? AND movement_type = 'decrease'
  `).all(invoiceId) as { product_id: string; invoice_item_id: string | null }[]

  const changes: StockChange[] = []
  const uniqueReason = `${reason}:${Date.now()}`
  const defaultLoc = getDefaultLocation(businessId) || ensureDefaultLocation(businessId)

  for (const item of movementProducts) {
    const product = getProductById(item.product_id)
    if (!product || product.type !== 'physical' || !product.track_inventory) continue

    // Find all decrease entries for this product + invoice item
    const itemDecreases = decreaseMovements.filter(d => d.invoice_item_id === item.invoice_item_id)

    for (const dec of itemDecreases) {
      const locationId = dec.location_id_from || defaultLoc.id
      const key = `${item.invoice_item_id || "__no_item__"}:${locationId}`
      const alreadyRestored = restored.get(key) || 0
      const outstanding = dec.total_qty - alreadyRestored
      if (outstanding <= 0) continue

      db.prepare(`
        INSERT INTO inventory_movements (id, business_id, product_id, invoice_id, invoice_item_id, movement_type, quantity, reason, created_by, location_id_to, source_type, source_id)
        VALUES (?, ?, ?, ?, ?, 'increase', ?, ?, ?, ?, 'invoice', ?)
      `).run(randomUUID(), businessId, item.product_id, invoiceId, item.invoice_item_id, outstanding, uniqueReason, userId || null, locationId, invoiceId)

      upsertInventoryBalance(businessId, item.product_id, locationId, outstanding)
      recomputeProductStockOnHand(item.product_id)

      const locName = getStorageLocationById(locationId)?.name || "Unknown"
      changes.push({
        product_id: item.product_id,
        product_name: product.name,
        quantity: outstanding,
        direction: 'restored',
        location_name: locName,
      })
    }
  }

  return changes
}

function buildInvoiceNumber(settings: InvoiceSettings, num: number): string {
  const padded = num.toString().padStart(settings.number_padding, "0")
  const sep = settings.separator || "-"
  const year = new Date().getFullYear()
  const shortYear = year.toString().slice(-2)

  let yearPart = ""
  if (settings.include_year) {
    yearPart = settings.year_format === "short" ? shortYear : year.toString()
  }

  switch (settings.number_format) {
    case "prefix-year-number":
      return `${settings.number_prefix}${sep}${yearPart}${sep}${padded}`
    case "prefix-number-year":
      return `${settings.number_prefix}${sep}${padded}${sep}${yearPart}`
    case "number-year":
      return `${padded}${sep}${yearPart}`
    case "prefix-number":
    default:
      if (settings.include_year) {
        return `${settings.number_prefix}${sep}${yearPart}${sep}${padded}`
      }
      return `${settings.number_prefix}${sep}${padded}`
  }
}

export function getNextInvoiceNumber(businessId: string): string {
  const settings = getInvoiceSettings(businessId)

  if (settings) {
    let num = settings.next_number
    // Skip numbers that already exist (up to 100 attempts to avoid infinite loop)
    for (let i = 0; i < 100; i++) {
      const candidate = buildInvoiceNumber(settings, num)
      if (!invoiceNumberExists(businessId, candidate)) {
        // Update settings to this number so it stays in sync
        if (num !== settings.next_number) {
          db.prepare("UPDATE invoice_settings SET next_number = ?, updated_at = CURRENT_TIMESTAMP WHERE business_id = ?").run(num, businessId)
        }
        return candidate
      }
      num++
    }
    // Fallback if all 100 attempts taken
    return buildInvoiceNumber(settings, num)
  }

  // Fallback: legacy behavior
  const result = db.prepare(
    "SELECT invoice_number FROM invoices WHERE business_id = ? ORDER BY created_at DESC LIMIT 1"
  ).get(businessId) as { invoice_number: string } | undefined

  if (!result) return "INV-0001"

  const match = result.invoice_number.match(/(\d+)$/)
  if (match) {
    const n = parseInt(match[1], 10) + 1
    const prefix = result.invoice_number.replace(/\d+$/, "")
    return `${prefix}${n.toString().padStart(match[1].length, "0")}`
  }

  return `INV-${(Date.now() % 10000).toString().padStart(4, "0")}`
}

export function incrementInvoiceNumber(businessId: string): void {
  const settings = getInvoiceSettings(businessId)
  if (settings) {
    db.prepare("UPDATE invoice_settings SET next_number = next_number + 1, updated_at = CURRENT_TIMESTAMP WHERE business_id = ?").run(businessId)
  }
}

// Invoice Settings
export interface InvoiceSettings {
  id: string
  business_id: string
  number_prefix: string
  number_format: string
  number_padding: number
  include_year: number
  year_format: string
  separator: string
  next_number: number
  thanks_message: string | null
  footer_text: string | null
  default_payment_method_id: string | null
  default_due_days: number
  invoice_language: string
  show_business_logo: number
  billed_by_source: string
  show_qr_code: number
  signature_path: string | null
  created_at: string
  updated_at: string
}

export function getInvoiceSettings(businessId: string): InvoiceSettings | undefined {
  return db.prepare("SELECT * FROM invoice_settings WHERE business_id = ?").get(businessId) as InvoiceSettings | undefined
}

export function createOrUpdateInvoiceSettings(businessId: string, data: {
  number_prefix?: string
  number_format?: string
  number_padding?: number
  include_year?: boolean
  year_format?: string
  separator?: string
  next_number?: number
  thanks_message?: string | null
  footer_text?: string | null
  default_payment_method_id?: string | null
  default_due_days?: number
  invoice_language?: string
  show_business_logo?: boolean
  billed_by_source?: string
  show_qr_code?: boolean
  signature_path?: string | null
}): InvoiceSettings {
  const existing = getInvoiceSettings(businessId)

  if (existing) {
    const fields: string[] = []
    const params: any[] = []

    if (data.number_prefix !== undefined) { fields.push("number_prefix = ?"); params.push(data.number_prefix) }
    if (data.number_format !== undefined) { fields.push("number_format = ?"); params.push(data.number_format) }
    if (data.number_padding !== undefined) { fields.push("number_padding = ?"); params.push(data.number_padding) }
    if (data.include_year !== undefined) { fields.push("include_year = ?"); params.push(data.include_year ? 1 : 0) }
    if (data.year_format !== undefined) { fields.push("year_format = ?"); params.push(data.year_format) }
    if (data.separator !== undefined) { fields.push("separator = ?"); params.push(data.separator) }
    if (data.next_number !== undefined) { fields.push("next_number = ?"); params.push(data.next_number) }
    if (data.thanks_message !== undefined) { fields.push("thanks_message = ?"); params.push(data.thanks_message) }
    if (data.footer_text !== undefined) { fields.push("footer_text = ?"); params.push(data.footer_text) }
    if (data.default_payment_method_id !== undefined) { fields.push("default_payment_method_id = ?"); params.push(data.default_payment_method_id) }
    if (data.default_due_days !== undefined) { fields.push("default_due_days = ?"); params.push(data.default_due_days) }
    if (data.invoice_language !== undefined) { fields.push("invoice_language = ?"); params.push(data.invoice_language) }
    if (data.show_business_logo !== undefined) { fields.push("show_business_logo = ?"); params.push(data.show_business_logo ? 1 : 0) }
    if (data.billed_by_source !== undefined) { fields.push("billed_by_source = ?"); params.push(data.billed_by_source) }
    if (data.show_qr_code !== undefined) { fields.push("show_qr_code = ?"); params.push(data.show_qr_code ? 1 : 0) }
    if (data.signature_path !== undefined) { fields.push("signature_path = ?"); params.push(data.signature_path) }

    if (fields.length > 0) {
      fields.push("updated_at = CURRENT_TIMESTAMP")
      params.push(businessId)
      db.prepare(`UPDATE invoice_settings SET ${fields.join(", ")} WHERE business_id = ?`).run(...params)
    }
  } else {
    const id = randomUUID()
    db.prepare(`
      INSERT INTO invoice_settings (id, business_id, number_prefix, number_format, number_padding, include_year, year_format, separator, next_number, thanks_message, footer_text, default_payment_method_id, default_due_days, invoice_language, show_business_logo, billed_by_source, show_qr_code)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      businessId,
      data.number_prefix ?? "INV",
      data.number_format ?? "prefix-number",
      data.number_padding ?? 4,
      data.include_year ? 1 : 0,
      data.year_format ?? "full",
      data.separator ?? "-",
      data.next_number ?? 1,
      data.thanks_message ?? null,
      data.footer_text ?? null,
      data.default_payment_method_id ?? null,
      data.default_due_days ?? 7,
      data.invoice_language ?? "en",
      data.show_business_logo !== undefined ? (data.show_business_logo ? 1 : 0) : 1,
      data.billed_by_source ?? "business",
      data.show_qr_code !== undefined ? (data.show_qr_code ? 1 : 0) : 1,
    )
  }

  return getInvoiceSettings(businessId)!
}

// Currencies
export interface Currency {
  id: string
  code: string
  name: string
  symbol: string
  decimal_places: number
  is_default: boolean
  is_active: boolean
  created_at: string
  updated_at: string
  business_id: string | null
}

export function getCurrencyByCode(code: string, businessId?: string | null): Currency | undefined {
  if (businessId) {
    return db.prepare("SELECT * FROM currencies WHERE code = ? AND business_id = ?").get(code, businessId) as Currency | undefined
  }
  return db.prepare("SELECT * FROM currencies WHERE code = ?").get(code) as Currency | undefined
}

export function getCurrencies(includeInactive: boolean = false, businessId?: string | null): Currency[] {
  let query = "SELECT * FROM currencies"
  const conditions: string[] = []
  const params: any[] = []
  
  if (!includeInactive) {
    conditions.push("is_active = 1")
  }
  
  if (businessId) {
    // Only get currencies for this specific business
    conditions.push("business_id = ?")
    params.push(businessId)
  } else {
    // If no businessId specified, get all currencies (both global and business-specific)
    // This is typically for admin purposes
  }
  
  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ")
  }
  
  query += " ORDER BY name"
  
  return db.prepare(query).all(...params) as Currency[]
}

export function createCurrency(code: string, name: string, symbol: string, decimalPlaces: number = 2, businessId?: string | null): Currency {
  // If this is the first currency or explicitly set as default, make it default
  const existingCurrencies = getCurrencies(true, businessId)
  const shouldBeDefault = existingCurrencies.length === 0 || !existingCurrencies.some(c => c.is_default)
  
  const id = randomUUID()
  db.prepare("INSERT OR IGNORE INTO currencies (id, code, name, symbol, decimal_places, is_default, is_active, business_id) VALUES (?, ?, ?, ?, ?, ?, 1, ?)").run(
    id,
    code.toUpperCase(), 
    name.trim(), 
    symbol.trim(), 
    decimalPlaces, 
    shouldBeDefault ? 1 : 0,
    businessId || null
  )
  const result = getCurrencyByCode(code.toUpperCase(), businessId)
  if (result) return result
  // Return a minimal object if the insert was ignored (duplicate)
  return {
    id,
    code: code.toUpperCase(),
    name: name.trim(),
    symbol: symbol.trim(),
    decimal_places: decimalPlaces,
    is_default: shouldBeDefault,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    business_id: businessId || null
  }
}

export function updateCurrency(code: string, name: string, symbol: string, decimalPlaces: number): Currency | undefined {
  db.prepare("UPDATE currencies SET name = ?, symbol = ?, decimal_places = ?, updated_at = CURRENT_TIMESTAMP WHERE code = ?").run(
    name.trim(), 
    symbol.trim(), 
    decimalPlaces, 
    code
  )
  return getCurrencyByCode(code)
}

export function toggleCurrency(code: string): Currency | undefined {
  const currency = getCurrencyByCode(code)
  if (currency) {
    // Don't allow deactivating the default currency
    if (currency.is_default && currency.is_active) {
      return currency
    }
    db.prepare("UPDATE currencies SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE code = ?").run(!currency.is_active ? 1 : 0, code)
    return getCurrencyByCode(code)
  }
  return undefined
}

export function setDefaultCurrency(code: string, businessId?: string): Currency | undefined {
  const currency = getCurrencyByCode(code)
  if (!currency) return undefined
  
  // Use the currency's business_id if not provided
  const targetBusinessId = businessId || currency.business_id
  
  // Remove default from all currencies within the same business scope
  if (targetBusinessId) {
    // Business-specific: remove default from all currencies for this business
    db.prepare("UPDATE currencies SET is_default = 0, updated_at = CURRENT_TIMESTAMP WHERE business_id = ?").run(targetBusinessId)
  } else {
    // Global: remove default from all global currencies
    db.prepare("UPDATE currencies SET is_default = 0, updated_at = CURRENT_TIMESTAMP WHERE business_id IS NULL").run()
  }
  
  // Set new default for the target currency
  db.prepare("UPDATE currencies SET is_default = 1, updated_at = CURRENT_TIMESTAMP WHERE code = ?").run(code)
  return getCurrencyByCode(code)
}

export function deleteCurrency(code: string): void {
  // Don't allow deleting the default currency
  const currency = getCurrencyByCode(code)
  if (currency && currency.is_default) {
    throw new Error("Cannot delete the default currency")
  }
  db.prepare("DELETE FROM currencies WHERE code = ?").run(code)
}

// Countries
export interface Country {
  id: string
  code: string
  name: string
  is_default: boolean
  is_active: boolean
  created_at: string
  updated_at: string
  business_id: string | null
}

export function getCountryByCode(code: string, businessId?: string | null): Country | undefined {
  if (businessId) {
    return db.prepare("SELECT * FROM countries WHERE code = ? AND business_id = ?").get(code, businessId) as Country | undefined
  }
  return db.prepare("SELECT * FROM countries WHERE code = ?").get(code) as Country | undefined
}

export function getCountries(includeInactive: boolean = false, businessId?: string | null): Country[] {
  let query = "SELECT * FROM countries"
  const conditions: string[] = []
  const params: any[] = []
  
  if (!includeInactive) {
    conditions.push("is_active = 1")
  }
  
  if (businessId) {
    conditions.push("business_id = ?")
    params.push(businessId)
  }
  
  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ")
  }
  
  query += " ORDER BY name"
  
  return db.prepare(query).all(...params) as Country[]
}

export function createCountry(code: string, name: string, businessId?: string | null): Country {
  const id = randomUUID()
  db.prepare("INSERT OR IGNORE INTO countries (id, code, name, is_active, business_id) VALUES (?, ?, ?, 1, ?)").run(
    id,
    code.toUpperCase(), 
    name.trim(), 
    businessId || null
  )
  const result = getCountryByCode(code.toUpperCase(), businessId)
  if (result) return result
  return {
    id,
    code: code.toUpperCase(),
    name: name.trim(),
    is_active: true,
    is_default: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    business_id: businessId || null
  }
}

export function updateCountry(code: string, name: string): Country | undefined {
  db.prepare("UPDATE countries SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE code = ?").run(
    name.trim(), 
    code
  )
  return getCountryByCode(code)
}

export function toggleCountry(code: string): Country | undefined {
  const country = getCountryByCode(code)
  if (country) {
    db.prepare("UPDATE countries SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE code = ?").run(!country.is_active ? 1 : 0, code)
    return getCountryByCode(code)
  }
  return undefined
}

export function deleteCountry(code: string): void {
  const country = getCountryByCode(code)
  if (country && country.is_default) {
    throw new Error("Cannot delete the default country")
  }
  db.prepare("DELETE FROM countries WHERE code = ?").run(code)
}

export function setDefaultCountry(code: string, businessId?: string): Country | undefined {
  const country = getCountryByCode(code)
  if (!country) return undefined
  
  // Use the country's business_id if not provided
  const targetBusinessId = businessId || country.business_id
  
  // Remove default from all countries within the same business scope
  if (targetBusinessId) {
    db.prepare("UPDATE countries SET is_default = 0, updated_at = CURRENT_TIMESTAMP WHERE business_id = ?").run(targetBusinessId)
  } else {
    db.prepare("UPDATE countries SET is_default = 0, updated_at = CURRENT_TIMESTAMP WHERE business_id IS NULL").run()
  }
  
  // Set new default for the target country
  db.prepare("UPDATE countries SET is_default = 1, updated_at = CURRENT_TIMESTAMP WHERE code = ?").run(code)
  return getCountryByCode(code)
}

export function getDefaultCountry(businessId?: string | null): Country | undefined {
  let query = "SELECT * FROM countries WHERE is_default = 1"
  const params: any[] = []
  
  if (businessId) {
    query += " AND business_id = ?"
    params.push(businessId)
  }
  
  return db.prepare(query).get(...params) as Country | undefined
}

// Tax Rates
export interface TaxRate {
  id: string
  name: string
  rate: number
  description: string | null
  country: string
  is_default: boolean
  is_active: boolean
  created_at: string
  updated_at: string
  business_id: string | null
}

export function getTaxRates(includeInactive: boolean = false, businessId?: string | null): TaxRate[] {
  let query = "SELECT * FROM tax_rates"
  const conditions: string[] = []
  const params: any[] = []
  
  if (!includeInactive) {
    conditions.push("is_active = 1")
  }
  
  if (businessId) {
    // Only get tax rates for this specific business
    conditions.push("business_id = ?")
    params.push(businessId)
  } else {
    // If no businessId specified, get all tax rates (both global and business-specific)
    // This is typically for admin purposes
  }
  
  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ")
  }
  
  query += " ORDER BY name"
  
  return db.prepare(query).all(...params) as TaxRate[]
}

export function getTaxRateById(id: string): TaxRate | undefined {
  return db.prepare("SELECT * FROM tax_rates WHERE id = ?").get(id) as TaxRate | undefined
}

export function createTaxRate(id: string, name: string, rate: number, country: string = "CZ", description?: string, businessId?: string | null): TaxRate {
  // If this is the first tax rate or explicitly set as default, make it default
  const existingTaxRates = getTaxRates(true, businessId)
  const shouldBeDefault = existingTaxRates.length === 0 || !existingTaxRates.some(t => t.is_default)
  
  db.prepare("INSERT INTO tax_rates (id, name, rate, country, description, is_default, business_id) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    id, 
    name.trim(), 
    rate, 
    country, 
    description?.trim() || null, 
    shouldBeDefault ? 1 : 0,
    businessId || null
  )
  return getTaxRateById(id)!
}

export function updateTaxRate(id: string, name: string, rate: number, country: string = "CZ", description?: string): TaxRate | undefined {
  db.prepare("UPDATE tax_rates SET name = ?, rate = ?, country = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(
    name.trim(), 
    rate, 
    country, 
    description?.trim() || null, 
    id
  )
  return getTaxRateById(id)
}

export function toggleTaxRate(id: string): TaxRate | undefined {
  const taxRate = getTaxRateById(id)
  if (taxRate) {
    // Don't allow deactivating the default tax rate
    if (taxRate.is_default && taxRate.is_active) {
      return taxRate
    }
    db.prepare("UPDATE tax_rates SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(!taxRate.is_active ? 1 : 0, id)
    return getTaxRateById(id)
  }
  return undefined
}

export function setDefaultTaxRate(id: string, businessId?: string): TaxRate | undefined {
  const taxRate = getTaxRateById(id)
  if (!taxRate) return undefined
  
  // Use the tax rate's business_id if not provided
  const targetBusinessId = businessId || taxRate.business_id
  
  // Use a transaction to ensure atomicity
  const tx = db.transaction(() => {
    // Remove default from all tax rates within the same business scope
    if (targetBusinessId) {
      // Business-specific: remove default from all tax rates for this business
      db.prepare("UPDATE tax_rates SET is_default = 0, updated_at = CURRENT_TIMESTAMP WHERE business_id = ?").run(targetBusinessId)
    } else {
      // Global: remove default from all global tax rates
      db.prepare("UPDATE tax_rates SET is_default = 0, updated_at = CURRENT_TIMESTAMP WHERE business_id IS NULL").run()
    }
    // Set new default
    db.prepare("UPDATE tax_rates SET is_default = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(id)
  })
  
  tx()
  return getTaxRateById(id)
}

export function deleteTaxRate(id: string): void {
  // Don't allow deleting the default tax rate
  const taxRate = getTaxRateById(id)
  if (taxRate && taxRate.is_default) {
    throw new Error("Cannot delete the default tax rate")
  }
  db.prepare("DELETE FROM tax_rates WHERE id = ?").run(id)
}

// Client types and functions
export type Client = {
  id: string
  name: string
  company_name: string | null
  email: string | null
  phone: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string | null
  identification_number: string | null
  vat_number: string | null
  notes: string | null
  is_favorite: number
  status: "active" | "inactive" | "blocked" | "archived"
  created_at: string
  updated_at: string
  archived_at: string | null
  inactive_at: string | null
  blocked_at: string | null
  business_id: string
  tier_id: string | null
  image_path: string | null
  thumbnail_path: string | null
}

// Tier types and functions
export type Tier = {
  id: string
  name: string
  discount_percentage: number | null
  description: string | null
  is_default: boolean
  sort_order: number
  is_active: number
  created_at: string
  updated_at: string
  business_id: string
}

export function getTiers(businessId: string): Tier[] {
  return db.prepare(`
    SELECT * FROM tiers 
    WHERE business_id = ? 
    ORDER BY sort_order ASC, name ASC
  `).all(businessId) as Tier[]
}

export function getNextTierSortOrder(businessId: string): number {
  const result = db.prepare(`
    SELECT MAX(sort_order) as max_order FROM tiers WHERE business_id = ?
  `).get(businessId) as { max_order: number | null }
  return (result?.max_order ?? 0) + 1
}

export function getDefaultTier(businessId: string): Tier | undefined {
  return db.prepare(`
    SELECT * FROM tiers WHERE business_id = ? AND is_default = 1
  `).get(businessId) as Tier | undefined
}

export function getStandardTier(businessId: string): Tier | undefined {
  return db.prepare(`
    SELECT * FROM tiers WHERE business_id = ? AND name = 'Standard'
  `).get(businessId) as Tier | undefined
}

export function createTier(data: {
  name: string
  discount_percentage?: number | null
  description?: string | null
  is_default?: boolean
  sort_order?: number
  business_id: string
}): Tier {
  console.log("createTier called with data:", data)
  
  const id = randomUUID()
  const now = new Date().toISOString()
  
  // Auto-increment sort_order if not provided
  const sortOrder = data.sort_order !== undefined ? data.sort_order : getNextTierSortOrder(data.business_id)
  
  const stmt = db.prepare(`
    INSERT INTO tiers (
      id, name, discount_percentage, description, is_default, sort_order,
      created_at, updated_at, business_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  
  const result = stmt.run(
    id,
    data.name.trim(),
    data.discount_percentage || null,
    data.description?.trim() || null,
    data.is_default ? 1 : 0, // Convert boolean to integer
    sortOrder,
    now,
    now,
    data.business_id
  )
  
  console.log("Database insert result:", result)
  
  const tier = getTierById(id)
  console.log("Retrieved tier after creation:", tier)
  
  return tier!
}

export function getTierById(id: string): Tier | undefined {
  return db.prepare("SELECT * FROM tiers WHERE id = ?").get(id) as Tier | undefined
}

export function updateTier(id: string, data: {
  name?: string
  discount_percentage?: number | null
  description?: string | null
  is_default?: boolean
  sort_order?: number
}): Tier | undefined {
  const tier = getTierById(id)
  if (!tier) return undefined
  
  db.prepare(`
    UPDATE tiers SET 
      name = ?, discount_percentage = ?, description = ?, 
      is_default = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(
    data.name !== undefined ? data.name.trim() : tier.name,
    data.discount_percentage !== undefined ? data.discount_percentage : tier.discount_percentage,
    data.description !== undefined ? (data.description?.trim() || null) : tier.description,
    data.is_default !== undefined ? data.is_default : tier.is_default,
    data.sort_order !== undefined ? data.sort_order : tier.sort_order,
    id
  )
  return getTierById(id)
}

export function deleteTier(id: string): void {
  db.prepare("DELETE FROM tiers WHERE id = ?").run(id)
}

export function setDefaultTier(tierId: string, businessId: string): void {
  // First, unset all tiers as default for this business
  db.prepare("UPDATE tiers SET is_default = 0, updated_at = CURRENT_TIMESTAMP WHERE business_id = ?").run(businessId)
  // Then set the specified tier as default
  db.prepare("UPDATE tiers SET is_default = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND business_id = ?").run(tierId, businessId)
}

export function updateTierSortOrder(tierId: string, sortOrder: number): Tier | undefined {
  db.prepare("UPDATE tiers SET sort_order = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(sortOrder, tierId)
  return getTierById(tierId)
}

export function toggleTierActive(tierId: string): Tier | undefined {
  const tier = getTierById(tierId)
  if (!tier) return undefined
  
  const newStatus = tier.is_active ? 0 : 1
  db.prepare("UPDATE tiers SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(newStatus, tierId)
  return getTierById(tierId)
}

export function getClients(includeArchived: boolean = false, businessId?: string | null): (Client & { tier_name?: string | null; tier_discount_percentage?: number | null })[] {
  let query = `
    SELECT c.*, t.name as tier_name, t.discount_percentage as tier_discount_percentage
    FROM clients c
    LEFT JOIN tiers t ON c.tier_id = t.id
  `
  const conditions: string[] = []
  const params: any[] = []
  
  if (!includeArchived) {
    conditions.push("c.archived_at IS NULL")
  }
  
  if (businessId) {
    conditions.push("c.business_id = ?")
    params.push(businessId)
  }
  
  if (conditions.length > 0) {
    query += " WHERE " + conditions.join(" AND ")
  }
  
  query += " ORDER BY c.name"
  
  return db.prepare(query).all(...params) as (Client & { tier_name?: string | null; tier_discount_percentage?: number | null })[]
}

export function getClientById(id: string): Client | undefined {
  return db.prepare("SELECT * FROM clients WHERE id = ?").get(id) as Client | undefined
}

export function createClient(data: {
  id: string
  name: string
  company_name?: string | null
  email?: string | null
  phone?: string | null
  address_line?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country?: string | null
  identification_number?: string | null
  vat_number?: string | null
  notes?: string | null
  is_favorite?: boolean
  status?: "active" | "inactive" | "blocked" | "archived"
  business_id: string
  tier_id?: string | null
}): Client {
  // If no tier_id provided, try to get the default tier or Standard tier
  let tierId = data.tier_id
  if (!tierId) {
    const defaultTier = getDefaultTier(data.business_id)
    if (defaultTier) {
      tierId = defaultTier.id
    } else {
      const standardTier = getStandardTier(data.business_id)
      if (standardTier) {
        tierId = standardTier.id
      }
    }
  }

  db.prepare(`
    INSERT INTO clients (
      id, name, company_name, email, phone, address_line, city, state, 
      postal_code, country, identification_number, vat_number, notes, is_favorite, status, business_id, tier_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    data.id,
    data.name.trim(),
    data.company_name?.trim() || null,
    data.email?.trim() || null,
    data.phone?.trim() || null,
    data.address_line?.trim() || null,
    data.city?.trim() || null,
    data.state?.trim() || null,
    data.postal_code?.trim() || null,
    data.country?.trim() || null,
    data.identification_number?.trim() || null,
    data.vat_number?.trim() || null,
    data.notes?.trim() || null,
    data.is_favorite ? 1 : 0,
    data.status || "active",
    data.business_id,
    tierId || null
  )
  return getClientById(data.id)!
}

export function updateClient(id: string, data: {
  name?: string
  company_name?: string | null
  email?: string | null
  phone?: string | null
  address_line?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country?: string | null
  identification_number?: string | null
  vat_number?: string | null
  notes?: string | null
  is_favorite?: boolean
  status?: "active" | "inactive" | "blocked" | "archived"
  tier_id?: string | null
  image_path?: string | null
  thumbnail_path?: string | null
}): Client | undefined {
  const client = getClientById(id)
  if (!client) return undefined
  
  // Handle status timestamp updates
  let archived_at = client.archived_at
  let inactive_at = client.inactive_at
  let blocked_at = client.blocked_at
  let status = client.status
  
  if (data.status && data.status !== client.status) {
    // Reset all status timestamps when changing status
    archived_at = null
    inactive_at = null
    blocked_at = null
    
    // Set the appropriate timestamp based on new status
    switch (data.status) {
      case "archived":
        archived_at = new Date().toISOString()
        break
      case "inactive":
        inactive_at = new Date().toISOString()
        break
      case "blocked":
        blocked_at = new Date().toISOString()
        break
      case "active":
        // All timestamps remain null for active status
        break
    }
    status = data.status
  }
  
  db.prepare(`
    UPDATE clients SET 
      name = ?, company_name = ?, email = ?, phone = ?, address_line = ?, 
      city = ?, state = ?, postal_code = ?, country = ?, 
      identification_number = ?, vat_number = ?, notes = ?, is_favorite = ?, 
      status = ?, archived_at = ?, inactive_at = ?, blocked_at = ?, tier_id = ?,
      image_path = ?, thumbnail_path = ?,
      updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(
    data.name !== undefined ? data.name.trim() : client.name,
    data.company_name !== undefined ? (data.company_name?.trim() || null) : client.company_name,
    data.email !== undefined ? (data.email?.trim() || null) : client.email,
    data.phone !== undefined ? (data.phone?.trim() || null) : client.phone,
    data.address_line !== undefined ? (data.address_line?.trim() || null) : client.address_line,
    data.city !== undefined ? (data.city?.trim() || null) : client.city,
    data.state !== undefined ? (data.state?.trim() || null) : client.state,
    data.postal_code !== undefined ? (data.postal_code?.trim() || null) : client.postal_code,
    data.country !== undefined ? (data.country?.trim() || null) : client.country,
    data.identification_number !== undefined ? (data.identification_number?.trim() || null) : client.identification_number,
    data.vat_number !== undefined ? (data.vat_number?.trim() || null) : client.vat_number,
    data.notes !== undefined ? (data.notes?.trim() || null) : client.notes,
    data.is_favorite !== undefined ? (data.is_favorite ? 1 : 0) : client.is_favorite,
    status,
    archived_at,
    inactive_at,
    blocked_at,
    data.tier_id !== undefined ? data.tier_id : client.tier_id,
    data.image_path !== undefined ? data.image_path : client.image_path,
    data.thumbnail_path !== undefined ? data.thumbnail_path : client.thumbnail_path,
    id
  )
  return getClientById(id)
}

export function archiveClient(id: string): Client | undefined {
  db.prepare(`
    UPDATE clients SET 
      archived_at = CURRENT_TIMESTAMP, 
      inactive_at = NULL, 
      blocked_at = NULL, 
      status = 'archived', 
      updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(id)
  return getClientById(id)
}

export function restoreClient(id: string): Client | undefined {
  db.prepare(`
    UPDATE clients SET 
      archived_at = NULL, 
      inactive_at = NULL, 
      blocked_at = NULL, 
      status = 'active', 
      updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(id)
  return getClientById(id)
}

export function deleteClient(id: string): void {
  db.prepare("DELETE FROM clients WHERE id = ?").run(id)
}

// ============================================
// UNITS
// ============================================
const ensureUnitsTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS units (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      name TEXT NOT NULL,
      abbreviation TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
      UNIQUE(business_id, abbreviation)
    );
    
    CREATE INDEX IF NOT EXISTS idx_units_business_id ON units(business_id);
    CREATE INDEX IF NOT EXISTS idx_units_business_active ON units(business_id, is_active);
  `)
}

ensureUnitsTable()

export type Unit = {
  id: string
  business_id: string
  name: string
  abbreviation: string
  is_active: number
  created_at: string
  updated_at: string
}

export function getUnits(businessId: string, includeInactive: boolean = false): Unit[] {
  let query = "SELECT * FROM units WHERE business_id = ?"
  const params: any[] = [businessId]
  
  if (!includeInactive) {
    query += " AND is_active = 1"
  }
  
  query += " ORDER BY name"
  return db.prepare(query).all(...params) as Unit[]
}

export function getUnitById(id: string): Unit | undefined {
  return db.prepare("SELECT * FROM units WHERE id = ?").get(id) as Unit | undefined
}

export function createUnit(data: {
  name: string
  abbreviation: string
  business_id: string
}): Unit {
  const id = randomUUID()
  db.prepare(`
    INSERT INTO units (id, business_id, name, abbreviation)
    VALUES (?, ?, ?, ?)
  `).run(id, data.business_id, data.name.trim(), data.abbreviation.trim())
  return getUnitById(id)!
}

export function updateUnit(id: string, data: {
  name?: string
  abbreviation?: string
}): Unit | undefined {
  const unit = getUnitById(id)
  if (!unit) return undefined
  
  db.prepare(`
    UPDATE units SET 
      name = ?, 
      abbreviation = ?, 
      updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(
    data.name !== undefined ? data.name.trim() : unit.name,
    data.abbreviation !== undefined ? data.abbreviation.trim() : unit.abbreviation,
    id
  )
  return getUnitById(id)
}

export function toggleUnit(id: string): Unit | undefined {
  const unit = getUnitById(id)
  if (!unit) return undefined
  
  db.prepare("UPDATE units SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
    .run(unit.is_active ? 0 : 1, id)
  return getUnitById(id)
}

export function deleteUnit(id: string): void {
  db.prepare("DELETE FROM units WHERE id = ?").run(id)
}

// ============================================
// PRODUCT CATEGORIES
// ============================================
const ensureProductCategoriesTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS product_categories (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      parent_id TEXT,
      name TEXT NOT NULL,
      description TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK(is_active IN (0,1)),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES product_categories(id) ON DELETE SET NULL,
      UNIQUE(business_id, name, parent_id)
    );
    
    CREATE INDEX IF NOT EXISTS idx_product_categories_business_id ON product_categories(business_id);
    CREATE INDEX IF NOT EXISTS idx_product_categories_parent_id ON product_categories(parent_id);
    CREATE INDEX IF NOT EXISTS idx_product_categories_business_active ON product_categories(business_id, is_active);
  `)
}

ensureProductCategoriesTable()

export type ProductCategory = {
  id: string
  business_id: string
  parent_id: string | null
  name: string
  description: string | null
  sort_order: number
  is_active: number
  created_at: string
  updated_at: string
}

export function getProductCategories(businessId: string, includeInactive: boolean = false): ProductCategory[] {
  let query = "SELECT * FROM product_categories WHERE business_id = ?"
  const params: any[] = [businessId]
  
  if (!includeInactive) {
    query += " AND is_active = 1"
  }
  
  query += " ORDER BY sort_order, name"
  return db.prepare(query).all(...params) as ProductCategory[]
}

export function getProductCategoryById(id: string): ProductCategory | undefined {
  return db.prepare("SELECT * FROM product_categories WHERE id = ?").get(id) as ProductCategory | undefined
}

export function getNextCategorySortOrder(businessId: string): number {
  const result = db.prepare(`
    SELECT MAX(sort_order) as max_order FROM product_categories WHERE business_id = ?
  `).get(businessId) as { max_order: number | null }
  return (result.max_order ?? 0) + 1
}

export function createProductCategory(data: {
  name: string
  description?: string | null
  parent_id?: string | null
  sort_order?: number
  business_id: string
}): ProductCategory {
  const id = randomUUID()
  // Auto-increment sort_order if not provided
  const sortOrder = data.sort_order !== undefined ? data.sort_order : getNextCategorySortOrder(data.business_id)
  
  db.prepare(`
    INSERT INTO product_categories (id, business_id, parent_id, name, description, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    id, 
    data.business_id, 
    data.parent_id || null, 
    data.name.trim(), 
    data.description?.trim() || null,
    sortOrder
  )
  return getProductCategoryById(id)!
}

export function updateProductCategory(id: string, data: {
  name?: string
  description?: string | null
  parent_id?: string | null
  sort_order?: number
}): ProductCategory | undefined {
  const category = getProductCategoryById(id)
  if (!category) return undefined
  
  db.prepare(`
    UPDATE product_categories SET 
      name = ?, 
      description = ?, 
      parent_id = ?,
      sort_order = ?,
      updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(
    data.name !== undefined ? data.name.trim() : category.name,
    data.description !== undefined ? (data.description?.trim() || null) : category.description,
    data.parent_id !== undefined ? data.parent_id : category.parent_id,
    data.sort_order !== undefined ? data.sort_order : category.sort_order,
    id
  )
  return getProductCategoryById(id)
}

export function toggleProductCategory(id: string): ProductCategory | undefined {
  const category = getProductCategoryById(id)
  if (!category) return undefined
  
  db.prepare("UPDATE product_categories SET is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
    .run(category.is_active ? 0 : 1, id)
  return getProductCategoryById(id)
}

export function deleteProductCategory(id: string): void {
  db.prepare("DELETE FROM product_categories WHERE id = ?").run(id)
}

// ============================================
// PRODUCTS
// ============================================
const ensureProductsTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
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
    
    CREATE UNIQUE INDEX IF NOT EXISTS idx_products_business_name ON products(business_id, name);
    CREATE INDEX IF NOT EXISTS idx_products_business_type ON products(business_id, type);
    CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_products_business_active ON products(business_id, is_active);
    CREATE INDEX IF NOT EXISTS idx_products_inventory ON products(business_id, track_inventory, stock_on_hand);
    CREATE INDEX IF NOT EXISTS idx_products_tax_rate_id ON products(tax_rate_id);
  `)
  
  // Create partial unique index for SKU (allows multiple NULLs)
  try {
    db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_products_business_sku ON products(business_id, sku) WHERE sku IS NOT NULL`)
  } catch (e) {
    // Index might already exist
  }
  
  // Add image_path column if it doesn't exist
  ensureColumn("products", "image_path", "TEXT")
  
  // Add archived_at and archived_by columns for better archive tracking
  ensureColumn("products", "archived_at", "TEXT")
  ensureColumn("products", "archived_by", "TEXT")

  // Low stock alert columns
  ensureColumn("products", "low_stock_threshold", "REAL")
  ensureColumn("products", "low_stock_enabled", "INTEGER NOT NULL DEFAULT 1")
  ensureColumn("products", "reorder_quantity", "REAL")

  // Reorder point / suggested orders columns
  ensureColumn("products", "reorder_enabled", "INTEGER NOT NULL DEFAULT 0")
  ensureColumn("products", "reorder_point", "REAL NOT NULL DEFAULT 0")
  ensureColumn("products", "reorder_target", "REAL NOT NULL DEFAULT 0")
  
  // Note: The CHECK constraint migration requires manual execution
  // See: /scripts/migrate-product-constraint.sql
  
  // Migrate legacy 'product'/'products' types to 'physical'
  try {
    const migrated = db.prepare("UPDATE products SET type = 'physical' WHERE type IN ('product', 'products')").run()
    if (migrated.changes > 0) {
      console.log(`Migrated ${migrated.changes} products from legacy type to 'physical'`)
    }
  } catch (e) {
    // Migration might fail if already done or no matching rows
  }
}

ensureProductsTable()

// Check if database supports 'physical' type
export function checkPhysicalTypeSupport(): boolean {
  try {
    db.prepare("SELECT COUNT(*) FROM products WHERE type = 'physical' LIMIT 1").get()
    return true
  } catch (e: any) {
    if (e.message && e.message.includes('CHECK constraint failed')) {
      return false
    }
    return true // Other errors mean constraint is probably fine
  }
}

export type Product = {
  id: string
  business_id: string
  type: 'physical' | 'product' | 'service' | 'digital' | 'fee'
  name: string
  description: string | null
  sku: string | null
  category_id: string | null
  unit_id: string | null
  default_unit_price: number
  currency_code: string
  cost_price: number | null
  tax_rate_id: string | null
  track_inventory: number
  stock_on_hand: number
  file_path: string | null
  image_path: string | null
  is_active: number
  is_bundle: number
  archived_at: string | null
  archived_by: string | null
  low_stock_threshold: number | null
  low_stock_enabled: number
  reorder_quantity: number | null
  created_at: string
  updated_at: string
}

export type ProductWithRelations = Product & {
  category_name?: string | null
  parent_category_name?: string | null
  unit_name?: string | null
  unit_abbreviation?: string | null
  tax_rate_name?: string | null
  tax_rate?: number | null
  thumbnail_path?: string | null
  bundle_component_count?: number
}

export function getProducts(
  businessId: string, 
  options: {
    includeInactive?: boolean
    type?: 'physical' | 'product' | 'service' | 'digital' | 'fee'
    categoryId?: string
    search?: string
  } = {}
): ProductWithRelations[] {
  let query = `
    SELECT 
      p.*,
      pc.name as category_name,
      parent_cat.name as parent_category_name,
      u.name as unit_name,
      u.abbreviation as unit_abbreviation,
      tr.name as tax_rate_name,
      tr.rate as tax_rate,
      COALESCE(pi.thumbnail_path, p.image_path) as thumbnail_path
    FROM products p
    LEFT JOIN product_categories pc ON p.category_id = pc.id
    LEFT JOIN product_categories parent_cat ON pc.parent_id = parent_cat.id
    LEFT JOIN units u ON p.unit_id = u.id
    LEFT JOIN tax_rates tr ON p.tax_rate_id = tr.id
    LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
    WHERE p.business_id = ?
  `
  const params: any[] = [businessId]
  
  if (!options.includeInactive) {
    query += " AND p.is_active = 1"
  }
  
  if (options.type) {
    query += " AND p.type = ?"
    params.push(options.type)
  }
  
  if (options.categoryId) {
    // Include products from the category AND its subcategories
    query += " AND (p.category_id = ? OR p.category_id IN (SELECT id FROM product_categories WHERE parent_id = ?))"
    params.push(options.categoryId, options.categoryId)
  }
  
  if (options.search) {
    query += " AND (p.name LIKE ? OR p.sku LIKE ? OR p.description LIKE ?)"
    const searchTerm = `%${options.search}%`
    params.push(searchTerm, searchTerm, searchTerm)
  }
  
  query += " ORDER BY p.name"
  return db.prepare(query).all(...params) as ProductWithRelations[]
}

export function getProductById(id: string): ProductWithRelations | undefined {
  return db.prepare(`
    SELECT 
      p.*,
      pc.name as category_name,
      parent_cat.name as parent_category_name,
      u.name as unit_name,
      u.abbreviation as unit_abbreviation,
      tr.name as tax_rate_name,
      tr.rate as tax_rate,
      COALESCE(pi.thumbnail_path, p.image_path) as thumbnail_path
    FROM products p
    LEFT JOIN product_categories pc ON p.category_id = pc.id
    LEFT JOIN product_categories parent_cat ON pc.parent_id = parent_cat.id
    LEFT JOIN units u ON p.unit_id = u.id
    LEFT JOIN tax_rates tr ON p.tax_rate_id = tr.id
    LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
    WHERE p.id = ?
  `).get(id) as ProductWithRelations | undefined
}

export function createProduct(data: {
  business_id: string
  type: 'physical' | 'product' | 'service' | 'digital' | 'fee'
  name: string
  description?: string | null
  sku?: string | null
  category_id?: string | null
  unit_id?: string | null
  default_unit_price?: number
  currency_code?: string
  cost_price?: number | null
  tax_rate_id?: string | null
  track_inventory?: boolean
  stock_on_hand?: number
  location_id?: string | null
  file_path?: string | null
  image_path?: string | null
  userId?: string | null
  low_stock_threshold?: number | null
  low_stock_enabled?: boolean
  reorder_quantity?: number | null
}): ProductWithRelations {
  const id = randomUUID()
  const initialStock = data.stock_on_hand || 0

  db.prepare(`
    INSERT INTO products (
      id, business_id, type, name, description, sku, category_id, unit_id,
      default_unit_price, currency_code, cost_price, tax_rate_id,
      track_inventory, stock_on_hand, file_path, image_path,
      low_stock_threshold, low_stock_enabled, reorder_quantity
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    data.business_id,
    data.type,
    data.name.trim(),
    data.description?.trim() || null,
    data.sku?.trim() || null,
    data.category_id || null,
    data.unit_id || null,
    data.default_unit_price || 0,
    data.currency_code || 'CZK',
    data.cost_price ?? null,
    data.tax_rate_id || null,
    data.track_inventory ? 1 : 0,
    0, // stock_on_hand starts at 0; initial stock applied via inventory movement
    data.file_path || null,
    data.image_path || null,
    data.low_stock_threshold ?? null,
    data.low_stock_enabled !== undefined ? (data.low_stock_enabled ? 1 : 0) : 1,
    data.reorder_quantity ?? null
  )

  // If tracked physical product with initial stock, create a receive movement
  if (data.track_inventory && (data.type === 'physical' || data.type === 'product') && initialStock > 0) {
    // Use user-selected location, or fall back to the default location
    const loc = data.location_id
      ? (getStorageLocationById(data.location_id) || ensureDefaultLocation(data.business_id))
      : ensureDefaultLocation(data.business_id)
    applyMovementReceive(data.business_id, id, loc.id, initialStock, {
      reason: 'initial_stock',
      sourceType: 'receive',
      notes: 'Initial stock on product creation',
      userId: data.userId || undefined,
    })
  }

  return getProductById(id)!
}

export function updateProduct(id: string, data: {
  type?: 'physical' | 'product' | 'service' | 'digital' | 'fee'
  name?: string
  description?: string | null
  sku?: string | null
  category_id?: string | null
  unit_id?: string | null
  default_unit_price?: number
  currency_code?: string
  cost_price?: number | null
  tax_rate_id?: string | null
  track_inventory?: boolean
  stock_on_hand?: number
  file_path?: string | null
  image_path?: string | null
  low_stock_threshold?: number | null
  low_stock_enabled?: boolean
  reorder_quantity?: number | null
}): ProductWithRelations | undefined {
  const product = getProductById(id)
  if (!product) return undefined
  
  db.prepare(`
    UPDATE products SET 
      type = ?,
      name = ?,
      description = ?,
      sku = ?,
      category_id = ?,
      unit_id = ?,
      default_unit_price = ?,
      currency_code = ?,
      cost_price = ?,
      tax_rate_id = ?,
      track_inventory = ?,
      stock_on_hand = ?,
      file_path = ?,
      image_path = ?,
      low_stock_threshold = ?,
      low_stock_enabled = ?,
      reorder_quantity = ?,
      updated_at = CURRENT_TIMESTAMP 
    WHERE id = ?
  `).run(
    data.type !== undefined ? data.type : product.type,
    data.name !== undefined ? data.name.trim() : product.name,
    data.description !== undefined ? (data.description?.trim() || null) : product.description,
    data.sku !== undefined ? (data.sku?.trim() || null) : product.sku,
    data.category_id !== undefined ? data.category_id : product.category_id,
    data.unit_id !== undefined ? data.unit_id : product.unit_id,
    data.default_unit_price !== undefined ? data.default_unit_price : product.default_unit_price,
    data.currency_code !== undefined ? data.currency_code : product.currency_code,
    data.cost_price !== undefined ? data.cost_price : product.cost_price,
    data.tax_rate_id !== undefined ? data.tax_rate_id : product.tax_rate_id,
    data.track_inventory !== undefined ? (data.track_inventory ? 1 : 0) : product.track_inventory,
    data.stock_on_hand !== undefined ? data.stock_on_hand : product.stock_on_hand,
    data.file_path !== undefined ? data.file_path : product.file_path,
    data.image_path !== undefined ? data.image_path : product.image_path,
    data.low_stock_threshold !== undefined ? data.low_stock_threshold : product.low_stock_threshold,
    data.low_stock_enabled !== undefined ? (data.low_stock_enabled ? 1 : 0) : product.low_stock_enabled,
    data.reorder_quantity !== undefined ? data.reorder_quantity : product.reorder_quantity,
    id
  )
  return getProductById(id)
}

export function toggleProduct(id: string, userId?: string | null): ProductWithRelations | undefined {
  const product = getProductById(id)
  if (!product) return undefined
  
  const newIsActive = product.is_active ? 0 : 1
  if (newIsActive === 0) {
    // Archiving - set archived_at and archived_by
    db.prepare("UPDATE products SET is_active = 0, archived_at = CURRENT_TIMESTAMP, archived_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .run(userId || null, id)
  } else {
    // Restoring - clear archived_at and archived_by
    db.prepare("UPDATE products SET is_active = 1, archived_at = NULL, archived_by = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .run(id)
  }
  return getProductById(id)
}

export function deleteProduct(id: string): void {
  db.prepare("DELETE FROM products WHERE id = ?").run(id)
}

export function updateProductStock(id: string, quantity: number): ProductWithRelations | undefined {
  db.prepare("UPDATE products SET stock_on_hand = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
    .run(quantity, id)
  return getProductById(id)
}

// ─── Low Stock Alerts ───────────────────────────────────────────────

export function getLowStockCount(businessId: string): number {
  const result = db.prepare(`
    SELECT COUNT(*) as count FROM products
    WHERE business_id = ?
      AND is_active = 1
      AND type IN ('physical', 'product')
      AND track_inventory = 1
      AND low_stock_enabled = 1
      AND low_stock_threshold IS NOT NULL
      AND stock_on_hand <= low_stock_threshold
  `).get(businessId) as { count: number }
  return result.count
}

export function getOutOfStockCount(businessId: string): number {
  const result = db.prepare(`
    SELECT COUNT(*) as count FROM products
    WHERE business_id = ?
      AND is_active = 1
      AND type IN ('physical', 'product')
      AND track_inventory = 1
      AND stock_on_hand <= 0
  `).get(businessId) as { count: number }
  return result.count
}

export function getLowStockProducts(businessId: string): (ProductWithRelations & { is_low_stock: number })[] {
  return db.prepare(`
    SELECT 
      p.*,
      pc.name as category_name,
      parent_cat.name as parent_category_name,
      u.name as unit_name,
      u.abbreviation as unit_abbreviation,
      tr.name as tax_rate_name,
      tr.rate as tax_rate,
      COALESCE(pi.thumbnail_path, p.image_path) as thumbnail_path,
      CASE WHEN p.low_stock_enabled = 1
        AND p.low_stock_threshold IS NOT NULL
        AND p.stock_on_hand <= p.low_stock_threshold
        THEN 1 ELSE 0 END as is_low_stock
    FROM products p
    LEFT JOIN product_categories pc ON p.category_id = pc.id
    LEFT JOIN product_categories parent_cat ON pc.parent_id = parent_cat.id
    LEFT JOIN units u ON p.unit_id = u.id
    LEFT JOIN tax_rates tr ON p.tax_rate_id = tr.id
    LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
    WHERE p.business_id = ?
      AND p.is_active = 1
      AND p.type IN ('physical', 'product')
      AND p.track_inventory = 1
      AND p.low_stock_enabled = 1
      AND p.low_stock_threshold IS NOT NULL
      AND p.stock_on_hand <= p.low_stock_threshold
    ORDER BY (p.stock_on_hand - p.low_stock_threshold) ASC, p.name
  `).all(businessId) as (ProductWithRelations & { is_low_stock: number })[]
}

export function updateProductThreshold(id: string, data: {
  low_stock_threshold: number | null
  low_stock_enabled?: boolean
  reorder_quantity?: number | null
}): ProductWithRelations | undefined {
  const product = getProductById(id)
  if (!product) return undefined
  db.prepare(`
    UPDATE products SET
      low_stock_threshold = ?,
      low_stock_enabled = ?,
      reorder_quantity = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    data.low_stock_threshold,
    data.low_stock_enabled !== undefined ? (data.low_stock_enabled ? 1 : 0) : product.low_stock_enabled,
    data.reorder_quantity !== undefined ? data.reorder_quantity : product.reorder_quantity,
    id
  )
  return getProductById(id)
}

export function getProductCountByCategory(categoryId: string): number {
  const result = db.prepare("SELECT COUNT(*) as count FROM products WHERE category_id = ?").get(categoryId) as { count: number }
  return result.count
}

export function getProductCountByUnit(unitId: string): number {
  const result = db.prepare("SELECT COUNT(*) as count FROM products WHERE unit_id = ?").get(unitId) as { count: number }
  return result.count
}

// ==================== PRODUCT IMAGES ====================

const ensureProductImagesTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS product_images (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      business_id TEXT NOT NULL,
      image_path TEXT NOT NULL,
      thumbnail_path TEXT NOT NULL,
      alt_text TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_cover INTEGER NOT NULL DEFAULT 0 CHECK(is_cover IN (0,1)),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON product_images(product_id);
    CREATE INDEX IF NOT EXISTS idx_product_images_business_id ON product_images(business_id);
    CREATE INDEX IF NOT EXISTS idx_product_images_is_cover ON product_images(is_cover);
    CREATE INDEX IF NOT EXISTS idx_product_images_sort_order ON product_images(sort_order);
  `)
}

ensureProductImagesTable()

export type ProductImage = {
  id: string
  product_id: string
  business_id: string
  image_path: string
  thumbnail_path: string
  alt_text: string | null
  sort_order: number
  is_cover: number
  created_at: string
}

export function getProductImages(productId: string): ProductImage[] {
  return db
    .prepare("SELECT * FROM product_images WHERE product_id = ? ORDER BY is_cover DESC, sort_order ASC, created_at ASC")
    .all(productId) as ProductImage[]
}

export function getProductCoverImage(productId: string): ProductImage | undefined {
  return db
    .prepare("SELECT * FROM product_images WHERE product_id = ? AND is_cover = 1 LIMIT 1")
    .get(productId) as ProductImage | undefined
}

export function getProductImageById(imageId: string): ProductImage | undefined {
  return db
    .prepare("SELECT * FROM product_images WHERE id = ?")
    .get(imageId) as ProductImage | undefined
}

export function createProductImage(data: {
  productId: string
  businessId: string
  imagePath: string
  thumbnailPath: string
  altText?: string
  sortOrder?: number
  isCover?: boolean
}): ProductImage {
  const id = randomUUID()
  
  // If this is set as cover, unset any existing cover
  if (data.isCover) {
    db.prepare("UPDATE product_images SET is_cover = 0 WHERE product_id = ?").run(data.productId)
  }
  
  // Get next sort order if not specified
  const sortOrder = data.sortOrder ?? getNextProductImageSortOrder(data.productId)
  
  db.prepare(`
    INSERT INTO product_images (
      id, product_id, business_id, image_path, thumbnail_path, alt_text, sort_order, is_cover
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    data.productId,
    data.businessId,
    data.imagePath,
    data.thumbnailPath,
    data.altText || null,
    sortOrder,
    data.isCover ? 1 : 0
  )
  
  return getProductImageById(id)!
}

export function getNextProductImageSortOrder(productId: string): number {
  const result = db.prepare("SELECT MAX(sort_order) as max_order FROM product_images WHERE product_id = ?").get(productId) as { max_order: number | null }
  return (result.max_order ?? -1) + 1
}

export function setProductImageAsCover(imageId: string): ProductImage | undefined {
  const image = getProductImageById(imageId)
  if (!image) return undefined
  
  // Unset all covers for this product
  db.prepare("UPDATE product_images SET is_cover = 0 WHERE product_id = ?").run(image.product_id)
  
  // Set this image as cover
  db.prepare("UPDATE product_images SET is_cover = 1 WHERE id = ?").run(imageId)
  
  return getProductImageById(imageId)
}

export function updateProductImage(imageId: string, data: {
  altText?: string
  sortOrder?: number
}): ProductImage | undefined {
  const image = getProductImageById(imageId)
  if (!image) return undefined
  
  db.prepare(`
    UPDATE product_images SET
      alt_text = ?,
      sort_order = ?
    WHERE id = ?
  `).run(
    data.altText !== undefined ? data.altText : image.alt_text,
    data.sortOrder !== undefined ? data.sortOrder : image.sort_order,
    imageId
  )
  
  return getProductImageById(imageId)
}

export function deleteProductImage(imageId: string): { productId: string; wascover: boolean } | undefined {
  const image = getProductImageById(imageId)
  if (!image) return undefined
  
  const wasCover = image.is_cover === 1
  const productId = image.product_id
  
  db.prepare("DELETE FROM product_images WHERE id = ?").run(imageId)
  
  // If deleted image was cover, set next image as cover
  if (wasCover) {
    const nextImage = db.prepare("SELECT id FROM product_images WHERE product_id = ? ORDER BY sort_order ASC LIMIT 1").get(productId) as { id: string } | undefined
    if (nextImage) {
      db.prepare("UPDATE product_images SET is_cover = 1 WHERE id = ?").run(nextImage.id)
    }
  }
  
  return { productId, wascover: wasCover }
}

export function deleteAllProductImages(productId: string): ProductImage[] {
  const images = getProductImages(productId)
  db.prepare("DELETE FROM product_images WHERE product_id = ?").run(productId)
  return images
}

export function reorderProductImages(productId: string, imageIds: string[]): void {
  const tx = db.transaction(() => {
    imageIds.forEach((imageId, index) => {
      db.prepare("UPDATE product_images SET sort_order = ? WHERE id = ? AND product_id = ?").run(index, imageId, productId)
    })
  })
  tx()
}

// Migration function: Move existing product.image_path to product_images table
export function migrateProductImagesToNewTable(): number {
  let migratedCount = 0
  
  const productsWithImages = db.prepare(`
    SELECT id, business_id, image_path FROM products 
    WHERE image_path IS NOT NULL AND image_path != ''
  `).all() as { id: string; business_id: string; image_path: string }[]
  
  for (const product of productsWithImages) {
    // Check if already migrated
    const existing = db.prepare("SELECT id FROM product_images WHERE product_id = ? AND image_path = ?").get(product.id, product.image_path)
    if (existing) continue
    
    // Derive thumbnail path from image path
    const thumbnailPath = product.image_path.replace(/(\.[^.]+)$/, "-thumb$1")
    
    createProductImage({
      productId: product.id,
      businessId: product.business_id,
      imagePath: product.image_path,
      thumbnailPath: thumbnailPath,
      isCover: true,
      sortOrder: 0
    })
    
    migratedCount++
  }
  
  if (migratedCount > 0) {
    console.log(`Migrated ${migratedCount} product images to product_images table`)
  }
  
  return migratedCount
}

// Run migration on startup
migrateProductImagesToNewTable()

// ==================== PRODUCT NOTES ====================

const ensureProductNotesTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS product_notes (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      business_id TEXT NOT NULL,
      note TEXT NOT NULL,
      created_by TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_product_notes_product_id ON product_notes(product_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_product_notes_business_id ON product_notes(business_id);
  `)
}

ensureProductNotesTable()

export type ProductNote = {
  id: string
  product_id: string
  business_id: string
  note: string
  created_by: string | null
  created_at: string
  updated_at: string
}

export type ProductNoteWithUser = ProductNote & {
  user_name?: string | null
  user_email?: string | null
}

export function getProductNotes(productId: string): ProductNoteWithUser[] {
  return db.prepare(`
    SELECT pn.*, u.name as user_name, u.email as user_email
    FROM product_notes pn
    LEFT JOIN users u ON pn.created_by = u.id
    WHERE pn.product_id = ?
    ORDER BY pn.created_at DESC
  `).all(productId) as ProductNoteWithUser[]
}

export function getProductNoteById(noteId: string): ProductNoteWithUser | undefined {
  return db.prepare(`
    SELECT pn.*, u.name as user_name, u.email as user_email
    FROM product_notes pn
    LEFT JOIN users u ON pn.created_by = u.id
    WHERE pn.id = ?
  `).get(noteId) as ProductNoteWithUser | undefined
}

export function createProductNote(data: {
  productId: string
  businessId: string
  note: string
  createdBy?: string | null
}): ProductNote {
  const id = randomUUID()
  db.prepare(`
    INSERT INTO product_notes (id, product_id, business_id, note, created_by)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, data.productId, data.businessId, data.note.trim(), data.createdBy || null)
  return getProductNoteById(id)!
}

export function updateProductNote(noteId: string, note: string): ProductNote | undefined {
  const existing = getProductNoteById(noteId)
  if (!existing) return undefined
  
  db.prepare(`
    UPDATE product_notes SET note = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `).run(note.trim(), noteId)
  return getProductNoteById(noteId)
}

export function deleteProductNote(noteId: string): boolean {
  const result = db.prepare("DELETE FROM product_notes WHERE id = ?").run(noteId)
  return result.changes > 0
}

// ==================== PRODUCT PRICE HISTORY ====================

const ensureProductPriceHistoryTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS product_price_history (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      business_id TEXT NOT NULL,
      price REAL NOT NULL,
      currency_code TEXT NOT NULL,
      cost_price REAL,
      tax_rate_id TEXT,
      effective_from TEXT DEFAULT CURRENT_TIMESTAMP,
      created_by TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (tax_rate_id) REFERENCES tax_rates(id) ON DELETE SET NULL,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_product_price_history_product_id ON product_price_history(product_id, effective_from DESC);
    CREATE INDEX IF NOT EXISTS idx_product_price_history_business_id ON product_price_history(business_id);
  `)
}

ensureProductPriceHistoryTable()

export type ProductPriceHistory = {
  id: string
  product_id: string
  business_id: string
  price: number
  currency_code: string
  cost_price: number | null
  tax_rate_id: string | null
  effective_from: string
  created_by: string | null
  created_at: string
}

export type ProductPriceHistoryWithUser = ProductPriceHistory & {
  user_name?: string | null
  user_email?: string | null
  tax_rate_name?: string | null
  tax_rate?: number | null
}

export function getProductPriceHistory(productId: string): ProductPriceHistoryWithUser[] {
  return db.prepare(`
    SELECT pph.*, u.name as user_name, u.email as user_email, tr.name as tax_rate_name, tr.rate as tax_rate
    FROM product_price_history pph
    LEFT JOIN users u ON pph.created_by = u.id
    LEFT JOIN tax_rates tr ON pph.tax_rate_id = tr.id
    WHERE pph.product_id = ?
    ORDER BY pph.effective_from DESC
  `).all(productId) as ProductPriceHistoryWithUser[]
}

export function getLatestProductPrice(productId: string): ProductPriceHistory | undefined {
  return db.prepare(`
    SELECT * FROM product_price_history WHERE product_id = ? ORDER BY effective_from DESC LIMIT 1
  `).get(productId) as ProductPriceHistory | undefined
}

export function createProductPriceHistory(data: {
  productId: string
  businessId: string
  price: number
  currencyCode: string
  costPrice?: number | null
  taxRateId?: string | null
  createdBy?: string | null
  effectiveFrom?: string
}): ProductPriceHistory {
  const id = randomUUID()
  db.prepare(`
    INSERT INTO product_price_history (id, product_id, business_id, price, currency_code, cost_price, tax_rate_id, created_by, effective_from)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))
  `).run(id, data.productId, data.businessId, data.price, data.currencyCode, data.costPrice ?? null, data.taxRateId ?? null, data.createdBy ?? null, data.effectiveFrom ?? null)
  return db.prepare("SELECT * FROM product_price_history WHERE id = ?").get(id) as ProductPriceHistory
}

export function recordPriceChangeIfNeeded(
  productId: string,
  businessId: string,
  newPrice: number,
  currencyCode: string,
  costPrice: number | null,
  taxRateId: string | null,
  userId: string | null
): boolean {
  const latest = getLatestProductPrice(productId)
  if (latest && latest.price === newPrice && latest.cost_price === costPrice && latest.currency_code === currencyCode) {
    return false
  }
  createProductPriceHistory({
    productId,
    businessId,
    price: newPrice,
    currencyCode,
    costPrice,
    taxRateId,
    createdBy: userId
  })
  return true
}

// ─── User Preferences ───────────────────────────────────────────────

const ensureUserPreferencesTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_preferences (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      business_id TEXT,
      page_key TEXT NOT NULL,
      view_mode TEXT DEFAULT 'table',
      page_size INTEGER DEFAULT 20,
      column_visibility TEXT DEFAULT '{}',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, business_id, page_key),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON user_preferences(user_id);
    CREATE INDEX IF NOT EXISTS idx_user_preferences_lookup ON user_preferences(user_id, business_id, page_key);
  `)
}

ensureUserPreferencesTable()

export type UserPreference = {
  id: string
  user_id: string
  business_id: string | null
  page_key: string
  view_mode: string
  page_size: number
  column_visibility: string
  created_at: string
  updated_at: string
}

export function getUserPreferences(userId: string, businessId?: string | null): UserPreference[] {
  if (businessId) {
    return db.prepare(
      "SELECT * FROM user_preferences WHERE user_id = ? AND (business_id = ? OR business_id IS NULL)"
    ).all(userId, businessId) as UserPreference[]
  }
  return db.prepare(
    "SELECT * FROM user_preferences WHERE user_id = ?"
  ).all(userId) as UserPreference[]
}

export function getUserPreference(userId: string, pageKey: string, businessId?: string | null): UserPreference | undefined {
  if (businessId) {
    return db.prepare(
      "SELECT * FROM user_preferences WHERE user_id = ? AND page_key = ? AND business_id = ?"
    ).get(userId, pageKey, businessId) as UserPreference | undefined
  }
  return db.prepare(
    "SELECT * FROM user_preferences WHERE user_id = ? AND page_key = ? AND business_id IS NULL"
  ).get(userId, pageKey) as UserPreference | undefined
}

export function upsertUserPreference(data: {
  userId: string
  businessId?: string | null
  pageKey: string
  viewMode?: string
  pageSize?: number
  columnVisibility?: Record<string, boolean>
}): UserPreference {
  const existing = getUserPreference(data.userId, data.pageKey, data.businessId)
  const now = new Date().toISOString()

  if (existing) {
    const updates: string[] = []
    const params: any[] = []

    if (data.viewMode !== undefined) {
      updates.push("view_mode = ?")
      params.push(data.viewMode)
    }
    if (data.pageSize !== undefined) {
      updates.push("page_size = ?")
      params.push(data.pageSize)
    }
    if (data.columnVisibility !== undefined) {
      updates.push("column_visibility = ?")
      params.push(JSON.stringify(data.columnVisibility))
    }

    if (updates.length > 0) {
      updates.push("updated_at = ?")
      params.push(now)
      params.push(existing.id)
      db.prepare(`UPDATE user_preferences SET ${updates.join(", ")} WHERE id = ?`).run(...params)
    }

    return db.prepare("SELECT * FROM user_preferences WHERE id = ?").get(existing.id) as UserPreference
  }

  const id = randomUUID()
  db.prepare(`
    INSERT INTO user_preferences (id, user_id, business_id, page_key, view_mode, page_size, column_visibility, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    data.userId,
    data.businessId || null,
    data.pageKey,
    data.viewMode || "table",
    data.pageSize || 20,
    data.columnVisibility ? JSON.stringify(data.columnVisibility) : "{}",
    now,
    now
  )

  return db.prepare("SELECT * FROM user_preferences WHERE id = ?").get(id) as UserPreference
}

export function deleteUserPreference(id: string): void {
  db.prepare("DELETE FROM user_preferences WHERE id = ?").run(id)
}

export function deleteUserPreferenceByPageKey(userId: string, businessId: string | null | undefined, pageKey: string): void {
  if (businessId) {
    db.prepare("DELETE FROM user_preferences WHERE user_id = ? AND business_id = ? AND page_key = ?").run(userId, businessId, pageKey)
  } else {
    db.prepare("DELETE FROM user_preferences WHERE user_id = ? AND page_key = ?").run(userId, pageKey)
  }
}

export function resetUserPreferences(userId: string, businessId?: string | null): void {
  if (businessId) {
    db.prepare("DELETE FROM user_preferences WHERE user_id = ? AND business_id = ?").run(userId, businessId)
  } else {
    db.prepare("DELETE FROM user_preferences WHERE user_id = ?").run(userId)
  }
}

// ─── Notifications ──────────────────────────────────────────────────

const ensureNotificationsTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      business_id TEXT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT,
      action_url TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      min_role TEXT NOT NULL DEFAULT 'employee',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at);
  `)
  // Migration: add min_role column if missing
  ensureColumn("notifications", "min_role", "TEXT NOT NULL DEFAULT 'employee'")
  // Migration: add source_user_id for tracking who triggered the notification
  ensureColumn("notifications", "source_user_id", "TEXT")
  ensureColumn("notifications", "data_json", "TEXT")
}

ensureNotificationsTable()

export type Notification = {
  id: string
  user_id: string
  business_id: string | null
  type: string
  title: string
  message: string | null
  action_url: string | null
  is_read: number
  created_at: string
  source_user_id: string | null
  data_json: string | null
}

export type NotificationType =
  | "invoice_created"
  | "invoice_paid"
  | "invoice_overdue"
  | "invoice_sent"
  | "invoice_cancelled"
  | "payment_received"
  | "client_added"
  | "user_added"
  | "user_updated"
  | "status_changed"
  | "system"

export function createNotification(data: {
  userId: string
  businessId?: string | null
  type: string
  title: string
  message?: string | null
  actionUrl?: string | null
  minRole?: string
  sourceUserId?: string | null
}): Notification {
  const id = randomUUID()
  db.prepare(`
    INSERT INTO notifications (id, user_id, business_id, type, title, message, action_url, min_role, source_user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    data.userId,
    data.businessId || null,
    data.type,
    data.title,
    data.message || null,
    data.actionUrl || null,
    data.minRole || "employee",
    data.sourceUserId || null
  )
  return db.prepare("SELECT * FROM notifications WHERE id = ?").get(id) as Notification
}

export function getNotifications(
  userId: string,
  businessId?: string | null,
  options?: { limit?: number; offset?: number; unreadOnly?: boolean; search?: string; type?: string }
): { notifications: Notification[]; total: number; unread: number } {
  const limit = options?.limit ?? 20
  const offset = options?.offset ?? 0
  const unreadOnly = options?.unreadOnly ?? false

  const conditions = ["user_id = ?"]
  const params: (string | number)[] = [userId]

  if (businessId) {
    conditions.push("(business_id = ? OR business_id IS NULL)")
    params.push(businessId)
  }

  if (unreadOnly) {
    conditions.push("is_read = 0")
  }

  if (options?.search) {
    conditions.push("(title LIKE ? OR message LIKE ?)")
    const q = `%${options.search}%`
    params.push(q, q)
  }

  if (options?.type) {
    conditions.push("type = ?")
    params.push(options.type)
  }

  const where = conditions.join(" AND ")

  const notifications = db.prepare(`
    SELECT n.*, su.name as source_user_name, su.email as source_user_email,
           su.profile_image as source_user_image, su.thumbnail_path as source_user_thumbnail
    FROM notifications n
    LEFT JOIN users su ON su.id = n.source_user_id
    WHERE ${where.replace(/\b(user_id|business_id|is_read|title|message|type|created_at)\b/g, 'n.$1')}
    ORDER BY datetime(n.created_at) DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset) as (Notification & { source_user_name: string | null; source_user_email: string | null; source_user_image: string | null; source_user_thumbnail: string | null })[]

  const totalRow = db.prepare(`
    SELECT COUNT(*) as count FROM notifications WHERE ${where}
  `).get(...params) as { count: number }

  // Always count unread regardless of filter
  const unreadConditions = ["user_id = ?", "is_read = 0"]
  const unreadParams: (string | number)[] = [userId]
  if (businessId) {
    unreadConditions.push("(business_id = ? OR business_id IS NULL)")
    unreadParams.push(businessId)
  }
  const unreadRow = db.prepare(`
    SELECT COUNT(*) as count FROM notifications WHERE ${unreadConditions.join(" AND ")}
  `).get(...unreadParams) as { count: number }

  return {
    notifications,
    total: totalRow.count,
    unread: unreadRow.count,
  }
}

export function markNotificationRead(notificationId: string, userId: string): void {
  db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?").run(notificationId, userId)
}

export function markNotificationsBatchRead(ids: string[], userId: string): void {
  if (ids.length === 0) return
  const placeholders = ids.map(() => "?").join(",")
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE id IN (${placeholders}) AND user_id = ?`).run(...ids, userId)
}

export function markAllNotificationsRead(userId: string, businessId?: string | null): void {
  if (businessId) {
    db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND (business_id = ? OR business_id IS NULL) AND is_read = 0").run(userId, businessId)
  } else {
    db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0").run(userId)
  }
}

export function deleteNotification(notificationId: string, userId: string): void {
  db.prepare("DELETE FROM notifications WHERE id = ? AND user_id = ?").run(notificationId, userId)
}

export function deleteOldNotifications(daysOld = 30): void {
  db.prepare("DELETE FROM notifications WHERE datetime(created_at) < datetime('now', ?)").run(`-${daysOld} days`)
}

// ─── Notification Preferences ───────────────────────────────────────

const ensureNotificationPreferencesTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS notification_preferences (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      business_id TEXT,
      invoice_updates INTEGER NOT NULL DEFAULT 1,
      payment_updates INTEGER NOT NULL DEFAULT 1,
      team_activity INTEGER NOT NULL DEFAULT 1,
      system_announcements INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_notif_prefs_user_biz ON notification_preferences(user_id, business_id);
  `)
}

ensureNotificationPreferencesTable()

export type NotificationPreferences = {
  invoice_updates: boolean
  payment_updates: boolean
  team_activity: boolean
  system_announcements: boolean
}

const NOTIFICATION_PREF_DEFAULTS: NotificationPreferences = {
  invoice_updates: true,
  payment_updates: true,
  team_activity: true,
  system_announcements: true,
}

export function getNotificationPreferences(userId: string, businessId?: string | null): NotificationPreferences {
  const row = db.prepare(
    `SELECT invoice_updates, payment_updates, team_activity, system_announcements
     FROM notification_preferences WHERE user_id = ? AND (business_id = ? OR business_id IS NULL)
     ORDER BY business_id DESC LIMIT 1`
  ).get(userId, businessId ?? null) as { invoice_updates: number; payment_updates: number; team_activity: number; system_announcements: number } | undefined

  if (!row) return { ...NOTIFICATION_PREF_DEFAULTS }

  return {
    invoice_updates: !!row.invoice_updates,
    payment_updates: !!row.payment_updates,
    team_activity: !!row.team_activity,
    system_announcements: !!row.system_announcements,
  }
}

export function upsertNotificationPreferences(
  userId: string,
  businessId: string | null,
  prefs: Partial<NotificationPreferences>
): NotificationPreferences {
  const current = getNotificationPreferences(userId, businessId)
  const merged = { ...current, ...prefs }

  const existing = db.prepare(
    `SELECT id FROM notification_preferences WHERE user_id = ? AND business_id IS ?`
  ).get(userId, businessId ?? null) as { id: string } | undefined

  if (existing) {
    db.prepare(
      `UPDATE notification_preferences
       SET invoice_updates = ?, payment_updates = ?, team_activity = ?, system_announcements = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(merged.invoice_updates ? 1 : 0, merged.payment_updates ? 1 : 0, merged.team_activity ? 1 : 0, merged.system_announcements ? 1 : 0, existing.id)
  } else {
    db.prepare(
      `INSERT INTO notification_preferences (id, user_id, business_id, invoice_updates, payment_updates, team_activity, system_announcements)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(randomUUID(), userId, businessId ?? null, merged.invoice_updates ? 1 : 0, merged.payment_updates ? 1 : 0, merged.team_activity ? 1 : 0, merged.system_announcements ? 1 : 0)
  }

  return merged
}

/** Check if a user has a specific notification type enabled */
function isNotificationTypeEnabled(userId: string, businessId: string | null, type: string): boolean {
  const prefs = getNotificationPreferences(userId, businessId)
  const key = type as keyof NotificationPreferences
  if (key in prefs) return prefs[key]
  return true // unknown types are enabled by default
}

// Role hierarchy: employee < admin < owner
const ROLE_LEVEL: Record<string, number> = { employee: 0, admin: 1, owner: 2 }

/**
 * Create notifications for users in a business whose role meets the minRole threshold.
 * minRole defaults to 'employee' (everyone). Use 'admin' or 'owner' to restrict.
 * Respects each user's notification preferences — skips creation if the type is disabled.
 */
export function notifyBusinessUsers(data: {
  businessId: string
  excludeUserId?: string
  type: string
  title: string
  message?: string | null
  actionUrl?: string | null
  minRole?: string
  sourceUserId?: string | null
}): void {
  const minLevel = ROLE_LEVEL[data.minRole || "employee"] ?? 0

  const users = db.prepare(`
    SELECT ub.user_id, ub.role FROM user_businesses ub WHERE ub.business_id = ?
  `).all(data.businessId) as { user_id: string; role: string }[]

  for (const u of users) {
    if (data.excludeUserId && u.user_id === data.excludeUserId) continue
    const userLevel = ROLE_LEVEL[u.role] ?? 0
    if (userLevel < minLevel) continue
    // Check user's notification preferences
    if (!isNotificationTypeEnabled(u.user_id, data.businessId, data.type)) continue
    createNotification({
      userId: u.user_id,
      businessId: data.businessId,
      type: data.type,
      title: data.title,
      message: data.message,
      actionUrl: data.actionUrl,
      minRole: data.minRole,
      sourceUserId: data.sourceUserId || null,
    })
  }
}

// ─── SMTP Configuration ──────────────────────────────────────────────

const ensureSmtpConfigTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS smtp_config (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      host TEXT NOT NULL DEFAULT '',
      port TEXT NOT NULL DEFAULT '587',
      encryption TEXT NOT NULL DEFAULT 'tls',
      username TEXT NOT NULL DEFAULT '',
      password TEXT NOT NULL DEFAULT '',
      from_email TEXT NOT NULL DEFAULT '',
      from_name TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_smtp_config_biz ON smtp_config(business_id);
  `)
}

ensureSmtpConfigTable()

export type SmtpConfig = {
  host: string
  port: string
  encryption: "none" | "tls" | "ssl"
  username: string
  password: string
  fromEmail: string
  fromName: string
  enabled: boolean
}

const DEFAULT_SMTP: SmtpConfig = {
  host: "",
  port: "587",
  encryption: "tls",
  username: "",
  password: "",
  fromEmail: "",
  fromName: "",
  enabled: false,
}

export function getSmtpConfig(businessId: string): SmtpConfig {
  const row = db.prepare(
    `SELECT host, port, encryption, username, password, from_email, from_name, enabled
     FROM smtp_config WHERE business_id = ?`
  ).get(businessId) as { host: string; port: string; encryption: string; username: string; password: string; from_email: string; from_name: string; enabled: number } | undefined

  if (!row) return { ...DEFAULT_SMTP }

  return {
    host: row.host,
    port: row.port,
    encryption: row.encryption as SmtpConfig["encryption"],
    username: row.username,
    password: row.password,
    fromEmail: row.from_email,
    fromName: row.from_name,
    enabled: !!row.enabled,
  }
}

export function upsertSmtpConfig(businessId: string, config: Partial<SmtpConfig>): SmtpConfig {
  const current = getSmtpConfig(businessId)
  const merged = { ...current, ...config }

  const existing = db.prepare(
    `SELECT id FROM smtp_config WHERE business_id = ?`
  ).get(businessId) as { id: string } | undefined

  if (existing) {
    db.prepare(
      `UPDATE smtp_config
       SET host = ?, port = ?, encryption = ?, username = ?, password = ?, from_email = ?, from_name = ?, enabled = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(merged.host, merged.port, merged.encryption, merged.username, merged.password, merged.fromEmail, merged.fromName, merged.enabled ? 1 : 0, existing.id)
  } else {
    db.prepare(
      `INSERT INTO smtp_config (id, business_id, host, port, encryption, username, password, from_email, from_name, enabled)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(randomUUID(), businessId, merged.host, merged.port, merged.encryption, merged.username, merged.password, merged.fromEmail, merged.fromName, merged.enabled ? 1 : 0)
  }

  return merged
}

// ─── Email Notification Preferences ──────────────────────────────────

const ensureEmailNotificationPreferencesTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS email_notification_preferences (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      business_id TEXT,
      invoice_reminders INTEGER NOT NULL DEFAULT 1,
      payment_confirmations INTEGER NOT NULL DEFAULT 1,
      overdue_alerts INTEGER NOT NULL DEFAULT 1,
      weekly_summary INTEGER NOT NULL DEFAULT 0,
      new_client_added INTEGER NOT NULL DEFAULT 0,
      team_changes INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_email_notif_prefs_user_biz ON email_notification_preferences(user_id, business_id);
  `)
}

ensureEmailNotificationPreferencesTable()

export type EmailNotificationPreferences = {
  invoice_reminders: boolean
  payment_confirmations: boolean
  overdue_alerts: boolean
  weekly_summary: boolean
  new_client_added: boolean
  team_changes: boolean
}

const EMAIL_NOTIFICATION_PREF_DEFAULTS: EmailNotificationPreferences = {
  invoice_reminders: true,
  payment_confirmations: true,
  overdue_alerts: true,
  weekly_summary: false,
  new_client_added: false,
  team_changes: false,
}

export function getEmailNotificationPreferences(userId: string, businessId?: string | null): EmailNotificationPreferences {
  const row = db.prepare(
    `SELECT invoice_reminders, payment_confirmations, overdue_alerts, weekly_summary, new_client_added, team_changes
     FROM email_notification_preferences WHERE user_id = ? AND (business_id = ? OR business_id IS NULL)
     ORDER BY business_id DESC LIMIT 1`
  ).get(userId, businessId ?? null) as Record<string, number> | undefined

  if (!row) return { ...EMAIL_NOTIFICATION_PREF_DEFAULTS }

  return {
    invoice_reminders: !!row.invoice_reminders,
    payment_confirmations: !!row.payment_confirmations,
    overdue_alerts: !!row.overdue_alerts,
    weekly_summary: !!row.weekly_summary,
    new_client_added: !!row.new_client_added,
    team_changes: !!row.team_changes,
  }
}

export function upsertEmailNotificationPreferences(
  userId: string,
  businessId: string | null,
  prefs: Partial<EmailNotificationPreferences>
): EmailNotificationPreferences {
  const current = getEmailNotificationPreferences(userId, businessId)
  const merged = { ...current, ...prefs }

  const existing = db.prepare(
    `SELECT id FROM email_notification_preferences WHERE user_id = ? AND business_id IS ?`
  ).get(userId, businessId ?? null) as { id: string } | undefined

  if (existing) {
    db.prepare(
      `UPDATE email_notification_preferences
       SET invoice_reminders = ?, payment_confirmations = ?, overdue_alerts = ?, weekly_summary = ?, new_client_added = ?, team_changes = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(merged.invoice_reminders ? 1 : 0, merged.payment_confirmations ? 1 : 0, merged.overdue_alerts ? 1 : 0, merged.weekly_summary ? 1 : 0, merged.new_client_added ? 1 : 0, merged.team_changes ? 1 : 0, existing.id)
  } else {
    db.prepare(
      `INSERT INTO email_notification_preferences (id, user_id, business_id, invoice_reminders, payment_confirmations, overdue_alerts, weekly_summary, new_client_added, team_changes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(randomUUID(), userId, businessId ?? null, merged.invoice_reminders ? 1 : 0, merged.payment_confirmations ? 1 : 0, merged.overdue_alerts ? 1 : 0, merged.weekly_summary ? 1 : 0, merged.new_client_added ? 1 : 0, merged.team_changes ? 1 : 0)
  }

  return merged
}

// ╔══════════════════════════════════════════════════════════════════════╗
// ║  INVENTORY MANAGEMENT — Storage Locations, Balances, Movements     ║
// ╚══════════════════════════════════════════════════════════════════════╝

// ─── Storage Location types & CRUD ──────────────────────────────────

export interface StorageLocation {
  id: string
  business_id: string
  name: string
  code: string | null
  parent_id: string | null
  is_active: number
  created_at: string
  updated_at: string
}

const DEFAULT_LOCATION_NAME = "Main Stock"

export function getStorageLocations(businessId: string, includeInactive = false): StorageLocation[] {
  if (includeInactive) {
    return db.prepare("SELECT * FROM storage_locations WHERE business_id = ? ORDER BY name").all(businessId) as StorageLocation[]
  }
  return db.prepare("SELECT * FROM storage_locations WHERE business_id = ? AND is_active = 1 ORDER BY name").all(businessId) as StorageLocation[]
}

export function getStorageLocationById(id: string): StorageLocation | undefined {
  return db.prepare("SELECT * FROM storage_locations WHERE id = ?").get(id) as StorageLocation | undefined
}

export function createStorageLocation(data: {
  business_id: string
  name: string
  code?: string | null
  parent_id?: string | null
}): StorageLocation {
  const id = randomUUID()
  db.prepare(`
    INSERT INTO storage_locations (id, business_id, name, code, parent_id)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, data.business_id, data.name.trim(), data.code?.trim() || null, data.parent_id || null)
  return getStorageLocationById(id)!
}

export function updateStorageLocation(id: string, data: {
  name?: string
  code?: string | null
  parent_id?: string | null
  is_active?: boolean
}): StorageLocation | undefined {
  const loc = getStorageLocationById(id)
  if (!loc) return undefined

  db.prepare(`
    UPDATE storage_locations SET
      name = ?, code = ?, parent_id = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(
    data.name !== undefined ? data.name.trim() : loc.name,
    data.code !== undefined ? (data.code?.trim() || null) : loc.code,
    data.parent_id !== undefined ? (data.parent_id || null) : loc.parent_id,
    data.is_active !== undefined ? (data.is_active ? 1 : 0) : loc.is_active,
    id
  )
  return getStorageLocationById(id)
}

export function getLocationInventoryCounts(businessId: string): { location_id: string; product_count: number; total_quantity: number }[] {
  return db.prepare(`
    SELECT ib.location_id,
           COUNT(DISTINCT ib.product_id) as product_count,
           COALESCE(SUM(ib.quantity), 0) as total_quantity
    FROM inventory_balances ib
    JOIN storage_locations sl ON sl.id = ib.location_id
    JOIN products p ON p.id = ib.product_id
    WHERE sl.business_id = ?
      AND ib.quantity != 0
      AND p.type = 'physical'
      AND p.track_inventory = 1
      AND p.is_active = 1
      AND p.archived_at IS NULL
    GROUP BY ib.location_id
  `).all(businessId) as { location_id: string; product_count: number; total_quantity: number }[]
}

export function deleteStorageLocation(id: string): boolean {
  // Prevent deleting a location that still holds stock
  const hasStock = db.prepare(
    "SELECT COUNT(*) as count FROM inventory_balances WHERE location_id = ? AND quantity != 0"
  ).get(id) as { count: number }
  if (hasStock.count > 0) return false

  db.prepare("DELETE FROM storage_locations WHERE id = ?").run(id)
  return true
}

/**
 * Ensure at least one storage location exists for the business.
 * Returns the first (oldest) location if one already exists, otherwise creates "Main Stock".
 * Safe to call multiple times — idempotent.
 */
export function ensureDefaultLocation(businessId: string): StorageLocation {
  const existing = db.prepare(
    "SELECT * FROM storage_locations WHERE business_id = ? ORDER BY created_at ASC LIMIT 1"
  ).get(businessId) as StorageLocation | undefined

  if (existing) return existing

  return createStorageLocation({
    business_id: businessId,
    name: DEFAULT_LOCATION_NAME,
    code: "MAIN",
  })
}

/**
 * Get the default (first created, active) location for a business.
 * Returns undefined only if no active location exists (should not happen after bootstrap).
 */
export function getDefaultLocation(businessId: string): StorageLocation | undefined {
  return db.prepare(
    "SELECT * FROM storage_locations WHERE business_id = ? AND is_active = 1 ORDER BY created_at ASC LIMIT 1"
  ).get(businessId) as StorageLocation | undefined
}

// ─── Inventory Balances ─────────────────────────────────────────────

export interface InventoryBalance {
  id: string
  business_id: string
  product_id: string
  location_id: string
  quantity: number
  created_at: string
  updated_at: string
}

/**
 * Atomically adjust the balance for a (product, location) pair.
 * Creates the row if it doesn't exist. delta may be negative.
 * NOT exported — always called inside a transaction from movement functions.
 */
function upsertInventoryBalance(businessId: string, productId: string, locationId: string, delta: number): void {
  const existing = db.prepare(
    "SELECT id, quantity FROM inventory_balances WHERE product_id = ? AND location_id = ?"
  ).get(productId, locationId) as { id: string; quantity: number } | undefined

  if (existing) {
    db.prepare(
      "UPDATE inventory_balances SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    ).run(existing.quantity + delta, existing.id)
  } else {
    db.prepare(`
      INSERT INTO inventory_balances (id, business_id, product_id, location_id, quantity)
      VALUES (?, ?, ?, ?, ?)
    `).run(randomUUID(), businessId, productId, locationId, delta)
  }
}

export function getInventoryBalance(productId: string, locationId: string): number {
  const row = db.prepare(
    "SELECT quantity FROM inventory_balances WHERE product_id = ? AND location_id = ?"
  ).get(productId, locationId) as { quantity: number } | undefined
  return row?.quantity ?? 0
}

export function getInventoryBalancesByProduct(productId: string): (InventoryBalance & { location_name: string })[] {
  return db.prepare(`
    SELECT ib.*, sl.name as location_name
    FROM inventory_balances ib
    JOIN storage_locations sl ON sl.id = ib.location_id
    WHERE ib.product_id = ?
    ORDER BY sl.name
  `).all(productId) as (InventoryBalance & { location_name: string })[]
}

export function getInventoryBalancesByLocation(locationId: string): (InventoryBalance & { product_name: string })[] {
  return db.prepare(`
    SELECT ib.*, p.name as product_name
    FROM inventory_balances ib
    JOIN products p ON p.id = ib.product_id
    WHERE ib.location_id = ? AND ib.quantity != 0
    ORDER BY p.name
  `).all(locationId) as (InventoryBalance & { product_name: string })[]
}

export function getInventoryBalancesByBusiness(businessId: string): (InventoryBalance & { product_name: string; location_name: string })[] {
  return db.prepare(`
    SELECT ib.*, p.name as product_name, sl.name as location_name
    FROM inventory_balances ib
    JOIN products p ON p.id = ib.product_id
    JOIN storage_locations sl ON sl.id = ib.location_id
    WHERE ib.business_id = ? AND ib.quantity != 0
    ORDER BY p.name, sl.name
  `).all(businessId) as (InventoryBalance & { product_name: string; location_name: string })[]
}

// ─── Cached total on products ───────────────────────────────────────

/**
 * Recompute products.stock_on_hand from the sum of all inventory_balances.
 * Returns the new total. This keeps the cached column in sync.
 */
export function recomputeProductStockOnHand(productId: string): number {
  const row = db.prepare(
    "SELECT COALESCE(SUM(quantity), 0) as total FROM inventory_balances WHERE product_id = ?"
  ).get(productId) as { total: number }
  db.prepare(
    "UPDATE products SET stock_on_hand = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).run(row.total, productId)
  return row.total
}

// ─── Core Movement Functions ────────────────────────────────────────

export interface MovementOptions {
  reason?: string
  notes?: string
  userId?: string
  invoiceId?: string | null
  invoiceItemId?: string | null
  sourceType?: string
  sourceId?: string
}

/**
 * Receive stock into a location. Creates an 'increase' movement.
 * Wraps balance update + movement insert in a single transaction.
 */
export function applyMovementReceive(
  businessId: string,
  productId: string,
  locationId: string,
  quantity: number,
  opts?: MovementOptions
): InventoryMovement {
  if (quantity <= 0) throw new Error("Receive quantity must be positive")

  const id = randomUUID()
  const reason = opts?.reason || "receive"

  const doWork = db.transaction(() => {
    db.prepare(`
      INSERT INTO inventory_movements (
        id, business_id, product_id, invoice_id, invoice_item_id,
        movement_type, quantity, reason, notes, created_by,
        location_id_from, location_id_to, source_type, source_id
      ) VALUES (?, ?, ?, ?, ?, 'increase', ?, ?, ?, ?, NULL, ?, ?, ?)
    `).run(
      id, businessId, productId,
      opts?.invoiceId || null, opts?.invoiceItemId || null,
      quantity, reason, opts?.notes || null, opts?.userId || null,
      locationId, opts?.sourceType || 'receive', opts?.sourceId || null
    )

    upsertInventoryBalance(businessId, productId, locationId, quantity)
    recomputeProductStockOnHand(productId)
  })

  doWork()
  return db.prepare("SELECT * FROM inventory_movements WHERE id = ?").get(id) as InventoryMovement
}

/**
 * Adjust stock at a location (increase or decrease).
 * quantity > 0 → increase, quantity < 0 → decrease.
 */
export function applyMovementAdjust(
  businessId: string,
  productId: string,
  locationId: string,
  quantity: number,
  opts?: MovementOptions
): InventoryMovement {
  if (quantity === 0) throw new Error("Adjustment quantity must not be zero")

  const id = randomUUID()
  const reason = opts?.reason || "adjustment"
  const isIncrease = quantity > 0
  const absQty = Math.abs(quantity)

  const doWork = db.transaction(() => {
    db.prepare(`
      INSERT INTO inventory_movements (
        id, business_id, product_id, invoice_id, invoice_item_id,
        movement_type, quantity, reason, notes, created_by,
        location_id_from, location_id_to, source_type, source_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, businessId, productId,
      opts?.invoiceId || null, opts?.invoiceItemId || null,
      isIncrease ? 'increase' : 'decrease', absQty,
      reason, opts?.notes || null, opts?.userId || null,
      isIncrease ? null : locationId,
      isIncrease ? locationId : null,
      opts?.sourceType || 'manual', opts?.sourceId || null
    )

    upsertInventoryBalance(businessId, productId, locationId, quantity)
    recomputeProductStockOnHand(productId)
  })

  doWork()
  return db.prepare("SELECT * FROM inventory_movements WHERE id = ?").get(id) as InventoryMovement
}

/**
 * Transfer stock from one location to another.
 * Creates two linked movement rows (decrease + increase) in a single transaction.
 * Validates sufficient stock at source before proceeding.
 */
export function applyMovementTransfer(
  businessId: string,
  productId: string,
  fromLocationId: string,
  toLocationId: string,
  quantity: number,
  opts?: MovementOptions
): { decrease: InventoryMovement; increase: InventoryMovement } {
  if (quantity <= 0) throw new Error("Transfer quantity must be positive")
  if (fromLocationId === toLocationId) throw new Error("Cannot transfer to the same location")

  const sourceBalance = getInventoryBalance(productId, fromLocationId)
  if (sourceBalance < quantity) {
    throw new Error(`Insufficient stock at source location. Available: ${sourceBalance}, requested: ${quantity}`)
  }

  const decreaseId = randomUUID()
  const increaseId = randomUUID()
  const transferId = opts?.sourceId || randomUUID()
  const reason = opts?.reason || "transfer"

  const doWork = db.transaction(() => {
    // Decrease from source
    db.prepare(`
      INSERT INTO inventory_movements (
        id, business_id, product_id, invoice_id, invoice_item_id,
        movement_type, quantity, reason, notes, created_by,
        location_id_from, location_id_to, source_type, source_id
      ) VALUES (?, ?, ?, NULL, NULL, 'decrease', ?, ?, ?, ?, ?, NULL, 'transfer', ?)
    `).run(decreaseId, businessId, productId, quantity, reason, opts?.notes || null, opts?.userId || null, fromLocationId, transferId)

    // Increase at destination
    db.prepare(`
      INSERT INTO inventory_movements (
        id, business_id, product_id, invoice_id, invoice_item_id,
        movement_type, quantity, reason, notes, created_by,
        location_id_from, location_id_to, source_type, source_id
      ) VALUES (?, ?, ?, NULL, NULL, 'increase', ?, ?, ?, ?, NULL, ?, 'transfer', ?)
    `).run(increaseId, businessId, productId, quantity, reason, opts?.notes || null, opts?.userId || null, toLocationId, transferId)

    // Update both balances (total stock_on_hand unchanged for transfers)
    upsertInventoryBalance(businessId, productId, fromLocationId, -quantity)
    upsertInventoryBalance(businessId, productId, toLocationId, quantity)
  })

  doWork()

  return {
    decrease: db.prepare("SELECT * FROM inventory_movements WHERE id = ?").get(decreaseId) as InventoryMovement,
    increase: db.prepare("SELECT * FROM inventory_movements WHERE id = ?").get(increaseId) as InventoryMovement,
  }
}

/**
 * Get movement history for a product, optionally filtered by location.
 */
export function getInventoryMovementHistory(
  productId: string,
  options?: { locationId?: string; limit?: number; offset?: number; sourceType?: string }
): { movements: InventoryMovement[]; total: number } {
  const conditions = ["product_id = ?"]
  const params: (string | number)[] = [productId]

  if (options?.locationId) {
    conditions.push("(location_id_from = ? OR location_id_to = ?)")
    params.push(options.locationId, options.locationId)
  }
  if (options?.sourceType) {
    conditions.push("source_type = ?")
    params.push(options.sourceType)
  }

  const where = conditions.join(" AND ")
  const limit = options?.limit ?? 50
  const offset = options?.offset ?? 0

  const movements = db.prepare(`
    SELECT * FROM inventory_movements WHERE ${where}
    ORDER BY datetime(created_at) DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset) as InventoryMovement[]

  const totalRow = db.prepare(
    `SELECT COUNT(*) as count FROM inventory_movements WHERE ${where}`
  ).get(...params) as { count: number }

  return { movements, total: totalRow.count }
}

// ─── Inventory Receipts (Bulk Receive) ──────────────────────────────

export interface InventoryReceipt {
  id: string
  business_id: string
  location_id: string
  receipt_number: string | null
  supplier_name: string | null
  reference_number: string | null
  notes: string | null
  received_at: string
  status: string
  total_items: number
  total_quantity: number
  created_by: string | null
  created_at: string
}

export interface InventoryReceiptItem {
  id: string
  receipt_id: string
  product_id: string
  quantity: number
  unit_label_snapshot: string | null
  created_at: string
}

export interface BulkReceiveInput {
  businessId: string
  locationId: string
  userId: string
  supplierName?: string
  referenceNumber?: string
  notes?: string
  receivedAt?: string
  items: { productId: string; quantity: number; unitLabel?: string }[]
}

/**
 * Generate next receipt number for a business (R-0001, R-0002, etc.)
 */
function getNextReceiptNumber(businessId: string): string {
  const row = db.prepare(
    "SELECT COUNT(*) as count FROM inventory_receipts WHERE business_id = ?"
  ).get(businessId) as { count: number }
  return `R-${String(row.count + 1).padStart(4, "0")}`
}

/**
 * Create a bulk receive shipment. All-or-nothing transaction:
 * 1. Creates inventory_receipts header
 * 2. Creates inventory_receipt_items rows
 * 3. Creates inventory_movements rows (one per item, reason='receive', source_type='receipt')
 * 4. Updates inventory_balances for each product at the target location
 * 5. Recomputes cached stock_on_hand for each product
 */
export function createBulkReceipt(input: BulkReceiveInput): {
  receipt: InventoryReceipt
  itemCount: number
  totalQuantity: number
} {
  const { businessId, locationId, userId, supplierName, referenceNumber, notes, receivedAt, items } = input

  if (!items.length) throw new Error("No items to receive")

  const validItems = items.filter(i => i.quantity > 0)
  if (!validItems.length) throw new Error("All items must have quantity > 0")

  const receiptId = randomUUID()
  const receiptNumber = getNextReceiptNumber(businessId)
  const totalQuantity = validItems.reduce((sum, i) => sum + i.quantity, 0)

  const doWork = db.transaction(() => {
    // 1. Create receipt header
    db.prepare(`
      INSERT INTO inventory_receipts (
        id, business_id, location_id, receipt_number, supplier_name,
        reference_number, notes, received_at, status, total_items,
        total_quantity, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?)
    `).run(
      receiptId, businessId, locationId, receiptNumber,
      supplierName || null, referenceNumber || null, notes || null,
      receivedAt || new Date().toISOString(),
      validItems.length, totalQuantity, userId
    )

    // 2–5. For each item: receipt_item + movement + balance + recompute
    for (const item of validItems) {
      const itemId = randomUUID()
      const movementId = randomUUID()

      // Receipt item
      db.prepare(`
        INSERT INTO inventory_receipt_items (id, receipt_id, product_id, quantity, unit_label_snapshot)
        VALUES (?, ?, ?, ?, ?)
      `).run(itemId, receiptId, item.productId, item.quantity, item.unitLabel || null)

      // Movement
      db.prepare(`
        INSERT INTO inventory_movements (
          id, business_id, product_id, invoice_id, invoice_item_id,
          movement_type, quantity, reason, notes, created_by,
          location_id_from, location_id_to, source_type, source_id
        ) VALUES (?, ?, ?, NULL, NULL, 'increase', ?, 'receive', ?, ?, NULL, ?, 'receipt', ?)
      `).run(
        movementId, businessId, item.productId,
        item.quantity,
        notes ? `Receipt ${receiptNumber}: ${notes}` : `Receipt ${receiptNumber}`,
        userId,
        locationId, receiptId
      )

      // Balance + cached total
      upsertInventoryBalance(businessId, item.productId, locationId, item.quantity)
      recomputeProductStockOnHand(item.productId)
    }
  })

  doWork()

  const receipt = db.prepare("SELECT * FROM inventory_receipts WHERE id = ?").get(receiptId) as InventoryReceipt
  return { receipt, itemCount: validItems.length, totalQuantity }
}

export interface InventoryReceiptRow extends InventoryReceipt {
  location_name: string
  created_by_name: string | null
  created_by_email: string | null
  created_by_image: string | null
}

export function getInventoryReceipts(businessId: string, limit = 50, offset = 0): { receipts: InventoryReceiptRow[]; total: number } {
  const receipts = db.prepare(`
    SELECT r.*, sl.name as location_name,
           u.name as created_by_name,
           u.email as created_by_email,
           COALESCE(u.thumbnail_path, u.profile_image) as created_by_image
    FROM inventory_receipts r
    LEFT JOIN storage_locations sl ON sl.id = r.location_id
    LEFT JOIN users u ON u.id = r.created_by
    WHERE r.business_id = ?
    ORDER BY r.received_at DESC
    LIMIT ? OFFSET ?
  `).all(businessId, limit, offset) as InventoryReceiptRow[]

  const total = (db.prepare("SELECT COUNT(*) as count FROM inventory_receipts WHERE business_id = ?").get(businessId) as { count: number }).count

  return { receipts, total }
}

export function getInventoryReceiptById(receiptId: string): InventoryReceiptRow | undefined {
  return db.prepare(`
    SELECT r.*, sl.name as location_name,
           u.name as created_by_name,
           u.email as created_by_email,
           COALESCE(u.thumbnail_path, u.profile_image) as created_by_image
    FROM inventory_receipts r
    LEFT JOIN storage_locations sl ON sl.id = r.location_id
    LEFT JOIN users u ON u.id = r.created_by
    WHERE r.id = ?
  `).get(receiptId) as InventoryReceiptRow | undefined
}

/**
 * Delete a receipt and reverse all its stock movements.
 * This decreases balances and recomputes stock_on_hand for each product.
 */
export function deleteInventoryReceipt(receiptId: string, businessId: string): void {
  const receipt = db.prepare("SELECT * FROM inventory_receipts WHERE id = ? AND business_id = ?").get(receiptId, businessId) as InventoryReceipt | undefined
  if (!receipt) throw new Error("Receipt not found")

  const items = db.prepare("SELECT * FROM inventory_receipt_items WHERE receipt_id = ?").all(receiptId) as InventoryReceiptItem[]

  const doWork = db.transaction(() => {
    // Reverse balances for each item
    for (const item of items) {
      upsertInventoryBalance(businessId, item.product_id, receipt.location_id, -item.quantity)
      recomputeProductStockOnHand(item.product_id)
    }

    // Delete related movements
    db.prepare("DELETE FROM inventory_movements WHERE source_type = 'receipt' AND source_id = ?").run(receiptId)

    // Delete items and receipt
    db.prepare("DELETE FROM inventory_receipt_items WHERE receipt_id = ?").run(receiptId)
    db.prepare("DELETE FROM inventory_receipts WHERE id = ?").run(receiptId)
  })

  doWork()
}

/**
 * Archive a receipt (soft-hide from active list, preserves all data and stock).
 */
export function archiveInventoryReceipt(receiptId: string, businessId: string): void {
  const result = db.prepare(
    "UPDATE inventory_receipts SET archived_at = CURRENT_TIMESTAMP, status = 'archived' WHERE id = ? AND business_id = ?"
  ).run(receiptId, businessId)
  if (result.changes === 0) throw new Error("Receipt not found")
}

/**
 * Unarchive a receipt (restore to active list).
 */
export function unarchiveInventoryReceipt(receiptId: string, businessId: string): void {
  const result = db.prepare(
    "UPDATE inventory_receipts SET archived_at = NULL, status = 'completed' WHERE id = ? AND business_id = ?"
  ).run(receiptId, businessId)
  if (result.changes === 0) throw new Error("Receipt not found")
}

export function getInventoryReceiptItems(receiptId: string): (InventoryReceiptItem & { product_name: string; product_sku: string | null; product_image: string | null })[] {
  return db.prepare(`
    SELECT ri.*, p.name as product_name, p.sku as product_sku,
           COALESCE(pi.thumbnail_path, p.image_path) as product_image
    FROM inventory_receipt_items ri
    JOIN products p ON p.id = ri.product_id
    LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
    WHERE ri.receipt_id = ?
    ORDER BY p.name
  `).all(receiptId) as (InventoryReceiptItem & { product_name: string; product_sku: string | null; product_image: string | null })[]
}

// ─── Permission Guards ──────────────────────────────────────────────

export type InventoryAction = 'receive' | 'adjust' | 'transfer' | 'manage_locations' | 'invoice_deduction'

/**
 * Check if a role has permission for a given inventory action.
 * - owner/admin: full access
 * - employee: can trigger invoice-driven deductions; manual ops restricted by default
 */
export function canPerformInventoryAction(role: string, action: InventoryAction): boolean {
  if (role === 'owner' || role === 'admin') return true

  if (role === 'employee') {
    if (action === 'invoice_deduction') return true
    return false
  }

  return false
}

export function requireInventoryPermission(role: string, action: InventoryAction): void {
  if (!canPerformInventoryAction(role, action)) {
    throw new Error(`Insufficient permissions for inventory action: ${action}`)
  }
}

// ─── Bootstrap: backfill inventory_balances for existing tracked products ───

/**
 * One-time migration: for every tracked physical product with stock_on_hand != 0
 * that doesn't yet have an inventory_balance row, create a balance at the
 * business's default location.  Idempotent — safe to call on every startup.
 */
function bootstrapInventoryBalances(): void {
  const businesses = db.prepare(`
    SELECT DISTINCT p.business_id
    FROM products p
    WHERE p.track_inventory = 1
      AND p.type IN ('physical', 'product')
      AND p.stock_on_hand != 0
      AND NOT EXISTS (
        SELECT 1 FROM inventory_balances ib WHERE ib.product_id = p.id
      )
  `).all() as { business_id: string }[]

  for (const { business_id } of businesses) {
    const loc = ensureDefaultLocation(business_id)

    const products = db.prepare(`
      SELECT id, stock_on_hand FROM products
      WHERE business_id = ? AND track_inventory = 1 AND type IN ('physical', 'product') AND stock_on_hand != 0
        AND NOT EXISTS (SELECT 1 FROM inventory_balances ib WHERE ib.product_id = products.id)
    `).all(business_id) as { id: string; stock_on_hand: number }[]

    for (const prod of products) {
      upsertInventoryBalance(business_id, prod.id, loc.id, prod.stock_on_hand)
    }
  }
}

// Run bootstrap on module load (idempotent, only acts on un-migrated data)
bootstrapInventoryBalances()

// ╔══════════════════════════════════════════════════════════════════════╗
// ║  LOW STOCK NOTIFICATION SETTINGS & GENERATION                      ║
// ╚══════════════════════════════════════════════════════════════════════╝

// ─── Business-level notification settings ───────────────────────────

const ensureNotificationSettingsTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS notification_settings (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      low_stock_enabled INTEGER NOT NULL DEFAULT 1,
      low_stock_frequency TEXT NOT NULL DEFAULT 'daily',
      low_stock_min_role TEXT NOT NULL DEFAULT 'admin',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_notification_settings_biz ON notification_settings(business_id);
  `)
}

ensureNotificationSettingsTable()

// Add data retention columns
ensureColumn("notification_settings", "log_retention_months", "TEXT NOT NULL DEFAULT 'never'")
ensureColumn("notification_settings", "movement_retention_months", "TEXT NOT NULL DEFAULT 'never'")
ensureColumn("notification_settings", "last_archive_snapshot", "TEXT")

// ─── Notification events (dedupe / rate-limit) ──────────────────────

const ensureNotificationEventsTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS notification_events (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      type TEXT NOT NULL,
      dedupe_key TEXT NOT NULL,
      product_count INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_notification_events_dedupe ON notification_events(business_id, type, dedupe_key);
  `)
}

ensureNotificationEventsTable()

// Add low_stock_in_app column to notification_preferences if missing
ensureColumn("notification_preferences", "low_stock_in_app", "INTEGER NOT NULL DEFAULT 1")

// Add data_json column to notifications if missing
ensureColumn("notifications", "data_json", "TEXT")

// ─── Stock Takes ──────────────────────────────────────────────────
const ensureStockTakesTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS stock_takes (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      location_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'in_progress' CHECK(status IN ('in_progress','posted','canceled')),
      reference TEXT,
      notes TEXT,
      started_at TEXT DEFAULT CURRENT_TIMESTAMP,
      posted_at TEXT,
      created_by TEXT,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      archived_at TEXT,
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE,
      FOREIGN KEY (location_id) REFERENCES storage_locations(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
    );
    CREATE INDEX IF NOT EXISTS idx_stock_takes_biz_date ON stock_takes(business_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_stock_takes_loc_status ON stock_takes(location_id, status);
  `)
}

const ensureStockTakeItemsTable = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS stock_take_items (
      id TEXT PRIMARY KEY,
      stock_take_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      expected_qty REAL NOT NULL DEFAULT 0,
      counted_qty REAL,
      discrepancy_qty REAL NOT NULL DEFAULT 0,
      unit_label TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (stock_take_id) REFERENCES stock_takes(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_sti_take_product ON stock_take_items(stock_take_id, product_id);
    CREATE INDEX IF NOT EXISTS idx_sti_stock_take ON stock_take_items(stock_take_id);
    CREATE INDEX IF NOT EXISTS idx_sti_product ON stock_take_items(product_id);
  `)
}

ensureStockTakesTable()
ensureStockTakeItemsTable()
ensureColumn('stock_takes', 'posted_by', 'TEXT')
ensureColumn('stock_takes', 'recount_of', 'TEXT')
ensureColumn('stock_takes', 'concurrent_movements_count_at_post', 'INTEGER DEFAULT 0')
ensureColumn('stock_takes', 'had_concurrent_movements', 'INTEGER DEFAULT 0')

// ─── Stock Take types ─────────────────────────────────────────────

export interface StockTake {
  id: string
  business_id: string
  location_id: string
  status: 'in_progress' | 'posted' | 'canceled'
  reference: string | null
  notes: string | null
  started_at: string
  posted_at: string | null
  posted_by: string | null
  created_by: string | null
  updated_at: string
  archived_at: string | null
  recount_of: string | null
  concurrent_movements_count_at_post: number
  had_concurrent_movements: number
}

export interface StockTakeItem {
  id: string
  stock_take_id: string
  product_id: string
  expected_qty: number
  counted_qty: number | null
  discrepancy_qty: number
  unit_label: string | null
  created_at: string
  updated_at: string
}

// ─── Stock Take helpers ───────────────────────────────────────────

/**
 * Create a stock take for a location. Auto-populates items from products
 * that currently have a balance at that location (or all tracked products).
 */
export function createStockTake(
  businessId: string,
  locationId: string,
  userId: string | null,
  opts?: { reference?: string; notes?: string }
): StockTake {
  const id = randomUUID()
  const now = new Date().toISOString()

  const doWork = db.transaction(() => {
    db.prepare(`
      INSERT INTO stock_takes (id, business_id, location_id, status, reference, notes, started_at, created_by, updated_at)
      VALUES (?, ?, ?, 'in_progress', ?, ?, ?, ?, ?)
    `).run(id, businessId, locationId, opts?.reference || null, opts?.notes || null, now, userId, now)

    // Snapshot: all eligible products with their current balance at this location
    const products = db.prepare(`
      SELECT p.id as product_id,
             COALESCE(ib.quantity, 0) as expected_qty,
             COALESCE((SELECT u.abbreviation FROM units u WHERE u.id = p.unit_id), 'pcs') as unit_label
      FROM products p
      LEFT JOIN inventory_balances ib ON ib.product_id = p.id AND ib.location_id = ?
      WHERE p.business_id = ?
        AND p.type = 'physical'
        AND p.track_inventory = 1
        AND p.is_active = 1
        AND p.archived_at IS NULL
      ORDER BY p.name
    `).all(locationId, businessId) as { product_id: string; expected_qty: number; unit_label: string }[]

    const insertItem = db.prepare(`
      INSERT INTO stock_take_items (id, stock_take_id, product_id, expected_qty, unit_label, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)

    for (const p of products) {
      insertItem.run(randomUUID(), id, p.product_id, p.expected_qty, p.unit_label, now, now)
    }
  })

  doWork()
  return db.prepare("SELECT * FROM stock_takes WHERE id = ?").get(id) as StockTake
}

/**
 * List stock takes for a business with pagination, filters, and progress counts.
 */
export function getStockTakes(
  businessId: string,
  opts?: {
    locationId?: string
    status?: string
    search?: string
    page?: number
    limit?: number
  }
): { rows: any[]; total: number } {
  const where = ["st.business_id = ?"]
  const params: any[] = [businessId]

  if (opts?.locationId) {
    where.push("st.location_id = ?")
    params.push(opts.locationId)
  }
  if (opts?.status) {
    where.push("st.status = ?")
    params.push(opts.status)
  }
  if (opts?.search) {
    where.push("(st.reference LIKE ? OR sl.name LIKE ?)")
    params.push(`%${opts.search}%`, `%${opts.search}%`)
  }

  const whereStr = where.join(" AND ")
  const page = Math.max(1, opts?.page || 1)
  const limit = Math.min(100, Math.max(1, opts?.limit || 25))
  const offset = (page - 1) * limit

  const total = (db.prepare(`
    SELECT COUNT(*) as count FROM stock_takes st
    JOIN storage_locations sl ON sl.id = st.location_id
    WHERE ${whereStr}
  `).get(...params) as { count: number }).count

  const rows = db.prepare(`
    SELECT st.*,
      sl.name as location_name,
      u.name as created_by_name,
      u.email as created_by_email,
      u.profile_image as created_by_image,
      (SELECT COUNT(*) FROM stock_take_items WHERE stock_take_id = st.id) as items_total,
      (SELECT COUNT(*) FROM stock_take_items WHERE stock_take_id = st.id AND counted_qty IS NOT NULL) as items_counted,
      (SELECT COUNT(*) FROM stock_take_items WHERE stock_take_id = st.id AND discrepancy_qty != 0 AND counted_qty IS NOT NULL) as discrepancies_count
    FROM stock_takes st
    JOIN storage_locations sl ON sl.id = st.location_id
    LEFT JOIN users u ON u.id = st.created_by
    WHERE ${whereStr}
    ORDER BY st.started_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, limit, offset)

  return { rows, total }
}

/**
 * Get a single stock take with all items + product info.
 */
export function getStockTakeDetail(stockTakeId: string): {
  stockTake: any
  items: any[]
} | null {
  const stockTake = db.prepare(`
    SELECT st.*,
      sl.name as location_name,
      u.name as created_by_name,
      u.email as created_by_email,
      u.profile_image as created_by_image
    FROM stock_takes st
    JOIN storage_locations sl ON sl.id = st.location_id
    LEFT JOIN users u ON u.id = st.created_by
    WHERE st.id = ?
  `).get(stockTakeId) as any

  if (!stockTake) return null

  const items = db.prepare(`
    SELECT sti.*,
      p.name as product_name,
      p.sku as product_sku,
      p.image_path as product_image
    FROM stock_take_items sti
    JOIN products p ON p.id = sti.product_id
    WHERE sti.stock_take_id = ?
    ORDER BY p.name
  `).all(stockTakeId)

  return { stockTake, items }
}

/**
 * Update stock take header (reference, notes). Only while in_progress.
 */
export function updateStockTake(
  stockTakeId: string,
  data: { reference?: string; notes?: string }
): StockTake | null {
  const st = db.prepare("SELECT * FROM stock_takes WHERE id = ?").get(stockTakeId) as StockTake | undefined
  if (!st || st.status !== 'in_progress') return null

  const fields: string[] = ["updated_at = CURRENT_TIMESTAMP"]
  const values: any[] = []
  if (data.reference !== undefined) { fields.push("reference = ?"); values.push(data.reference || null) }
  if (data.notes !== undefined) { fields.push("notes = ?"); values.push(data.notes || null) }

  if (values.length > 0) {
    values.push(stockTakeId)
    db.prepare(`UPDATE stock_takes SET ${fields.join(", ")} WHERE id = ?`).run(...values)
  }
  return db.prepare("SELECT * FROM stock_takes WHERE id = ?").get(stockTakeId) as StockTake
}

/**
 * Bulk update counted quantities for stock take items.
 * Computes discrepancy_qty = counted_qty - expected_qty.
 */
export function updateStockTakeItems(
  stockTakeId: string,
  items: { product_id: string; counted_qty: number | null }[]
): number {
  const st = db.prepare("SELECT * FROM stock_takes WHERE id = ?").get(stockTakeId) as StockTake | undefined
  if (!st || st.status !== 'in_progress') return 0

  const update = db.prepare(`
    UPDATE stock_take_items
    SET counted_qty = ?,
        discrepancy_qty = CASE WHEN ? IS NOT NULL THEN ? - expected_qty ELSE 0 END,
        updated_at = CURRENT_TIMESTAMP
    WHERE stock_take_id = ? AND product_id = ?
  `)

  let count = 0
  const doWork = db.transaction(() => {
    for (const item of items) {
      const result = update.run(
        item.counted_qty, item.counted_qty, item.counted_qty,
        stockTakeId, item.product_id
      )
      if (result.changes > 0) count++
    }
    db.prepare("UPDATE stock_takes SET updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(stockTakeId)
  })
  doWork()
  return count
}

/**
 * Post a stock take: generate adjustment movements for all discrepancies,
 * update balances, mark as posted. Fully transactional.
 */
export function postStockTake(stockTakeId: string, userId: string | null): {
  success: boolean
  error?: string
  movementsCreated?: number
} {
  const st = db.prepare("SELECT * FROM stock_takes WHERE id = ?").get(stockTakeId) as StockTake | undefined
  if (!st) return { success: false, error: "Stock take not found" }
  if (st.status === 'posted') return { success: false, error: "Stock take already posted" }
  if (st.status === 'canceled') return { success: false, error: "Stock take is canceled" }

  // Get items with discrepancies (only where counted_qty IS NOT NULL and discrepancy != 0)
  const items = db.prepare(`
    SELECT * FROM stock_take_items
    WHERE stock_take_id = ? AND counted_qty IS NOT NULL AND discrepancy_qty != 0
  `).all(stockTakeId) as StockTakeItem[]

  let movementsCreated = 0
  const refLabel = st.reference ? `Stock take: ${st.reference}` : `Stock take #${stockTakeId.slice(0, 8)}`

  const doWork = db.transaction(() => {
    for (const item of items) {
      const delta = item.discrepancy_qty // positive = increase, negative = decrease
      const isIncrease = delta > 0
      const absQty = Math.abs(delta)

      db.prepare(`
        INSERT INTO inventory_movements (
          id, business_id, product_id, invoice_id, invoice_item_id,
          movement_type, quantity, reason, notes, created_by,
          location_id_from, location_id_to, source_type, source_id
        ) VALUES (?, ?, ?, NULL, NULL, ?, ?, 'stock_take', ?, ?, ?, ?, 'stock_take', ?)
      `).run(
        randomUUID(), st.business_id, item.product_id,
        isIncrease ? 'increase' : 'decrease', absQty,
        refLabel, userId,
        isIncrease ? null : st.location_id,
        isIncrease ? st.location_id : null,
        stockTakeId
      )

      upsertInventoryBalance(st.business_id, item.product_id, st.location_id, delta)
      recomputeProductStockOnHand(item.product_id)
      movementsCreated++
    }

    // Compute concurrent movements at post time
    const concurrentCount = (db.prepare(`
      SELECT COUNT(*) as cnt FROM inventory_movements
      WHERE (location_id_from = ? OR location_id_to = ?)
        AND created_at >= ?
        AND (source_type != 'stock_take' OR source_id != ?)
        AND archived_at IS NULL
    `).get(st.location_id, st.location_id, st.started_at, stockTakeId) as { cnt: number }).cnt

    // Mark posted with concurrent movements snapshot
    db.prepare(`
      UPDATE stock_takes SET status = 'posted', posted_at = CURRENT_TIMESTAMP, posted_by = ?,
        concurrent_movements_count_at_post = ?, had_concurrent_movements = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(userId, concurrentCount, concurrentCount > 0 ? 1 : 0, stockTakeId)
  })

  doWork()
  return { success: true, movementsCreated }
}

/**
 * Get inventory movements that occurred at a stock take's location
 * since the stock take was started, excluding the stock take's own movements.
 * Used to detect concurrent inventory changes during an in-progress count.
 */
export function getMovementsDuringStockTake(stockTakeId: string): {
  count: number
  movements: {
    id: string
    product_id: string
    product_name: string
    movement_type: string
    quantity: number
    reason: string
    source_type: string | null
    created_at: string
  }[]
} {
  const st = db.prepare("SELECT * FROM stock_takes WHERE id = ?").get(stockTakeId) as StockTake | undefined
  if (!st) return { count: 0, movements: [] }

  const rows = db.prepare(`
    SELECT m.id, m.product_id, p.name as product_name, m.movement_type, m.quantity,
           m.reason, m.source_type, m.created_at
    FROM inventory_movements m
    LEFT JOIN products p ON p.id = m.product_id
    WHERE (m.location_id_from = ? OR m.location_id_to = ?)
      AND m.created_at >= ?
      AND (m.source_type != 'stock_take' OR m.source_id != ?)
      AND m.archived_at IS NULL
    ORDER BY m.created_at DESC
  `).all(st.location_id, st.location_id, st.started_at, stockTakeId) as {
    id: string; product_id: string; product_name: string; movement_type: string;
    quantity: number; reason: string; source_type: string | null; created_at: string
  }[]

  return { count: rows.length, movements: rows }
}

/**
 * Cancel a stock take. Only allowed if not posted.
 */
export function cancelStockTake(stockTakeId: string): { success: boolean; error?: string } {
  const st = db.prepare("SELECT * FROM stock_takes WHERE id = ?").get(stockTakeId) as StockTake | undefined
  if (!st) return { success: false, error: "Stock take not found" }
  if (st.status === 'posted') return { success: false, error: "Cannot cancel a posted stock take" }
  if (st.status === 'canceled') return { success: false, error: "Already canceled" }

  db.prepare("UPDATE stock_takes SET status = 'canceled', updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(stockTakeId)
  return { success: true }
}

/**
 * Reopen a posted/canceled stock take back to in_progress.
 * Re-snapshots expected_qty from current balances, preserves counted_qty.
 */
export function reopenStockTake(stockTakeId: string): { success: boolean; error?: string } {
  const st = db.prepare("SELECT * FROM stock_takes WHERE id = ?").get(stockTakeId) as StockTake | undefined
  if (!st) return { success: false, error: "Stock take not found" }
  if (st.status === 'in_progress') return { success: false, error: "Stock take is already in progress" }

  // Check no other in_progress stock take for this location
  const existing = db.prepare(
    "SELECT id FROM stock_takes WHERE location_id = ? AND business_id = ? AND status = 'in_progress' AND id != ?"
  ).get(st.location_id, st.business_id, stockTakeId) as { id: string } | undefined
  if (existing) return { success: false, error: "Another stock take is already in progress for this location" }

  const doWork = db.transaction(() => {
    // Re-snapshot expected quantities from current balances
    const items = db.prepare(
      "SELECT sti.id, sti.product_id, sti.counted_qty FROM stock_take_items sti WHERE sti.stock_take_id = ?"
    ).all(stockTakeId) as { id: string; product_id: string; counted_qty: number | null }[]

    const updateItem = db.prepare(`
      UPDATE stock_take_items
      SET expected_qty = ?,
          discrepancy_qty = CASE WHEN counted_qty IS NOT NULL THEN counted_qty - ? ELSE 0 END,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `)

    for (const item of items) {
      const bal = db.prepare(
        "SELECT COALESCE(quantity, 0) as qty FROM inventory_balances WHERE product_id = ? AND location_id = ?"
      ).get(item.product_id, st.location_id) as { qty: number } | undefined
      const newExpected = bal?.qty ?? 0
      updateItem.run(newExpected, newExpected, item.id)
    }

    db.prepare(
      "UPDATE stock_takes SET status = 'in_progress', posted_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    ).run(stockTakeId)
  })

  doWork()
  return { success: true }
}

/**
 * Create a new stock take as a recount of a posted one.
 * Snapshots fresh expected_qty from current balances. Links via recount_of.
 * Does NOT modify the original posted stock take.
 */
export function recountStockTake(
  stockTakeId: string,
  userId: string | null
): { success: boolean; error?: string; newStockTakeId?: string } {
  const st = db.prepare("SELECT * FROM stock_takes WHERE id = ?").get(stockTakeId) as StockTake | undefined
  if (!st) return { success: false, error: "Stock take not found" }
  if (st.status !== 'posted') return { success: false, error: "Only posted stock takes can be recounted" }

  // Check no other in_progress stock take for this location
  const existing = db.prepare(
    "SELECT id FROM stock_takes WHERE location_id = ? AND business_id = ? AND status = 'in_progress'"
  ).get(st.location_id, st.business_id) as { id: string } | undefined
  if (existing) return { success: false, error: "An active stock take already exists for this location", newStockTakeId: existing.id }

  const newId = randomUUID()
  const now = new Date().toISOString()
  const ref = st.reference ? `Recount: ${st.reference}` : `Recount of #${stockTakeId.slice(0, 8)}`

  const doWork = db.transaction(() => {
    db.prepare(`
      INSERT INTO stock_takes (id, business_id, location_id, status, reference, notes, started_at, created_by, updated_at, recount_of)
      VALUES (?, ?, ?, 'in_progress', ?, ?, ?, ?, ?, ?)
    `).run(newId, st.business_id, st.location_id, ref, null, now, userId, now, stockTakeId)

    // Snapshot fresh expected quantities from current balances
    const products = db.prepare(`
      SELECT p.id as product_id,
             COALESCE(ib.quantity, 0) as expected_qty,
             COALESCE((SELECT u.abbreviation FROM units u WHERE u.id = p.unit_id), 'pcs') as unit_label
      FROM products p
      LEFT JOIN inventory_balances ib ON ib.product_id = p.id AND ib.location_id = ?
      WHERE p.business_id = ?
        AND p.type = 'physical'
        AND p.track_inventory = 1
        AND p.is_active = 1
        AND p.archived_at IS NULL
      ORDER BY p.name
    `).all(st.location_id, st.business_id) as { product_id: string; expected_qty: number; unit_label: string }[]

    const insertItem = db.prepare(`
      INSERT INTO stock_take_items (id, stock_take_id, product_id, expected_qty, unit_label, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)

    for (const p of products) {
      insertItem.run(randomUUID(), newId, p.product_id, p.expected_qty, p.unit_label, now, now)
    }
  })

  doWork()
  return { success: true, newStockTakeId: newId }
}

export interface NotificationSettingsRow {
  id: string
  business_id: string
  low_stock_enabled: number
  low_stock_frequency: string
  low_stock_min_role: string
  log_retention_months: string
  movement_retention_months: string
  created_at: string
  updated_at: string
}

export function getNotificationSettings(businessId: string): NotificationSettingsRow {
  let row = db.prepare(
    "SELECT * FROM notification_settings WHERE business_id = ?"
  ).get(businessId) as NotificationSettingsRow | undefined

  if (!row) {
    const id = randomUUID()
    db.prepare(
      `INSERT INTO notification_settings (id, business_id) VALUES (?, ?)`
    ).run(id, businessId)
    row = db.prepare("SELECT * FROM notification_settings WHERE id = ?").get(id) as NotificationSettingsRow
  }

  return row
}

export function updateNotificationSettings(businessId: string, data: {
  low_stock_enabled?: boolean
  low_stock_frequency?: string
  low_stock_min_role?: string
}): NotificationSettingsRow {
  const current = getNotificationSettings(businessId)
  db.prepare(`
    UPDATE notification_settings SET
      low_stock_enabled = ?,
      low_stock_frequency = ?,
      low_stock_min_role = ?,
      updated_at = CURRENT_TIMESTAMP
    WHERE business_id = ?
  `).run(
    data.low_stock_enabled !== undefined ? (data.low_stock_enabled ? 1 : 0) : current.low_stock_enabled,
    data.low_stock_frequency !== undefined ? data.low_stock_frequency : current.low_stock_frequency,
    data.low_stock_min_role !== undefined ? data.low_stock_min_role : current.low_stock_min_role,
    businessId
  )
  return getNotificationSettings(businessId)
}

export function getUserLowStockPref(userId: string, businessId: string): boolean {
  const row = db.prepare(
    `SELECT low_stock_in_app FROM notification_preferences
     WHERE user_id = ? AND (business_id = ? OR business_id IS NULL)
     ORDER BY business_id DESC LIMIT 1`
  ).get(userId, businessId) as { low_stock_in_app: number } | undefined
  return row ? !!row.low_stock_in_app : true // default enabled
}

export function setUserLowStockPref(userId: string, businessId: string, enabled: boolean): void {
  const existing = db.prepare(
    `SELECT id FROM notification_preferences WHERE user_id = ? AND business_id IS ?`
  ).get(userId, businessId) as { id: string } | undefined

  if (existing) {
    db.prepare(
      `UPDATE notification_preferences SET low_stock_in_app = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`
    ).run(enabled ? 1 : 0, existing.id)
  } else {
    db.prepare(
      `INSERT INTO notification_preferences (id, user_id, business_id, low_stock_in_app)
       VALUES (?, ?, ?, ?)`
    ).run(randomUUID(), userId, businessId, enabled ? 1 : 0)
  }
}

// ─── Data Retention ──────────────────────────────────────────────────

export function getDataRetentionSettings(businessId: string): { log_retention_months: string; movement_retention_months: string } {
  const settings = getNotificationSettings(businessId)
  return {
    log_retention_months: settings.log_retention_months || "never",
    movement_retention_months: settings.movement_retention_months || "never",
  }
}

export function updateDataRetentionSettings(businessId: string, data: {
  log_retention_months?: string
  movement_retention_months?: string
}): { log_retention_months: string; movement_retention_months: string } {
  const current = getNotificationSettings(businessId)
  if (data.log_retention_months !== undefined) {
    db.prepare("UPDATE notification_settings SET log_retention_months = ?, updated_at = CURRENT_TIMESTAMP WHERE business_id = ?")
      .run(data.log_retention_months, businessId)
  }
  if (data.movement_retention_months !== undefined) {
    db.prepare("UPDATE notification_settings SET movement_retention_months = ?, updated_at = CURRENT_TIMESTAMP WHERE business_id = ?")
      .run(data.movement_retention_months, businessId)
  }
  return getDataRetentionSettings(businessId)
}

export function archiveOldRecords(businessId: string): {
  logs: number; movements: number
  logCutoff: string | null; movementCutoff: string | null
  totalLogs: number; totalMovements: number
  oldestLog: string | null; oldestMovement: string | null
} {
  const settings = getDataRetentionSettings(businessId)
  let logsArchived = 0
  let movementsArchived = 0
  let logCutoff: string | null = null
  let movementCutoff: string | null = null
  const now = new Date().toISOString().replace("T", " ").slice(0, 19)

  // Count totals and oldest dates for feedback
  const logStats = db.prepare(
    "SELECT COUNT(*) as count, MIN(created_at) as oldest FROM audit_logs WHERE (business_id = ? OR business_id IS NULL) AND archived_at IS NULL"
  ).get(businessId) as { count: number; oldest: string | null }

  const movementStats = db.prepare(
    "SELECT COUNT(*) as count, MIN(created_at) as oldest FROM inventory_movements WHERE business_id = ? AND archived_at IS NULL"
  ).get(businessId) as { count: number; oldest: string | null }

  if (settings.log_retention_months !== "never") {
    const monthsVal = parseFloat(settings.log_retention_months)
    if (!isNaN(monthsVal) && monthsVal > 0) {
      const cutoff = new Date()
      // For fractional months (weeks), use days: 0.25 = ~7 days, 0.5 = ~15 days
      const days = Math.round(monthsVal * 30)
      cutoff.setDate(cutoff.getDate() - days)
      logCutoff = cutoff.toISOString().replace("T", " ").slice(0, 19)
      const result = db.prepare(
        "UPDATE audit_logs SET archived_at = ? WHERE (business_id = ? OR business_id IS NULL) AND archived_at IS NULL AND datetime(created_at) < datetime(?)"
      ).run(now, businessId, logCutoff)
      logsArchived = result.changes
    }
  }

  if (settings.movement_retention_months !== "never") {
    const monthsVal = parseFloat(settings.movement_retention_months)
    if (!isNaN(monthsVal) && monthsVal > 0) {
      const cutoff = new Date()
      const days = Math.round(monthsVal * 30)
      cutoff.setDate(cutoff.getDate() - days)
      movementCutoff = cutoff.toISOString().replace("T", " ").slice(0, 19)
      const result = db.prepare(
        "UPDATE inventory_movements SET archived_at = ? WHERE business_id = ? AND archived_at IS NULL AND datetime(created_at) < datetime(?)"
      ).run(now, businessId, movementCutoff)
      movementsArchived = result.changes
    }
  }

  // Re-count after archiving
  const totalLogs = (db.prepare(
    "SELECT COUNT(*) as count FROM audit_logs WHERE (business_id = ? OR business_id IS NULL) AND archived_at IS NULL"
  ).get(businessId) as { count: number }).count

  const totalMovements = (db.prepare(
    "SELECT COUNT(*) as count FROM inventory_movements WHERE business_id = ? AND archived_at IS NULL"
  ).get(businessId) as { count: number }).count

  const snapshot = {
    logs: logsArchived, movements: movementsArchived,
    logCutoff, movementCutoff,
    totalLogs, totalMovements,
    oldestLog: logStats.oldest, oldestMovement: movementStats.oldest,
    archivedAt: now,
  }

  // Persist last snapshot
  db.prepare(
    "UPDATE notification_settings SET last_archive_snapshot = ? WHERE business_id = ?"
  ).run(JSON.stringify(snapshot), businessId)

  return snapshot
}

export function getLastArchiveSnapshot(businessId: string): any | null {
  const row = db.prepare(
    "SELECT last_archive_snapshot FROM notification_settings WHERE business_id = ?"
  ).get(businessId) as { last_archive_snapshot: string | null } | undefined
  if (!row?.last_archive_snapshot) return null
  try { return JSON.parse(row.last_archive_snapshot) } catch { return null }
}

/**
 * Generate low stock notifications for a business.
 * Uses dedupe_key based on frequency to avoid spamming.
 * Returns the number of notifications created.
 */
export function generateLowStockNotifications(businessId: string): number {
  const settings = getNotificationSettings(businessId)

  // Check if low stock notifications are enabled
  if (!settings.low_stock_enabled) return 0

  // Compute dedupe key based on frequency
  const now = new Date()
  let dedupeKey: string
  if (settings.low_stock_frequency === 'instant') {
    // For instant, dedupe per hour to prevent rapid-fire
    dedupeKey = `low_stock:${now.toISOString().slice(0, 13)}`
  } else if (settings.low_stock_frequency === 'weekly') {
    // ISO week: year + week number
    const jan1 = new Date(now.getFullYear(), 0, 1)
    const weekNum = Math.ceil(((now.getTime() - jan1.getTime()) / 86400000 + jan1.getDay() + 1) / 7)
    dedupeKey = `low_stock:${now.getFullYear()}-W${String(weekNum).padStart(2, '0')}`
  } else {
    // Daily (default)
    dedupeKey = `low_stock:${now.toISOString().slice(0, 10)}`
  }

  // Check if we already sent this notification
  const existing = db.prepare(
    `SELECT id FROM notification_events WHERE business_id = ? AND type = 'low_stock' AND dedupe_key = ?`
  ).get(businessId, dedupeKey) as { id: string } | undefined

  if (existing) return 0

  // Find low-stock products
  const lowStockProducts = db.prepare(`
    SELECT id, name, sku, stock_on_hand, low_stock_threshold, reorder_quantity
    FROM products
    WHERE business_id = ?
      AND track_inventory = 1
      AND type IN ('physical', 'product')
      AND low_stock_enabled = 1
      AND low_stock_threshold IS NOT NULL
      AND stock_on_hand <= low_stock_threshold
    ORDER BY stock_on_hand ASC
  `).all(businessId) as {
    id: string; name: string; sku: string | null
    stock_on_hand: number; low_stock_threshold: number; reorder_quantity: number | null
  }[]

  if (lowStockProducts.length === 0) return 0

  // Record the event for dedupe
  db.prepare(
    `INSERT INTO notification_events (id, business_id, type, dedupe_key, product_count) VALUES (?, ?, 'low_stock', ?, ?)`
  ).run(randomUUID(), businessId, dedupeKey, lowStockProducts.length)

  // Build notification content
  const count = lowStockProducts.length
  const topProducts = lowStockProducts.slice(0, 5)
  const title = `Low Stock Alert: ${count} product${count !== 1 ? 's' : ''} below threshold`

  const productLines = topProducts.map(p =>
    `• ${p.name}${p.sku ? ` (${p.sku})` : ''}: ${p.stock_on_hand}/${p.low_stock_threshold}`
  )
  if (count > 5) productLines.push(`… and ${count - 5} more`)
  const body = productLines.join('\n')

  const dataJson = JSON.stringify({
    product_count: count,
    product_ids: lowStockProducts.map(p => p.id),
    top_products: topProducts.map(p => ({
      id: p.id, name: p.name, sku: p.sku,
      stock: p.stock_on_hand, threshold: p.low_stock_threshold,
      reorder_qty: p.reorder_quantity,
    })),
  })

  // Find eligible users
  const minLevel = ROLE_LEVEL[settings.low_stock_min_role] ?? 1
  const users = db.prepare(
    `SELECT ub.user_id, ub.role FROM user_businesses ub WHERE ub.business_id = ?`
  ).all(businessId) as { user_id: string; role: string }[]

  let created = 0
  for (const u of users) {
    const userLevel = ROLE_LEVEL[u.role] ?? 0
    if (userLevel < minLevel) continue

    // Check user-level opt-in
    if (!getUserLowStockPref(u.user_id, businessId)) continue

    const nId = randomUUID()
    db.prepare(`
      INSERT INTO notifications (id, user_id, business_id, type, title, message, action_url, min_role, data_json)
      VALUES (?, ?, ?, 'low_stock', ?, ?, '/inventory/stock', ?, ?)
    `).run(nId, u.user_id, businessId, title, body, settings.low_stock_min_role, dataJson)

    created++
  }

  return created
}
