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
    const mode = sp.get("mode") || "monthly" // monthly | weekly
    const tab = sp.get("tab") || "invoices" // invoices | products

    const biz = db.prepare("SELECT currency_code FROM businesses WHERE id = ?").get(businessId) as { currency_code: string } | undefined
    const currency = biz?.currency_code || "USD"

    // ── Available years ──
    const availableYears = db.prepare(`
      SELECT DISTINCT CAST(strftime('%Y', created_at) AS INTEGER) as year
      FROM invoices WHERE business_id = ?
      ORDER BY year DESC
    `).all(businessId) as { year: number }[]

    if (tab === "invoices") {
      if (mode === "weekly") {
        // Weekly invoice summary
        const rows = db.prepare(`
          SELECT
            CAST(strftime('%W', i.created_at) AS INTEGER) as week_num,
            MIN(date(i.created_at, 'weekday 1', '-7 days')) as week_start,
            COUNT(*) as invoice_count,
            COALESCE(SUM(i.total_amount), 0) as total_amount,
            COUNT(DISTINCT i.client_id) as unique_clients,
            COALESCE(SUM(CASE WHEN LOWER(ist.name) IN ('paid') THEN i.total_amount ELSE 0 END), 0) as paid_amount,
            COALESCE(SUM(CASE WHEN LOWER(ist.name) IN ('paid') THEN 1 ELSE 0 END), 0) as paid_count,
            COALESCE(SUM(CASE WHEN LOWER(ist.name) IN ('sent', 'viewed', 'overdue') THEN 1 ELSE 0 END), 0) as pending_count
          FROM invoices i
          LEFT JOIN invoice_status ist ON ist.id = i.status_id
          WHERE i.business_id = ? AND strftime('%Y', i.created_at) = ?
          GROUP BY week_num
          ORDER BY week_num
        `).all(businessId, year) as any[]

        return NextResponse.json({ currency, year: parseInt(year), mode, tab, availableYears: availableYears.map(y => y.year), rows })
      }

      // Monthly invoice summary
      const rows = db.prepare(`
        SELECT
          CAST(strftime('%m', i.created_at) AS INTEGER) as month_num,
          CASE CAST(strftime('%m', i.created_at) AS INTEGER)
            WHEN 1 THEN 'January' WHEN 2 THEN 'February' WHEN 3 THEN 'March'
            WHEN 4 THEN 'April' WHEN 5 THEN 'May' WHEN 6 THEN 'June'
            WHEN 7 THEN 'July' WHEN 8 THEN 'August' WHEN 9 THEN 'September'
            WHEN 10 THEN 'October' WHEN 11 THEN 'November' WHEN 12 THEN 'December'
          END as period_label,
          COUNT(*) as invoice_count,
          COALESCE(SUM(i.total_amount), 0) as total_amount,
          COUNT(DISTINCT i.client_id) as unique_clients,
          COALESCE(SUM(CASE WHEN LOWER(ist.name) IN ('paid') THEN i.total_amount ELSE 0 END), 0) as paid_amount,
          COALESCE(SUM(CASE WHEN LOWER(ist.name) IN ('paid') THEN 1 ELSE 0 END), 0) as paid_count,
          COALESCE(SUM(CASE WHEN LOWER(ist.name) IN ('sent', 'viewed', 'overdue') THEN 1 ELSE 0 END), 0) as pending_count
        FROM invoices i
        LEFT JOIN invoice_status ist ON ist.id = i.status_id
        WHERE i.business_id = ? AND strftime('%Y', i.created_at) = ?
        GROUP BY month_num
        ORDER BY month_num
      `).all(businessId, year) as any[]

      return NextResponse.json({ currency, year: parseInt(year), mode, tab, availableYears: availableYears.map(y => y.year), rows })
    }

    // tab === "products"
    if (mode === "weekly") {
      const rows = db.prepare(`
        SELECT
          CAST(strftime('%W', i.created_at) AS INTEGER) as week_num,
          MIN(date(i.created_at, 'weekday 1', '-7 days')) as week_start,
          COUNT(DISTINCT ii.product_id) as unique_products,
          COALESCE(SUM(ii.quantity), 0) as total_qty,
          COALESCE(SUM(ii.line_total), 0) as total_amount
        FROM invoices i
        JOIN invoice_items ii ON ii.invoice_id = i.id AND ii.product_id IS NOT NULL
        LEFT JOIN invoice_status ist ON ist.id = i.status_id
        WHERE i.business_id = ? AND strftime('%Y', i.created_at) = ?
          AND LOWER(ist.name) IN ('paid', 'sent', 'viewed', 'overdue', 'partial')
        GROUP BY week_num
        ORDER BY week_num
      `).all(businessId, year) as any[]

      return NextResponse.json({ currency, year: parseInt(year), mode, tab, availableYears: availableYears.map(y => y.year), rows })
    }

    // Products monthly
    const rows = db.prepare(`
      SELECT
        CAST(strftime('%m', i.created_at) AS INTEGER) as month_num,
        CASE CAST(strftime('%m', i.created_at) AS INTEGER)
          WHEN 1 THEN 'January' WHEN 2 THEN 'February' WHEN 3 THEN 'March'
          WHEN 4 THEN 'April' WHEN 5 THEN 'May' WHEN 6 THEN 'June'
          WHEN 7 THEN 'July' WHEN 8 THEN 'August' WHEN 9 THEN 'September'
          WHEN 10 THEN 'October' WHEN 11 THEN 'November' WHEN 12 THEN 'December'
        END as period_label,
        COUNT(DISTINCT ii.product_id) as unique_products,
        COALESCE(SUM(ii.quantity), 0) as total_qty,
        COALESCE(SUM(ii.line_total), 0) as total_amount
      FROM invoices i
      JOIN invoice_items ii ON ii.invoice_id = i.id AND ii.product_id IS NOT NULL
      LEFT JOIN invoice_status ist ON ist.id = i.status_id
      WHERE i.business_id = ? AND strftime('%Y', i.created_at) = ?
        AND LOWER(ist.name) IN ('paid', 'sent', 'viewed', 'overdue', 'partial')
      GROUP BY month_num
      ORDER BY month_num
    `).all(businessId, year) as any[]

    return NextResponse.json({ currency, year: parseInt(year), mode, tab, availableYears: availableYears.map(y => y.year), rows })
  } catch (error: any) {
    console.error("Sales report error:", error)
    return NextResponse.json({ error: error.message || "Failed to load sales report" }, { status: 500 })
  }
}
