/**
 * Seed script to populate default countries in the database
 * Run with: node scripts/seed-countries.js
 */

const Database = require("better-sqlite3")
const path = require("path")
const fs = require("fs")

const dbDirectory = path.join(process.cwd(), "data")
const dbPath = path.join(dbDirectory, "minvoices.db")

// Ensure the data directory exists
if (!fs.existsSync(dbDirectory)) {
  fs.mkdirSync(dbDirectory, { recursive: true })
}

const db = new Database(dbPath)

// Ensure the countries table exists
db.exec(`
  CREATE TABLE IF NOT EXISTS countries (
    code TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    is_default INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    business_id TEXT
  );
`)

// Add is_default column if it doesn't exist
try {
  db.exec("ALTER TABLE countries ADD COLUMN is_default INTEGER DEFAULT 0")
} catch (e) {
  // Column might already exist
}

// Get the first business ID from the database
const business = db.prepare("SELECT id FROM businesses LIMIT 1").get()

if (!business) {
  console.error("Error: No business found in the database. Please create a business first.")
  db.close()
  process.exit(1)
}

const businessId = business.id
console.log(`Using business ID: ${businessId}`)
console.log("")

// Default countries to seed
const defaultCountries = [
  { code: "CZ", name: "Czech Republic" },
  { code: "SK", name: "Slovakia" },
  { code: "PL", name: "Poland" },
  { code: "DE", name: "Germany" },
  { code: "AT", name: "Austria" },
  { code: "HU", name: "Hungary" },
]

// First, delete existing countries with NULL business_id (cleanup from previous run)
const deleteResult = db.prepare("DELETE FROM countries WHERE business_id IS NULL").run()
if (deleteResult.changes > 0) {
  console.log(`Cleaned up ${deleteResult.changes} countries with NULL business_id`)
  console.log("")
}

// Insert countries with business_id
const insertStmt = db.prepare(`
  INSERT OR REPLACE INTO countries (code, name, is_active, business_id)
  VALUES (?, ?, 1, ?)
`)

console.log("Seeding default countries...")

let inserted = 0

for (const country of defaultCountries) {
  insertStmt.run(country.code, country.name, businessId)
  console.log(`  ✓ Added: ${country.code} - ${country.name}`)
  inserted++
}

console.log("")
console.log(`Done! Inserted/Updated: ${inserted} countries for business ${businessId}`)

db.close()
