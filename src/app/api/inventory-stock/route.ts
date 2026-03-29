import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getInventoryBalancesByBusiness, getInventoryBalancesByProduct, getStorageLocations } from "@/lib/db"
import Database from "better-sqlite3"
import path from "node:path"

function getDb() {
  const dbPath = path.join(process.cwd(), "data", "minvoices.db")
  return new Database(dbPath)
}

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { searchParams } = new URL(request.url)
    const productId = searchParams.get("productId")

    if (productId) {
      const balances = getInventoryBalancesByProduct(productId)
      return NextResponse.json({ balances })
    }

    // Get tracked physical products with their stock info
    const db = getDb()
    try {
      const products = db.prepare(`
        SELECT p.id, p.name, p.sku, p.type, p.stock_on_hand, p.track_inventory, p.is_active,
               p.image_path, u.abbreviation as unit_abbreviation,
               p.low_stock_threshold, p.low_stock_enabled, p.reorder_quantity
        FROM products p
        LEFT JOIN units u ON u.id = p.unit_id
        WHERE p.business_id = ? AND p.track_inventory = 1 AND p.type IN ('physical', 'product')
        ORDER BY p.name
      `).all(businessId) as any[]

      const balances = getInventoryBalancesByBusiness(businessId)
      const locations = getStorageLocations(businessId)

      return NextResponse.json({ products, balances, locations })
    } finally {
      db.close()
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
