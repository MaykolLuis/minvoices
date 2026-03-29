import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { id: locationId } = await params

    // Business currency
    const biz = db.prepare("SELECT currency_code FROM businesses WHERE id = ?").get(businessId) as { currency_code: string } | undefined
    const businessCurrency = biz?.currency_code || "USD"

    // Location must belong to this business
    const location = db.prepare(`
      SELECT id, name, code, is_active, created_at
      FROM storage_locations
      WHERE id = ? AND business_id = ?
    `).get(locationId, businessId) as {
      id: string
      name: string
      code: string | null
      is_active: number
      created_at: string
    } | undefined

    if (!location) {
      return NextResponse.json({ error: "Location not found" }, { status: 404 })
    }

    // Products at this location — only physical, tracked, active, not archived
    const products = db.prepare(`
      SELECT
        p.id,
        p.name,
        p.sku,
        p.cost_price,
        p.default_unit_price,
        p.currency_code,
        p.image_path,
        b.quantity as qty
      FROM inventory_balances b
      JOIN products p ON p.id = b.product_id
      WHERE b.business_id = ?
        AND b.location_id = ?
        AND b.quantity != 0
        AND p.type = 'physical'
        AND p.track_inventory = 1
        AND p.is_active = 1
        AND p.archived_at IS NULL
      ORDER BY p.name
    `).all(businessId, locationId) as {
      id: string
      name: string
      sku: string | null
      cost_price: number | null
      default_unit_price: number
      currency_code: string | null
      image_path: string | null
      qty: number
    }[]

    let totalQty = 0
    let totalCostValue = 0
    let totalSalesValue = 0
    let missingCostCount = 0
    let missingPriceCount = 0
    let currencyMismatchCount = 0

    const items = products.map(p => {
      const hasCurrencyMismatch = p.currency_code != null && p.currency_code !== "" && p.currency_code !== businessCurrency
      const effectiveCost = hasCurrencyMismatch ? 0 : (p.cost_price ?? 0)
      const effectivePrice = hasCurrencyMismatch ? 0 : (p.default_unit_price ?? 0)
      const costValue = p.qty * effectiveCost
      const salesValue = p.qty * effectivePrice

      totalQty += p.qty
      totalCostValue += costValue
      totalSalesValue += salesValue
      if (p.cost_price == null || p.cost_price === 0) missingCostCount++
      if (!p.default_unit_price) missingPriceCount++
      if (hasCurrencyMismatch) currencyMismatchCount++

      return {
        product_id: p.id,
        product_name: p.name,
        sku: p.sku,
        image_path: p.image_path,
        qty: p.qty,
        cost_price: p.cost_price,
        default_unit_price: p.default_unit_price,
        cost_value: costValue,
        sales_value: salesValue,
        currency_mismatch: hasCurrencyMismatch,
      }
    })

    return NextResponse.json({
      location: {
        id: location.id,
        name: location.name,
        code: location.code,
        is_active: location.is_active,
      },
      business_currency_code: businessCurrency,
      totals: {
        product_count: items.length,
        total_qty: totalQty,
        total_cost_value: totalCostValue,
        total_sales_value: totalSalesValue,
        missing_cost_count: missingCostCount,
        missing_price_count: missingPriceCount,
        currency_mismatch_count: currencyMismatchCount,
      },
      products: items,
    })
  } catch (error: any) {
    console.error("Error fetching location details:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
