import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const sp = request.nextUrl.searchParams
    const year = sp.get("year") || new Date().getFullYear().toString()

    const biz = db.prepare("SELECT currency_code FROM businesses WHERE id = ?").get(businessId) as { currency_code: string } | undefined
    const currency = biz?.currency_code || "USD"

    // Only count invoices with statuses that represent real sales
    const statusFilter = `LOWER(ist.name) IN ('paid', 'sent', 'viewed', 'overdue', 'partial')`

    // ── Available years ──
    const availableYears = db.prepare(`
      SELECT DISTINCT CAST(strftime('%Y', created_at) AS INTEGER) as year
      FROM invoices WHERE business_id = ?
      ORDER BY year DESC
    `).all(businessId) as { year: number }[]

    // ── Summary KPIs ──
    const summary = db.prepare(`
      SELECT
        COALESCE(SUM(ii.line_total), 0) as total_revenue,
        COALESCE(SUM(ii.quantity * COALESCE(p.cost_price, 0)), 0) as total_cogs,
        COALESCE(SUM(ii.line_total - ii.quantity * COALESCE(p.cost_price, 0)), 0) as total_gross_profit,
        COUNT(DISTINCT i.id) as total_invoices,
        COUNT(DISTINCT ii.product_id) as products_with_cost
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN products p ON p.id = ii.product_id
      LEFT JOIN invoice_status ist ON ist.id = i.status_id
      WHERE i.business_id = ? AND strftime('%Y', i.created_at) = ?
        AND ${statusFilter}
    `).get(businessId, year) as {
      total_revenue: number; total_cogs: number; total_gross_profit: number
      total_invoices: number; products_with_cost: number
    }

    // Count products that have cost_price set
    const costCoverage = db.prepare(`
      SELECT
        COUNT(DISTINCT ii.product_id) as products_sold,
        COUNT(DISTINCT CASE WHEN p.cost_price IS NOT NULL AND p.cost_price > 0 THEN ii.product_id END) as products_with_cost
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id AND ii.product_id IS NOT NULL
      LEFT JOIN products p ON p.id = ii.product_id
      LEFT JOIN invoice_status ist ON ist.id = i.status_id
      WHERE i.business_id = ? AND strftime('%Y', i.created_at) = ?
        AND ${statusFilter}
    `).get(businessId, year) as { products_sold: number; products_with_cost: number }

    // ── Margin by Month ──
    const marginByMonth = db.prepare(`
      SELECT
        CAST(strftime('%m', i.created_at) AS INTEGER) as month_num,
        CASE CAST(strftime('%m', i.created_at) AS INTEGER)
          WHEN 1 THEN 'Jan' WHEN 2 THEN 'Feb' WHEN 3 THEN 'Mar'
          WHEN 4 THEN 'Apr' WHEN 5 THEN 'May' WHEN 6 THEN 'Jun'
          WHEN 7 THEN 'Jul' WHEN 8 THEN 'Aug' WHEN 9 THEN 'Sep'
          WHEN 10 THEN 'Oct' WHEN 11 THEN 'Nov' WHEN 12 THEN 'Dec'
        END as month_name,
        COALESCE(SUM(ii.line_total), 0) as revenue,
        COALESCE(SUM(ii.quantity * COALESCE(p.cost_price, 0)), 0) as cogs,
        COALESCE(SUM(ii.line_total - ii.quantity * COALESCE(p.cost_price, 0)), 0) as gross_profit,
        COUNT(DISTINCT i.id) as invoice_count
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN products p ON p.id = ii.product_id
      LEFT JOIN invoice_status ist ON ist.id = i.status_id
      WHERE i.business_id = ? AND strftime('%Y', i.created_at) = ?
        AND ${statusFilter}
      GROUP BY month_num
      ORDER BY month_num
    `).all(businessId, year) as {
      month_num: number; month_name: string; revenue: number; cogs: number
      gross_profit: number; invoice_count: number
    }[]

    // ── Most Profitable Products (top 20) ──
    const mostProfitable = db.prepare(`
      SELECT
        COALESCE(p.name, ii.item_name, ii.description) as product_name,
        ii.product_id,
        p.sku,
        COALESCE(pi.thumbnail_path, p.image_path) as image_path,
        p.cost_price,
        p.default_unit_price as sell_price,
        COALESCE(SUM(ii.line_total), 0) as revenue,
        COALESCE(SUM(ii.quantity * COALESCE(p.cost_price, 0)), 0) as cogs,
        COALESCE(SUM(ii.line_total - ii.quantity * COALESCE(p.cost_price, 0)), 0) as gross_profit,
        SUM(ii.quantity) as total_qty,
        COUNT(DISTINCT i.id) as invoice_count
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id AND ii.product_id IS NOT NULL
      LEFT JOIN products p ON p.id = ii.product_id
      LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
      LEFT JOIN invoice_status ist ON ist.id = i.status_id
      WHERE i.business_id = ? AND strftime('%Y', i.created_at) = ?
        AND ${statusFilter}
      GROUP BY COALESCE(ii.product_id, ii.description)
      ORDER BY gross_profit DESC
      LIMIT 20
    `).all(businessId, year) as {
      product_name: string; product_id: string | null; sku: string | null
      image_path: string | null; cost_price: number | null; sell_price: number | null
      revenue: number; cogs: number; gross_profit: number; total_qty: number; invoice_count: number
    }[]

    // ── Worst Margin Products (bottom 20, only those with cost_price) ──
    const worstMargin = db.prepare(`
      SELECT
        COALESCE(p.name, ii.item_name, ii.description) as product_name,
        ii.product_id,
        p.sku,
        COALESCE(pi.thumbnail_path, p.image_path) as image_path,
        p.cost_price,
        p.default_unit_price as sell_price,
        COALESCE(SUM(ii.line_total), 0) as revenue,
        COALESCE(SUM(ii.quantity * COALESCE(p.cost_price, 0)), 0) as cogs,
        COALESCE(SUM(ii.line_total - ii.quantity * COALESCE(p.cost_price, 0)), 0) as gross_profit,
        SUM(ii.quantity) as total_qty,
        COUNT(DISTINCT i.id) as invoice_count
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id AND ii.product_id IS NOT NULL
      LEFT JOIN products p ON p.id = ii.product_id
      LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
      LEFT JOIN invoice_status ist ON ist.id = i.status_id
      WHERE i.business_id = ? AND strftime('%Y', i.created_at) = ?
        AND ${statusFilter}
        AND p.cost_price IS NOT NULL AND p.cost_price > 0
      GROUP BY COALESCE(ii.product_id, ii.description)
      HAVING revenue > 0
      ORDER BY (CAST(gross_profit AS REAL) / revenue) ASC
      LIMIT 20
    `).all(businessId, year) as {
      product_name: string; product_id: string | null; sku: string | null
      image_path: string | null; cost_price: number | null; sell_price: number | null
      revenue: number; cogs: number; gross_profit: number; total_qty: number; invoice_count: number
    }[]

    // ── Profit per Client (top 20) ──
    const profitByClient = db.prepare(`
      SELECT
        COALESCE(c.name, i.client_name, 'Unknown') as client_name,
        i.client_id,
        COALESCE(c.email, i.client_email) as client_email,
        COALESCE(c.thumbnail_path, c.image_path) as avatar_path,
        COALESCE(SUM(ii.line_total), 0) as revenue,
        COALESCE(SUM(ii.quantity * COALESCE(p.cost_price, 0)), 0) as cogs,
        COALESCE(SUM(ii.line_total - ii.quantity * COALESCE(p.cost_price, 0)), 0) as gross_profit,
        COUNT(DISTINCT i.id) as invoice_count
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id
      LEFT JOIN products p ON p.id = ii.product_id
      LEFT JOIN clients c ON c.id = i.client_id
      LEFT JOIN invoice_status ist ON ist.id = i.status_id
      WHERE i.business_id = ? AND strftime('%Y', i.created_at) = ?
        AND ${statusFilter}
      GROUP BY COALESCE(i.client_id, i.client_name)
      ORDER BY gross_profit DESC
      LIMIT 20
    `).all(businessId, year) as {
      client_name: string; client_id: string | null; client_email: string | null
      avatar_path: string | null; revenue: number; cogs: number; gross_profit: number; invoice_count: number
    }[]

    const grossMarginPct = summary.total_revenue > 0
      ? (summary.total_gross_profit / summary.total_revenue) * 100
      : 0

    return NextResponse.json({
      currency,
      year: parseInt(year),
      availableYears: availableYears.map(y => y.year),
      summary: {
        ...summary,
        gross_margin_pct: Math.round(grossMarginPct * 10) / 10,
      },
      costCoverage,
      marginByMonth,
      mostProfitable,
      worstMargin,
      profitByClient,
    })
  } catch (error: any) {
    console.error("Margin report error:", error)
    return NextResponse.json({ error: error.message || "Failed to load margin report" }, { status: 500 })
  }
}
