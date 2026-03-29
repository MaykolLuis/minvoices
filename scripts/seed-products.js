/**
 * Seed 100 test products directly into the SQLite database.
 * Run: node scripts/seed-products.js
 */
const Database = require("better-sqlite3")
const { randomUUID } = require("node:crypto")
const path = require("node:path")
const fs = require("node:fs")

const dbPath = path.join(__dirname, "..", "data", "minvoices.db")

if (!fs.existsSync(dbPath)) {
  console.error("Database not found at:", dbPath)
  process.exit(1)
}

const db = new Database(dbPath)
db.pragma("journal_mode = WAL")

// Get the first business
const business = db.prepare("SELECT id FROM businesses LIMIT 1").get()
if (!business) {
  console.error("No business found in database. Create one first via the app.")
  process.exit(1)
}
const businessId = business.id
console.log("Using business:", businessId)

// Get categories
const categories = db.prepare("SELECT id, name FROM product_categories WHERE business_id = ?").all(businessId)
const catMap = {}
for (const c of categories) catMap[c.name] = c.id
console.log("Categories:", Object.keys(catMap).join(", ") || "(none)")

// Get first tax rate
const taxRate = db.prepare("SELECT id, rate FROM tax_rates WHERE business_id = ? LIMIT 1").get(businessId)
  || db.prepare("SELECT id, rate FROM tax_rates LIMIT 1").get()
console.log("Tax rate:", taxRate ? `${taxRate.rate}% (${taxRate.id})` : "(none)")

// Get a unit (pcs)
const unit = db.prepare("SELECT id FROM units WHERE business_id = ? AND (abbreviation = 'pcs' OR name LIKE '%piece%' OR name LIKE '%kus%') LIMIT 1").get(businessId)
  || db.prepare("SELECT id FROM units WHERE business_id = ? LIMIT 1").get(businessId)
console.log("Unit:", unit ? unit.id : "(none)")

const sampleProducts = [
  // Electronics & Components
  { name: "USB-C Cable 1m", type: "physical", sku: "ELC-001", price: 149, stock: 200, cat: "Products" },
  { name: "USB-C Cable 2m", type: "physical", sku: "ELC-002", price: 219, stock: 150, cat: "Products" },
  { name: "HDMI Cable 4K 2m", type: "physical", sku: "ELC-003", price: 329, stock: 80, cat: "Products" },
  { name: "Ethernet Cable Cat6 3m", type: "physical", sku: "ELC-004", price: 169, stock: 300, cat: "Products" },
  { name: "Power Strip 6-outlet", type: "physical", sku: "ELC-005", price: 489, stock: 45, cat: "Products" },
  { name: "Wireless Mouse Logitech M185", type: "physical", sku: "ELC-006", price: 649, stock: 60, cat: "Products" },
  { name: "Mechanical Keyboard Cherry MX", type: "physical", sku: "ELC-007", price: 2099, stock: 25, cat: "Products" },
  { name: "Webcam Logitech C920 HD 1080p", type: "physical", sku: "ELC-008", price: 1299, stock: 30, cat: "Products" },
  { name: "USB Hub 4-port Powered", type: "physical", sku: "ELC-009", price: 419, stock: 90, cat: "Products" },
  { name: "Laptop Stand Aluminum Adjustable", type: "physical", sku: "ELC-010", price: 899, stock: 40, cat: "Products" },
  { name: "Monitor Arm Single Gas Spring", type: "physical", sku: "ELC-011", price: 1149, stock: 20, cat: "Products" },
  { name: "LED Desk Lamp Dimmable", type: "physical", sku: "ELC-012", price: 779, stock: 55, cat: "Products" },
  { name: "Surge Protector 8-outlet", type: "physical", sku: "ELC-013", price: 589, stock: 70, cat: "Products" },
  { name: "Cable Management Kit 120pcs", type: "physical", sku: "ELC-014", price: 309, stock: 120, cat: "Products" },
  { name: "Bluetooth Speaker JBL Go 3", type: "physical", sku: "ELC-015", price: 1039, stock: 35, cat: "Products" },

  // Bike Parts
  { name: "Shimano Deore RD-M5120 Derailleur", type: "physical", sku: "BKP-001", price: 11500, stock: 12, cat: "Products" },
  { name: "Shimano SLX Cassette 12-speed", type: "physical", sku: "BKP-002", price: 2299, stock: 18, cat: "Products" },
  { name: "Continental Trail King 29x2.4", type: "physical", sku: "BKP-003", price: 1349, stock: 40, cat: "Products" },
  { name: "Maxxis Minion DHF 27.5x2.5", type: "physical", sku: "BKP-004", price: 1529, stock: 25, cat: "Products" },
  { name: "RockShox Pike Ultimate Fork 150mm", type: "physical", sku: "BKP-005", price: 23200, stock: 5, cat: "Products" },
  { name: "SRAM GX Eagle 12s Chain", type: "physical", sku: "BKP-006", price: 829, stock: 50, cat: "Products" },
  { name: "Hope Tech 4 V4 Brake Set", type: "physical", sku: "BKP-007", price: 8290, stock: 8, cat: "Products" },
  { name: "DT Swiss 350 Rear Hub 148x12", type: "physical", sku: "BKP-008", price: 4890, stock: 10, cat: "Products" },
  { name: "Race Face Turbine Crankset 170mm", type: "physical", sku: "BKP-009", price: 4529, stock: 15, cat: "Products" },
  { name: "Ergon GA2 Grips", type: "physical", sku: "BKP-010", price: 649, stock: 60, cat: "Products" },
  { name: "Fox Float X2 Factory Shock", type: "physical", sku: "BKP-011", price: 19400, stock: 4, cat: "Products" },
  { name: "Magura MT5 Brake Pads (4-pack)", type: "physical", sku: "BKP-012", price: 479, stock: 100, cat: "Products" },
  { name: "KMC X12 Chain Gold", type: "physical", sku: "BKP-013", price: 1089, stock: 35, cat: "Products" },
  { name: "Schwalbe Magic Mary 29x2.4 SuperGravity", type: "physical", sku: "BKP-014", price: 1429, stock: 20, cat: "Products" },
  { name: "Crank Brothers Stamp 7 Pedals Large", type: "physical", sku: "BKP-015", price: 3109, stock: 22, cat: "Products" },

  // Office Supplies
  { name: "A4 Paper 500 sheets 80g", type: "physical", sku: "OFF-001", price: 129, stock: 500, cat: "Products" },
  { name: "Ballpoint Pen Pack (10pcs)", type: "physical", sku: "OFF-002", price: 89, stock: 200, cat: "Products" },
  { name: "Sticky Notes 76x76mm (6-pack)", type: "physical", sku: "OFF-003", price: 79, stock: 300, cat: "Products" },
  { name: "Binder Clips Assorted 48pcs", type: "physical", sku: "OFF-004", price: 119, stock: 150, cat: "Products" },
  { name: "Whiteboard Markers Set (8 colors)", type: "physical", sku: "OFF-005", price: 239, stock: 80, cat: "Products" },
  { name: "Desk Organizer Bamboo Wood", type: "physical", sku: "OFF-006", price: 519, stock: 30, cat: "Products" },
  { name: "Stapler Heavy Duty 100-sheet", type: "physical", sku: "OFF-007", price: 389, stock: 45, cat: "Products" },
  { name: "Paper Shredder A4 Cross-cut", type: "physical", sku: "OFF-008", price: 2299, stock: 10, cat: "Products" },
  { name: "Filing Cabinet 3-drawer Steel", type: "physical", sku: "OFF-009", price: 3849, stock: 8, cat: "Products" },
  { name: "Ergonomic Office Chair Mesh", type: "physical", sku: "OFF-010", price: 7729, stock: 12, cat: "Products" },

  // Services
  { name: "Web Development - 1 hour", type: "service", sku: "SRV-001", price: 2200, cat: "Services" },
  { name: "Graphic Design - 1 hour", type: "service", sku: "SRV-002", price: 1680, cat: "Services" },
  { name: "SEO Audit & Report", type: "service", sku: "SRV-003", price: 6450, cat: "Services" },
  { name: "Server Maintenance Monthly", type: "service", sku: "SRV-004", price: 3870, cat: "Services" },
  { name: "Database Optimization", type: "service", sku: "SRV-005", price: 5160, cat: "Services" },
  { name: "Security Audit & Penetration Test", type: "service", sku: "SRV-006", price: 12900, cat: "Services" },
  { name: "Cloud Migration (AWS/Azure)", type: "service", sku: "SRV-007", price: 31000, cat: "Services" },
  { name: "API Integration & Setup", type: "service", sku: "SRV-008", price: 9030, cat: "Services" },
  { name: "UI/UX Consultation Session", type: "service", sku: "SRV-009", price: 3100, cat: "Services" },
  { name: "Performance Testing & Report", type: "service", sku: "SRV-010", price: 4650, cat: "Services" },
  { name: "Code Review Session (2h)", type: "service", sku: "SRV-011", price: 2450, cat: "Services" },
  { name: "DevOps CI/CD Pipeline Setup", type: "service", sku: "SRV-012", price: 10320, cat: "Services" },
  { name: "Training Workshop (half day)", type: "service", sku: "SRV-013", price: 15500, cat: "Services" },
  { name: "Technical Writing - per page", type: "service", sku: "SRV-014", price: 1160, cat: "Services" },
  { name: "Project Management Monthly", type: "service", sku: "SRV-015", price: 20640, cat: "Services" },

  // Digital Products
  { name: "WordPress Theme Premium License", type: "digital", sku: "DIG-001", price: 1520, cat: "Digital" },
  { name: "Icon Pack 500+ SVG Icons", type: "digital", sku: "DIG-002", price: 749, cat: "Digital" },
  { name: "Stock Photo Bundle (50 images)", type: "digital", sku: "DIG-003", price: 1030, cat: "Digital" },
  { name: "Font Family Commercial License", type: "digital", sku: "DIG-004", price: 1265, cat: "Digital" },
  { name: "Video Template Pack (After Effects)", type: "digital", sku: "DIG-005", price: 2040, cat: "Digital" },
  { name: "Social Media Template Kit (Canva)", type: "digital", sku: "DIG-006", price: 645, cat: "Digital" },
  { name: "E-book: Modern Web Dev Guide", type: "digital", sku: "DIG-007", price: 515, cat: "Digital" },
  { name: "Lightroom Preset Pack (30 presets)", type: "digital", sku: "DIG-008", price: 389, cat: "Digital" },
  { name: "Figma UI Kit Pro (200+ components)", type: "digital", sku: "DIG-009", price: 2299, cat: "Digital" },
  { name: "Audio SFX Library (500+ sounds)", type: "digital", sku: "DIG-010", price: 905, cat: "Digital" },

  // Fees
  { name: "Express Shipping (1-2 days)", type: "fee", sku: "FEE-001", price: 335, cat: "Fees" },
  { name: "Standard Shipping (3-5 days)", type: "fee", sku: "FEE-002", price: 155, cat: "Fees" },
  { name: "International Shipping", type: "fee", sku: "FEE-003", price: 645, cat: "Fees" },
  { name: "Rush Processing Fee", type: "fee", sku: "FEE-004", price: 905, cat: "Fees" },
  { name: "Setup & Configuration Fee", type: "fee", sku: "FEE-005", price: 1290, cat: "Fees" },
  { name: "Cancellation Fee", type: "fee", sku: "FEE-006", price: 645, cat: "Fees" },
  { name: "Late Payment Fee", type: "fee", sku: "FEE-007", price: 389, cat: "Fees" },
  { name: "Packaging & Handling Fee", type: "fee", sku: "FEE-008", price: 90, cat: "Fees" },
  { name: "Insurance Fee", type: "fee", sku: "FEE-009", price: 232, cat: "Fees" },
  { name: "Handling Fee", type: "fee", sku: "FEE-010", price: 129, cat: "Fees" },

  // Tools & Hardware
  { name: "Screwdriver Set 12pc Precision", type: "physical", sku: "HW-001", price: 649, stock: 40, cat: "Products" },
  { name: "Cordless Drill Bosch 18V", type: "physical", sku: "HW-002", price: 3329, stock: 15, cat: "Products" },
  { name: "Measuring Tape Stanley 5m", type: "physical", sku: "HW-003", price: 209, stock: 80, cat: "Products" },
  { name: "Safety Glasses Clear", type: "physical", sku: "HW-004", price: 259, stock: 100, cat: "Products" },
  { name: "Work Gloves Heavy Duty Pair", type: "physical", sku: "HW-005", price: 329, stock: 75, cat: "Products" },
  { name: "LED Flashlight 1000lm Rechargeable", type: "physical", sku: "HW-006", price: 519, stock: 50, cat: "Products" },
  { name: "Duct Tape Silver 50m", type: "physical", sku: "HW-007", price: 179, stock: 200, cat: "Products" },
  { name: "WD-40 Multi-Use Spray 400ml", type: "physical", sku: "HW-008", price: 219, stock: 90, cat: "Products" },
  { name: "Cable Ties Nylon 100pc", type: "physical", sku: "HW-009", price: 99, stock: 250, cat: "Products" },
  { name: "Hex Key Set Metric 9pc", type: "physical", sku: "HW-010", price: 389, stock: 60, cat: "Products" },
]

const insertStmt = db.prepare(`
  INSERT INTO products (
    id, business_id, type, name, description, sku, category_id, unit_id,
    default_unit_price, currency_code, cost_price, tax_rate_id,
    track_inventory, stock_on_hand, file_path, image_path, is_active
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`)

let created = 0
let skipped = 0

const insertAll = db.transaction(() => {
  for (const item of sampleProducts) {
    const id = randomUUID()
    const isTrackable = item.type === "physical"
    try {
      insertStmt.run(
        id,
        businessId,
        item.type,
        item.name,
        null, // description
        item.sku,
        catMap[item.cat] || null,
        isTrackable ? (unit?.id || null) : null,
        item.price,
        "CZK",
        null, // cost_price
        taxRate?.id || null,
        isTrackable ? 1 : 0,
        item.stock || 0,
        null, // file_path
        null, // image_path
        1     // is_active
      )
      created++
    } catch (err) {
      if (err.message.includes("UNIQUE")) {
        skipped++
      } else {
        console.error(`Failed to insert "${item.name}":`, err.message)
        skipped++
      }
    }
  }
})

insertAll()

console.log(`\nDone! Created ${created} products, skipped ${skipped} (duplicates/errors).`)
console.log(`Total products in DB: ${db.prepare("SELECT COUNT(*) as count FROM products WHERE business_id = ?").get(businessId).count}`)

db.close()
