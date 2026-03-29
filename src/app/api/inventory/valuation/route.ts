import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    // Permission check: owner/admin only
    const role = user.role || user.businesses?.find((b: any) => b.id === businessId)?.role
    if (role !== "owner" && role !== "admin") {
      return NextResponse.json({ error: "Insufficient permissions. Inventory valuation requires owner or admin role." }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const locationId = searchParams.get("location_id")
    const includeBreakdown = searchParams.get("include_breakdown") === "1"
    const hideZero = searchParams.get("hide_zero") === "1"

    // Get business currency
    const biz = db.prepare("SELECT currency_code FROM businesses WHERE id = ?").get(businessId) as { currency_code: string } | undefined
    const businessCurrency = biz?.currency_code || "USD"

    // Build dynamic WHERE fragments
    const locationWhere = locationId ? "AND b.location_id = ?" : ""
    const qtyWhere = hideZero ? "AND b.quantity > 0" : "AND b.quantity != 0"
    const locationParams = locationId ? [locationId] : []

    // Count products excluded due to currency mismatch
    const currencyExcluded = db.prepare(`
      SELECT COUNT(DISTINCT b.product_id) as cnt
      FROM inventory_balances b
      JOIN products p ON p.id = b.product_id
        AND p.business_id = ?
        AND p.type = 'physical'
        AND p.track_inventory = 1
        AND p.is_active = 1
        AND p.archived_at IS NULL
        AND p.currency_code IS NOT NULL
        AND p.currency_code != ?
      WHERE b.business_id = ?
        ${qtyWhere}
        ${locationWhere}
    `).get(businessId, businessCurrency, businessId, ...locationParams) as { cnt: number }

    // Base product filter: physical, tracked, active, not archived, matching currency
    const productFilter = `
      p.business_id = ?
      AND p.type = 'physical'
      AND p.track_inventory = 1
      AND p.is_active = 1
      AND p.archived_at IS NULL
      AND (p.currency_code IS NULL OR p.currency_code = '' OR p.currency_code = ?)
    `

    // Per-location totals
    const perLocation = db.prepare(`
      SELECT
        b.location_id,
        l.name as location_name,
        COALESCE(SUM(b.quantity), 0) as total_qty,
        COALESCE(SUM(b.quantity * COALESCE(p.cost_price, 0)), 0) as total_value,
        COUNT(CASE WHEN p.cost_price IS NULL THEN 1 END) as missing_cost_count,
        COUNT(CASE WHEN p.cost_price = 0 THEN 1 END) as zero_cost_count,
        COUNT(DISTINCT b.product_id) as product_count
      FROM inventory_balances b
      JOIN products p ON p.id = b.product_id
        AND ${productFilter}
      JOIN storage_locations l ON l.id = b.location_id
      WHERE b.business_id = ?
        ${qtyWhere}
        ${locationWhere}
      GROUP BY b.location_id
      ORDER BY l.name
    `).all(businessId, businessCurrency, businessId, ...locationParams) as {
      location_id: string
      location_name: string
      total_qty: number
      total_value: number
      missing_cost_count: number
      zero_cost_count: number
      product_count: number
    }[]

    // Overall totals
    const overall = db.prepare(`
      SELECT
        COALESCE(SUM(b.quantity), 0) as total_qty,
        COALESCE(SUM(b.quantity * COALESCE(p.cost_price, 0)), 0) as total_value,
        COUNT(CASE WHEN p.cost_price IS NULL THEN 1 END) as missing_cost_count,
        COUNT(CASE WHEN p.cost_price = 0 THEN 1 END) as zero_cost_count,
        COUNT(DISTINCT b.product_id) as product_count
      FROM inventory_balances b
      JOIN products p ON p.id = b.product_id
        AND ${productFilter}
      WHERE b.business_id = ?
        ${qtyWhere}
        ${locationWhere}
    `).get(businessId, businessCurrency, businessId, ...locationParams) as {
      total_qty: number
      total_value: number
      missing_cost_count: number
      zero_cost_count: number
      product_count: number
    }

    // Optional breakdown
    let breakdown: any[] | undefined
    if (includeBreakdown) {
      breakdown = db.prepare(`
        SELECT
          b.product_id,
          p.name as product_name,
          p.sku,
          p.cost_price,
          p.currency_code,
          b.location_id,
          l.name as location_name,
          b.quantity as qty,
          (b.quantity * COALESCE(p.cost_price, 0)) as value,
          CASE WHEN p.cost_price IS NULL THEN 1 ELSE 0 END as has_missing_cost,
          CASE WHEN p.cost_price = 0 THEN 1 ELSE 0 END as has_zero_cost
        FROM inventory_balances b
        JOIN products p ON p.id = b.product_id
          AND ${productFilter}
        JOIN storage_locations l ON l.id = b.location_id
        WHERE b.business_id = ?
          ${qtyWhere}
          ${locationWhere}
        ORDER BY p.name, l.name
      `).all(businessId, businessCurrency, businessId, ...locationParams)
    }

    return NextResponse.json({
      currency: businessCurrency,
      overall: {
        total_qty: overall.total_qty || 0,
        total_value: overall.total_value || 0,
        missing_cost_count: overall.missing_cost_count || 0,
        zero_cost_count: overall.zero_cost_count || 0,
        product_count: overall.product_count || 0,
      },
      excluded_due_to_currency_count: currencyExcluded.cnt || 0,
      per_location: perLocation,
      breakdown: breakdown || undefined,
    })
  } catch (error: any) {
    console.error("Error fetching inventory valuation:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
