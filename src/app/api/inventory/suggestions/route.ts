import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    // Check global toggle
    const biz = db.prepare(
      "SELECT currency_code, reorder_suggestions_enabled FROM businesses WHERE id = ?"
    ).get(businessId) as { currency_code: string; reorder_suggestions_enabled: number } | undefined

    if (!biz) return NextResponse.json({ error: "Business not found" }, { status: 404 })

    if (!biz.reorder_suggestions_enabled) {
      return NextResponse.json({
        disabled: true,
        message: "Reorder suggestions are disabled in settings.",
      })
    }

    const businessCurrency = biz.currency_code || "CZK"

    const { searchParams } = new URL(request.url)
    const q = searchParams.get("q")?.trim() || ""
    const onlySuggested = searchParams.get("only_suggested") === "1"
    const locationId = searchParams.get("location_id") || null
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10))
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10)))
    const offset = (page - 1) * limit

    // Build the query for eligible products:
    // physical, tracked, active, not archived, belongs to business
    const whereClauses = [
      "p.business_id = ?",
      "p.type = 'physical'",
      "p.track_inventory = 1",
      "p.is_active = 1",
      "p.archived_at IS NULL",
    ]
    const queryParams: any[] = [businessId]

    if (q) {
      whereClauses.push("(p.name LIKE ? OR p.sku LIKE ?)")
      queryParams.push(`%${q}%`, `%${q}%`)
    }

    const whereStr = whereClauses.join(" AND ")

    // Stock subquery — either all locations or specific location
    const stockSubquery = locationId
      ? `COALESCE((SELECT SUM(ib.quantity) FROM inventory_balances ib WHERE ib.product_id = p.id AND ib.business_id = p.business_id AND ib.location_id = ?), 0)`
      : `COALESCE((SELECT SUM(ib.quantity) FROM inventory_balances ib WHERE ib.product_id = p.id AND ib.business_id = p.business_id), 0)`

    // We need to inject locationId param if used
    const stockParams: any[] = locationId ? [locationId] : []

    // Unit label subquery
    const unitSubquery = `COALESCE((SELECT u.abbreviation FROM units u WHERE u.id = p.unit_id), 'pcs')`

    // Get total count first (for pagination)
    // We need a CTE to compute suggested_qty for filtering
    // Use low_stock_threshold as fallback for reorder_point when not explicitly set
    const effectivePointExpr = `CASE WHEN p.reorder_point > 0 THEN p.reorder_point WHEN p.low_stock_threshold IS NOT NULL AND p.low_stock_threshold > 0 THEN p.low_stock_threshold ELSE 0 END`

    const cteQuery = `
      WITH product_suggestions AS (
        SELECT
          p.id as product_id,
          p.name,
          p.sku,
          ${unitSubquery} as unit_label,
          ${stockSubquery} as stock_on_hand,
          p.reorder_enabled,
          p.reorder_point,
          (${effectivePointExpr}) as effective_reorder_point,
          p.reorder_target,
          p.low_stock_threshold,
          p.reorder_quantity,
          CASE
            WHEN p.reorder_enabled = 1
              AND ${stockSubquery} <= (${effectivePointExpr})
              AND p.reorder_target > (${effectivePointExpr})
            THEN MAX(0, p.reorder_target - ${stockSubquery})
            ELSE 0
          END as suggested_qty,
          COALESCE(p.cost_price, 0) as cost_price,
          CASE WHEN p.cost_price IS NULL OR p.cost_price = 0 THEN 1 ELSE 0 END as missing_cost,
          CASE WHEN p.reorder_enabled = 1 AND (p.reorder_target <= (${effectivePointExpr}) OR p.reorder_target = 0) THEN 1 ELSE 0 END as misconfigured,
          p.currency_code
        FROM products p
        WHERE ${whereStr}
      )
    `

    // For the CTE, we need to provide stockParams for each occurrence of the stock subquery
    // The stock subquery appears 3 times in SELECT (before WHERE), then queryParams for WHERE clause
    const cteParams = [...stockParams, ...stockParams, ...stockParams, ...queryParams]

    const filterClause = onlySuggested ? "WHERE suggested_qty > 0" : ""

    // Count
    const countRow = db.prepare(
      `${cteQuery} SELECT COUNT(*) as total FROM product_suggestions ${filterClause}`
    ).get(...cteParams) as { total: number }

    const total = countRow.total

    // Fetch rows
    const rows = db.prepare(
      `${cteQuery}
       SELECT * FROM product_suggestions
       ${filterClause}
       ORDER BY
         suggested_qty DESC,
         CASE WHEN reorder_enabled = 1 THEN 0 ELSE 1 END,
         name ASC
       LIMIT ? OFFSET ?`
    ).all(...cteParams, limit, offset) as {
      product_id: string
      name: string
      sku: string | null
      unit_label: string
      stock_on_hand: number
      reorder_enabled: number
      reorder_point: number
      effective_reorder_point: number
      reorder_target: number
      low_stock_threshold: number | null
      reorder_quantity: number | null
      suggested_qty: number
      cost_price: number
      missing_cost: number
      misconfigured: number
      currency_code: string | null
    }[]

    // Compute summary from all matching rows (not just current page)
    const summaryRow = db.prepare(
      `${cteQuery}
       SELECT
         COUNT(*) as products_scanned,
         SUM(CASE WHEN suggested_qty > 0 THEN 1 ELSE 0 END) as products_suggested,
         SUM(suggested_qty) as total_units_suggested,
         SUM(missing_cost) as missing_cost_count
       FROM product_suggestions`
    ).get(...cteParams) as {
      products_scanned: number
      products_suggested: number
      total_units_suggested: number
      missing_cost_count: number
    }

    return NextResponse.json({
      currency_code: businessCurrency,
      summary: {
        products_scanned: summaryRow.products_scanned || 0,
        products_suggested: summaryRow.products_suggested || 0,
        total_units_suggested: summaryRow.total_units_suggested || 0,
        missing_cost_count: summaryRow.missing_cost_count || 0,
      },
      rows: rows.map(r => ({
        product_id: r.product_id,
        name: r.name,
        sku: r.sku,
        unit_label: r.unit_label,
        stock_on_hand: r.stock_on_hand,
        reorder_enabled: !!r.reorder_enabled,
        reorder_point: r.reorder_point,
        effective_reorder_point: r.effective_reorder_point,
        reorder_target: r.reorder_target,
        low_stock_threshold: r.low_stock_threshold,
        reorder_quantity: r.reorder_quantity,
        suggested_qty: r.suggested_qty,
        cost_price: r.cost_price,
        missing_cost: !!r.missing_cost,
        misconfigured: !!r.misconfigured,
      })),
      pagination: { page, limit, total },
    })
  } catch (error: any) {
    console.error("Error fetching suggestions:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
