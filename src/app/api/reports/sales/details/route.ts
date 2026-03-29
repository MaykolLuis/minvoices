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
    const mode = sp.get("mode") || "monthly"
    const tab = sp.get("tab") || "invoices"
    const period = sp.get("period") || "" // month_num or week_num

    if (!period) return NextResponse.json({ error: "Missing period parameter" }, { status: 400 })

    const biz = db.prepare("SELECT currency_code FROM businesses WHERE id = ?").get(businessId) as { currency_code: string } | undefined
    const currency = biz?.currency_code || "USD"

    const periodFilter = mode === "weekly"
      ? `CAST(strftime('%W', i.created_at) AS INTEGER) = ?`
      : `CAST(strftime('%m', i.created_at) AS INTEGER) = ?`

    if (tab === "invoices") {
      const invoices = db.prepare(`
        SELECT
          i.id, i.invoice_number, i.client_name, i.client_email, i.total_amount,
          i.currency_code, i.created_at, i.due_date,
          ist.name as status_name, ist.color as status_color,
          COALESCE(c.thumbnail_path, c.image_path) as client_avatar
        FROM invoices i
        LEFT JOIN invoice_status ist ON ist.id = i.status_id
        LEFT JOIN clients c ON c.id = i.client_id
        WHERE i.business_id = ? AND strftime('%Y', i.created_at) = ?
          AND ${periodFilter}
        ORDER BY i.created_at DESC
      `).all(businessId, year, parseInt(period)) as any[]

      return NextResponse.json({ currency, invoices })
    }

    // Products sold in period
    const products = db.prepare(`
      SELECT
        COALESCE(p.name, ii.item_name, ii.description) as product_name,
        ii.product_id,
        p.sku,
        COALESCE(pi.thumbnail_path, p.image_path) as image_path,
        SUM(ii.quantity) as total_qty,
        COALESCE(SUM(ii.line_total), 0) as total_amount,
        COUNT(DISTINCT i.id) as invoice_count
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id AND ii.product_id IS NOT NULL
      LEFT JOIN products p ON p.id = ii.product_id
      LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
      LEFT JOIN invoice_status ist ON ist.id = i.status_id
      WHERE i.business_id = ? AND strftime('%Y', i.created_at) = ?
        AND ${periodFilter}
        AND LOWER(ist.name) IN ('paid', 'sent', 'viewed', 'overdue', 'partial')
      GROUP BY COALESCE(ii.product_id, ii.description)
      ORDER BY total_amount DESC
    `).all(businessId, year, parseInt(period)) as any[]

    return NextResponse.json({ currency, products })
  } catch (error: any) {
    console.error("Sales details error:", error)
    return NextResponse.json({ error: error.message || "Failed to load details" }, { status: 500 })
  }
}
