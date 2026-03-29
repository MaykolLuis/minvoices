import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const sp = request.nextUrl.searchParams
    const dateFrom = sp.get("from") || ""
    const dateTo = sp.get("to") || ""
    const clientId = sp.get("client_id") || ""
    const categoryId = sp.get("category_id") || ""
    const productType = sp.get("product_type") || "" // physical, service, digital, fee
    const year = sp.get("year") || new Date().getFullYear().toString()

    const biz = db.prepare("SELECT currency_code FROM businesses WHERE id = ?").get(businessId) as { currency_code: string } | undefined
    const currency = biz?.currency_code || "USD"

    // ── Build WHERE clause fragments ──
    const baseConditions = ["i.business_id = ?"]
    const baseParams: any[] = [businessId]

    // Only paid invoices for revenue
    baseConditions.push(`(
      EXISTS (SELECT 1 FROM invoice_status ist WHERE ist.id = i.status_id AND LOWER(ist.name) IN ('paid', 'partial'))
    )`)

    if (dateFrom) {
      baseConditions.push("i.created_at >= ?")
      baseParams.push(dateFrom)
    }
    if (dateTo) {
      baseConditions.push("i.created_at <= ?")
      baseParams.push(dateTo + "T23:59:59")
    }
    if (clientId) {
      baseConditions.push("i.client_id = ?")
      baseParams.push(clientId)
    }

    const whereClause = baseConditions.join(" AND ")

    // Item-level conditions (for product category / type filtering)
    let itemJoinConditions = ""
    const itemParams: any[] = []
    if (categoryId) {
      itemJoinConditions += " AND p.category_id = ?"
      itemParams.push(categoryId)
    }
    if (productType) {
      itemJoinConditions += " AND p.type = ?"
      itemParams.push(productType)
    }

    // ── 1. Revenue by Month (current year or selected year) ──
    const revenueByMonth = db.prepare(`
      SELECT
        CAST(strftime('%m', i.created_at) AS INTEGER) as month_num,
        CASE CAST(strftime('%m', i.created_at) AS INTEGER)
          WHEN 1 THEN 'Jan' WHEN 2 THEN 'Feb' WHEN 3 THEN 'Mar'
          WHEN 4 THEN 'Apr' WHEN 5 THEN 'May' WHEN 6 THEN 'Jun'
          WHEN 7 THEN 'Jul' WHEN 8 THEN 'Aug' WHEN 9 THEN 'Sep'
          WHEN 10 THEN 'Oct' WHEN 11 THEN 'Nov' WHEN 12 THEN 'Dec'
        END as month_name,
        COALESCE(SUM(ii.line_total), 0) as revenue,
        COUNT(DISTINCT i.id) as invoice_count
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN products p ON p.id = ii.product_id
      WHERE ${whereClause}
        AND strftime('%Y', i.created_at) = ?
        ${itemJoinConditions}
      GROUP BY month_num
      ORDER BY month_num
    `).all(...baseParams, year, ...itemParams) as { month_num: number; month_name: string; revenue: number; invoice_count: number }[]

    // ── 2. Revenue by Year (last 5 years) ──
    const revenueByYear = db.prepare(`
      SELECT
        CAST(strftime('%Y', i.created_at) AS INTEGER) as year,
        COALESCE(SUM(ii.line_total), 0) as revenue,
        COUNT(DISTINCT i.id) as invoice_count
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN products p ON p.id = ii.product_id
      WHERE ${whereClause}
        ${itemJoinConditions}
      GROUP BY year
      ORDER BY year DESC
      LIMIT 5
    `).all(...baseParams, ...itemParams) as { year: number; revenue: number; invoice_count: number }[]

    // ── 3. Revenue by Category ──
    const revenueByCategory = db.prepare(`
      SELECT
        COALESCE(pc.name, 'Uncategorized') as category_name,
        pc.id as category_id,
        COALESCE(SUM(ii.line_total), 0) as revenue,
        COUNT(DISTINCT i.id) as invoice_count,
        SUM(ii.quantity) as total_qty
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN products p ON p.id = ii.product_id
      LEFT JOIN product_categories pc ON pc.id = p.category_id
      WHERE ${whereClause}
        AND strftime('%Y', i.created_at) = ?
        ${itemJoinConditions}
      GROUP BY pc.id
      ORDER BY revenue DESC
      LIMIT 20
    `).all(...baseParams, year, ...itemParams) as { category_name: string; category_id: string | null; revenue: number; invoice_count: number; total_qty: number }[]

    // ── 4. Revenue by Client (top 20) ──
    const revenueByClient = db.prepare(`
      SELECT
        COALESCE(c.name, i.client_name, 'Unknown') as client_name,
        i.client_id,
        COALESCE(c.email, i.client_email) as client_email,
        COALESCE(c.thumbnail_path, c.image_path) as avatar_path,
        COALESCE(SUM(ii.line_total), 0) as revenue,
        COUNT(DISTINCT i.id) as invoice_count
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN clients c ON c.id = i.client_id
      LEFT JOIN products p ON p.id = ii.product_id
      WHERE ${whereClause}
        AND strftime('%Y', i.created_at) = ?
        ${itemJoinConditions}
      GROUP BY COALESCE(i.client_id, i.client_name)
      ORDER BY revenue DESC
      LIMIT 20
    `).all(...baseParams, year, ...itemParams) as { client_name: string; client_id: string | null; client_email: string | null; avatar_path: string | null; revenue: number; invoice_count: number }[]

    // ── 5. Revenue by Product (top 20) ──
    const revenueByProduct = db.prepare(`
      SELECT
        COALESCE(p.name, ii.item_name, ii.description) as product_name,
        ii.product_id,
        p.sku,
        p.type as product_type,
        COALESCE(pi.thumbnail_path, p.image_path) as image_path,
        COALESCE(SUM(ii.line_total), 0) as revenue,
        SUM(ii.quantity) as total_qty,
        COUNT(DISTINCT i.id) as invoice_count
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN products p ON p.id = ii.product_id
      LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
      WHERE ${whereClause}
        AND strftime('%Y', i.created_at) = ?
        ${itemJoinConditions}
      GROUP BY COALESCE(ii.product_id, ii.description)
      ORDER BY revenue DESC
      LIMIT 20
    `).all(...baseParams, year, ...itemParams) as { product_name: string; product_id: string | null; sku: string | null; product_type: string | null; image_path: string | null; revenue: number; total_qty: number; invoice_count: number }[]

    // ── 6. Revenue by Tax Rate ──
    const revenueByTaxRate = db.prepare(`
      SELECT
        ii.tax_rate_snapshot as tax_rate,
        COALESCE(SUM(ii.line_total), 0) as revenue,
        COALESCE(SUM(ii.tax_amount), 0) as tax_collected,
        COUNT(*) as item_count,
        COUNT(DISTINCT i.id) as invoice_count
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN products p ON p.id = ii.product_id
      WHERE ${whereClause}
        AND strftime('%Y', i.created_at) = ?
        ${itemJoinConditions}
      GROUP BY ii.tax_rate_snapshot
      ORDER BY revenue DESC
    `).all(...baseParams, year, ...itemParams) as { tax_rate: number; revenue: number; tax_collected: number; item_count: number; invoice_count: number }[]

    // ── 7. Summary totals ──
    const summary = db.prepare(`
      SELECT
        COALESCE(SUM(ii.line_total), 0) as total_revenue,
        COALESCE(SUM(ii.tax_amount), 0) as total_tax,
        COUNT(DISTINCT i.id) as total_invoices,
        COUNT(DISTINCT i.client_id) as unique_clients
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN products p ON p.id = ii.product_id
      WHERE ${whereClause}
        AND strftime('%Y', i.created_at) = ?
        ${itemJoinConditions}
    `).get(...baseParams, year, ...itemParams) as { total_revenue: number; total_tax: number; total_invoices: number; unique_clients: number }

    // ── 8. Available years ──
    const availableYears = db.prepare(`
      SELECT DISTINCT CAST(strftime('%Y', created_at) AS INTEGER) as year
      FROM invoices WHERE business_id = ?
      ORDER BY year DESC
    `).all(businessId) as { year: number }[]

    return NextResponse.json({
      currency,
      year: parseInt(year),
      summary,
      revenueByMonth,
      revenueByYear: revenueByYear.reverse(),
      revenueByCategory,
      revenueByClient,
      revenueByProduct,
      revenueByTaxRate,
      availableYears: availableYears.map(y => y.year),
    })
  } catch (error: any) {
    console.error("Revenue report error:", error)
    return NextResponse.json({ error: error.message || "Failed to load revenue report" }, { status: 500 })
  }
}
