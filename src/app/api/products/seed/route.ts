import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { createProduct, getProducts, getProductCategories, getTaxRates, getUnits } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

const sampleProducts = [
  // Electronics & Components
  { name: "USB-C Cable 1m", type: "physical", sku: "ELC-001", price: 5.99, stock: 200, cat: "Products" },
  { name: "USB-C Cable 2m", type: "physical", sku: "ELC-002", price: 8.49, stock: 150, cat: "Products" },
  { name: "HDMI Cable 4K", type: "physical", sku: "ELC-003", price: 12.99, stock: 80, cat: "Products" },
  { name: "Ethernet Cable Cat6 3m", type: "physical", sku: "ELC-004", price: 6.50, stock: 300, cat: "Products" },
  { name: "Power Strip 6-outlet", type: "physical", sku: "ELC-005", price: 18.99, stock: 45, cat: "Products" },
  { name: "Wireless Mouse", type: "physical", sku: "ELC-006", price: 24.99, stock: 60, cat: "Products" },
  { name: "Mechanical Keyboard", type: "physical", sku: "ELC-007", price: 79.99, stock: 25, cat: "Products" },
  { name: "Webcam HD 1080p", type: "physical", sku: "ELC-008", price: 49.99, stock: 30, cat: "Products" },
  { name: "USB Hub 4-port", type: "physical", sku: "ELC-009", price: 15.99, stock: 90, cat: "Products" },
  { name: "Laptop Stand Aluminum", type: "physical", sku: "ELC-010", price: 34.99, stock: 40, cat: "Products" },
  { name: "Monitor Arm Single", type: "physical", sku: "ELC-011", price: 45.00, stock: 20, cat: "Products" },
  { name: "Desk Lamp LED", type: "physical", sku: "ELC-012", price: 29.99, stock: 55, cat: "Products" },
  { name: "Surge Protector 8-outlet", type: "physical", sku: "ELC-013", price: 22.50, stock: 70, cat: "Products" },
  { name: "Cable Management Kit", type: "physical", sku: "ELC-014", price: 11.99, stock: 120, cat: "Products" },
  { name: "Bluetooth Speaker Mini", type: "physical", sku: "ELC-015", price: 39.99, stock: 35, cat: "Products" },

  // Bike Parts
  { name: "Shimano Deore RD-M5120", type: "physical", sku: "BKP-001", price: 450.00, stock: 12, cat: "Products" },
  { name: "Shimano SLX Cassette 12s", type: "physical", sku: "BKP-002", price: 89.99, stock: 18, cat: "Products" },
  { name: "Continental Trail King 29x2.4", type: "physical", sku: "BKP-003", price: 52.00, stock: 40, cat: "Products" },
  { name: "Maxxis Minion DHF 27.5x2.5", type: "physical", sku: "BKP-004", price: 58.99, stock: 25, cat: "Products" },
  { name: "RockShox Pike Ultimate Fork", type: "physical", sku: "BKP-005", price: 899.00, stock: 5, cat: "Products" },
  { name: "SRAM GX Eagle Chain", type: "physical", sku: "BKP-006", price: 32.00, stock: 50, cat: "Products" },
  { name: "Hope Tech 4 Brake Set", type: "physical", sku: "BKP-007", price: 320.00, stock: 8, cat: "Products" },
  { name: "DT Swiss 350 Hub Rear", type: "physical", sku: "BKP-008", price: 189.00, stock: 10, cat: "Products" },
  { name: "Race Face Turbine Crankset", type: "physical", sku: "BKP-009", price: 175.00, stock: 15, cat: "Products" },
  { name: "Ergon GA2 Grips", type: "physical", sku: "BKP-010", price: 24.99, stock: 60, cat: "Products" },
  { name: "Fox Float X2 Shock", type: "physical", sku: "BKP-011", price: 750.00, stock: 4, cat: "Products" },
  { name: "Magura MT5 Brake Pads", type: "physical", sku: "BKP-012", price: 18.50, stock: 100, cat: "Products" },
  { name: "KMC X12 Chain Gold", type: "physical", sku: "BKP-013", price: 42.00, stock: 35, cat: "Products" },
  { name: "Schwalbe Magic Mary 29x2.4", type: "physical", sku: "BKP-014", price: 55.00, stock: 20, cat: "Products" },
  { name: "Crank Brothers Stamp 7 Pedals", type: "physical", sku: "BKP-015", price: 119.99, stock: 22, cat: "Products" },

  // Office Supplies
  { name: "A4 Paper 500 sheets", type: "physical", sku: "OFF-001", price: 4.99, stock: 500, cat: "Products" },
  { name: "Ballpoint Pen Pack (10)", type: "physical", sku: "OFF-002", price: 3.49, stock: 200, cat: "Products" },
  { name: "Sticky Notes 76x76mm", type: "physical", sku: "OFF-003", price: 2.99, stock: 300, cat: "Products" },
  { name: "Binder Clips Assorted", type: "physical", sku: "OFF-004", price: 4.50, stock: 150, cat: "Products" },
  { name: "Whiteboard Markers Set", type: "physical", sku: "OFF-005", price: 8.99, stock: 80, cat: "Products" },
  { name: "Desk Organizer Wood", type: "physical", sku: "OFF-006", price: 19.99, stock: 30, cat: "Products" },
  { name: "Stapler Heavy Duty", type: "physical", sku: "OFF-007", price: 14.99, stock: 45, cat: "Products" },
  { name: "Paper Shredder A4", type: "physical", sku: "OFF-008", price: 89.00, stock: 10, cat: "Products" },
  { name: "Filing Cabinet 3-drawer", type: "physical", sku: "OFF-009", price: 149.00, stock: 8, cat: "Products" },
  { name: "Ergonomic Chair", type: "physical", sku: "OFF-010", price: 299.00, stock: 12, cat: "Products" },

  // Services
  { name: "Web Development - 1 hour", type: "service", sku: "SRV-001", price: 85.00, stock: 0, cat: "Services" },
  { name: "Graphic Design - 1 hour", type: "service", sku: "SRV-002", price: 65.00, stock: 0, cat: "Services" },
  { name: "SEO Audit", type: "service", sku: "SRV-003", price: 250.00, stock: 0, cat: "Services" },
  { name: "Server Maintenance Monthly", type: "service", sku: "SRV-004", price: 150.00, stock: 0, cat: "Services" },
  { name: "Database Optimization", type: "service", sku: "SRV-005", price: 200.00, stock: 0, cat: "Services" },
  { name: "Security Audit", type: "service", sku: "SRV-006", price: 500.00, stock: 0, cat: "Services" },
  { name: "Cloud Migration", type: "service", sku: "SRV-007", price: 1200.00, stock: 0, cat: "Services" },
  { name: "API Integration", type: "service", sku: "SRV-008", price: 350.00, stock: 0, cat: "Services" },
  { name: "UI/UX Consultation", type: "service", sku: "SRV-009", price: 120.00, stock: 0, cat: "Services" },
  { name: "Performance Testing", type: "service", sku: "SRV-010", price: 180.00, stock: 0, cat: "Services" },
  { name: "Code Review Session", type: "service", sku: "SRV-011", price: 95.00, stock: 0, cat: "Services" },
  { name: "DevOps Setup", type: "service", sku: "SRV-012", price: 400.00, stock: 0, cat: "Services" },
  { name: "Training Workshop (half day)", type: "service", sku: "SRV-013", price: 600.00, stock: 0, cat: "Services" },
  { name: "Technical Writing - per page", type: "service", sku: "SRV-014", price: 45.00, stock: 0, cat: "Services" },
  { name: "Project Management Monthly", type: "service", sku: "SRV-015", price: 800.00, stock: 0, cat: "Services" },

  // Digital Products
  { name: "WordPress Theme Premium", type: "digital", sku: "DIG-001", price: 59.00, stock: 0, cat: "Digital" },
  { name: "Icon Pack 500+", type: "digital", sku: "DIG-002", price: 29.00, stock: 0, cat: "Digital" },
  { name: "Stock Photo Bundle (50)", type: "digital", sku: "DIG-003", price: 39.99, stock: 0, cat: "Digital" },
  { name: "Font Family License", type: "digital", sku: "DIG-004", price: 49.00, stock: 0, cat: "Digital" },
  { name: "Video Template Pack", type: "digital", sku: "DIG-005", price: 79.00, stock: 0, cat: "Digital" },
  { name: "Social Media Template Kit", type: "digital", sku: "DIG-006", price: 25.00, stock: 0, cat: "Digital" },
  { name: "E-book: Web Dev Guide", type: "digital", sku: "DIG-007", price: 19.99, stock: 0, cat: "Digital" },
  { name: "Lightroom Preset Pack", type: "digital", sku: "DIG-008", price: 15.00, stock: 0, cat: "Digital" },
  { name: "Figma UI Kit Pro", type: "digital", sku: "DIG-009", price: 89.00, stock: 0, cat: "Digital" },
  { name: "Audio SFX Library", type: "digital", sku: "DIG-010", price: 35.00, stock: 0, cat: "Digital" },

  // Fees
  { name: "Express Shipping", type: "fee", sku: "FEE-001", price: 12.99, stock: 0, cat: "Fees" },
  { name: "Standard Shipping", type: "fee", sku: "FEE-002", price: 5.99, stock: 0, cat: "Fees" },
  { name: "International Shipping", type: "fee", sku: "FEE-003", price: 24.99, stock: 0, cat: "Fees" },
  { name: "Rush Processing Fee", type: "fee", sku: "FEE-004", price: 35.00, stock: 0, cat: "Fees" },
  { name: "Setup Fee", type: "fee", sku: "FEE-005", price: 50.00, stock: 0, cat: "Fees" },
  { name: "Cancellation Fee", type: "fee", sku: "FEE-006", price: 25.00, stock: 0, cat: "Fees" },
  { name: "Late Payment Fee", type: "fee", sku: "FEE-007", price: 15.00, stock: 0, cat: "Fees" },
  { name: "Packaging Fee", type: "fee", sku: "FEE-008", price: 3.50, stock: 0, cat: "Fees" },
  { name: "Insurance Fee", type: "fee", sku: "FEE-009", price: 8.99, stock: 0, cat: "Fees" },
  { name: "Handling Fee", type: "fee", sku: "FEE-010", price: 4.99, stock: 0, cat: "Fees" },

  // More physical products - Tools & Hardware
  { name: "Screwdriver Set 12pc", type: "physical", sku: "HW-001", price: 24.99, stock: 40, cat: "Products" },
  { name: "Cordless Drill 18V", type: "physical", sku: "HW-002", price: 129.00, stock: 15, cat: "Products" },
  { name: "Measuring Tape 5m", type: "physical", sku: "HW-003", price: 7.99, stock: 80, cat: "Products" },
  { name: "Safety Glasses", type: "physical", sku: "HW-004", price: 9.99, stock: 100, cat: "Products" },
  { name: "Work Gloves Pair", type: "physical", sku: "HW-005", price: 12.50, stock: 75, cat: "Products" },
  { name: "LED Flashlight 1000lm", type: "physical", sku: "HW-006", price: 19.99, stock: 50, cat: "Products" },
  { name: "Duct Tape 50m", type: "physical", sku: "HW-007", price: 6.99, stock: 200, cat: "Products" },
  { name: "WD-40 Spray 400ml", type: "physical", sku: "HW-008", price: 8.49, stock: 90, cat: "Products" },
  { name: "Cable Ties 100pc", type: "physical", sku: "HW-009", price: 3.99, stock: 250, cat: "Products" },
  { name: "Hex Key Set Metric", type: "physical", sku: "HW-010", price: 14.99, stock: 60, cat: "Products" },
]

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Get existing categories, tax rates, and units for mapping
    const categories = getProductCategories(activeBusinessId, true)
    const taxRates = getTaxRates(false, activeBusinessId)
    const units = getUnits(activeBusinessId)

    const catMap = new Map<string, string>()
    for (const c of categories) {
      catMap.set(c.name, c.id)
    }

    // Pick a default tax rate (first one found) for physical products
    const defaultTaxRate = taxRates.find((t: any) => t.is_default) || taxRates[0] || null
    const pcsUnit = units.find((u: any) => u.abbreviation === 'pcs' || u.name === 'Pieces') || units[0] || null

    let created = 0
    let skipped = 0

    for (const item of sampleProducts) {
      try {
        const isTrackable = item.type === "physical"
        createProduct({
          business_id: activeBusinessId,
          type: item.type as any,
          name: item.name,
          sku: item.sku,
          default_unit_price: item.price,
          currency_code: "CZK",
          category_id: catMap.get(item.cat) || null,
          unit_id: isTrackable ? (pcsUnit?.id || null) : null,
          tax_rate_id: defaultTaxRate?.id || null,
          track_inventory: isTrackable,
          stock_on_hand: item.stock,
          userId: currentUser.id,
        })
        created++
      } catch (err: any) {
        // Skip duplicates
        skipped++
      }
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "products_seeded",
      details: `Seeded ${created} sample products (${skipped} skipped)`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({
      message: `Created ${created} products (${skipped} skipped/duplicates)`,
      created,
      skipped,
    }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to seed products:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
