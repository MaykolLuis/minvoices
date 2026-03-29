import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { searchParams } = new URL(request.url)
    const productId = searchParams.get("product_id")
    if (!productId) return NextResponse.json({ error: "product_id is required" }, { status: 400 })

    // Business currency
    const biz = db.prepare("SELECT currency_code FROM businesses WHERE id = ?").get(businessId) as { currency_code: string } | undefined
    const businessCurrency = biz?.currency_code || "USD"

    // Product — must be physical, tracked, active, not archived
    const product = db.prepare(`
      SELECT id, name, sku, cost_price, default_unit_price, currency_code, type, track_inventory, is_active, archived_at
      FROM products
      WHERE id = ? AND business_id = ?
    `).get(productId, businessId) as {
      id: string
      name: string
      sku: string | null
      cost_price: number | null
      default_unit_price: number
      currency_code: string | null
      type: string
      track_inventory: number
      is_active: number
      archived_at: string | null
    } | undefined

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (product.type !== "physical" || product.track_inventory !== 1 || product.is_active !== 1 || product.archived_at != null) {
      return NextResponse.json({ error: "Product is not eligible for stock valuation (must be physical, tracked, active, and not archived)" }, { status: 404 })
    }

    const missingCost = product.cost_price == null || product.cost_price === 0
    const multiCurrencyDetected = product.currency_code != null && product.currency_code !== "" && product.currency_code !== businessCurrency

    // Per-location balances
    const byLocation = db.prepare(`
      SELECT
        b.location_id,
        l.name as location_name,
        b.quantity as qty
      FROM inventory_balances b
      JOIN storage_locations l ON l.id = b.location_id AND l.is_active = 1
      WHERE b.business_id = ?
        AND b.product_id = ?
        AND b.quantity != 0
      ORDER BY l.name
    `).all(businessId, productId) as {
      location_id: string
      location_name: string
      qty: number
    }[]

    const costPrice = product.cost_price ?? 0
    const salesPrice = product.default_unit_price ?? 0
    const effectiveCost = multiCurrencyDetected ? 0 : costPrice
    const effectivePrice = multiCurrencyDetected ? 0 : salesPrice

    const locationRows = byLocation.map(loc => ({
      location_id: loc.location_id,
      location_name: loc.location_name,
      qty: loc.qty,
      cost_value: loc.qty * effectiveCost,
      sales_value: loc.qty * effectivePrice,
    }))

    const totalQty = locationRows.reduce((s, r) => s + r.qty, 0)
    const totalCostValue = locationRows.reduce((s, r) => s + r.cost_value, 0)
    const totalSalesValue = locationRows.reduce((s, r) => s + r.sales_value, 0)

    return NextResponse.json({
      product: {
        id: product.id,
        name: product.name,
        sku: product.sku,
        cost_price: product.cost_price,
        default_unit_price: product.default_unit_price,
        currency_code: product.currency_code,
      },
      business_currency_code: businessCurrency,
      totals: {
        total_qty: totalQty,
        total_cost_value: totalCostValue,
        total_sales_value: totalSalesValue,
        missing_cost: missingCost,
      },
      by_location: locationRows,
      flags: {
        multi_currency_detected: multiCurrencyDetected,
      },
    })
  } catch (error: any) {
    console.error("Error fetching product stock value:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
