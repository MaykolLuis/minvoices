import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const sp = request.nextUrl.searchParams
    const type = sp.get("type") // "product" | "client"
    const id = sp.get("id")
    const year = sp.get("year") || new Date().getFullYear().toString()

    if (!type || !id) return NextResponse.json({ error: "Missing type or id" }, { status: 400 })

    const biz = db.prepare("SELECT currency_code FROM businesses WHERE id = ?").get(businessId) as { currency_code: string } | undefined
    const currency = biz?.currency_code || "USD"

    // Status filter: paid/sent invoices
    const statusFilter = `EXISTS (SELECT 1 FROM invoice_status ist WHERE ist.id = i.status_id AND LOWER(ist.name) IN ('paid', 'sent', 'partial'))`

    if (type === "product") {
      // Product info
      const product = db.prepare(`
        SELECT p.id, p.name, p.sku, p.description, p.default_unit_price, p.cost_price, p.type,
               p.track_inventory, p.stock_on_hand,
               COALESCE(pi.thumbnail_path, p.image_path) as image_path,
               pc.name as category_name, u.name as unit_name
        FROM products p
        LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
        LEFT JOIN product_categories pc ON pc.id = p.category_id
        LEFT JOIN units u ON u.id = p.unit_id
        WHERE p.id = ? AND p.business_id = ?
      `).get(id, businessId) as any
      if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 })

      // Sales by month
      const salesByMonth = db.prepare(`
        SELECT strftime('%m', i.created_at) as month_num,
               CASE strftime('%m', i.created_at)
                 WHEN '01' THEN 'Jan' WHEN '02' THEN 'Feb' WHEN '03' THEN 'Mar'
                 WHEN '04' THEN 'Apr' WHEN '05' THEN 'May' WHEN '06' THEN 'Jun'
                 WHEN '07' THEN 'Jul' WHEN '08' THEN 'Aug' WHEN '09' THEN 'Sep'
                 WHEN '10' THEN 'Oct' WHEN '11' THEN 'Nov' WHEN '12' THEN 'Dec'
               END as month_name,
               SUM(ii.quantity) as total_qty,
               SUM(ii.line_total) as revenue,
               COUNT(DISTINCT i.id) as invoice_count
        FROM invoice_items ii
        JOIN invoices i ON i.id = ii.invoice_id
        WHERE ii.product_id = ? AND i.business_id = ? AND strftime('%Y', i.created_at) = ? AND ${statusFilter}
        GROUP BY month_num
        ORDER BY month_num
      `).all(id, businessId, year) as any[]

      // Top clients buying this product
      const topClients = db.prepare(`
        SELECT c.id as client_id, c.name as client_name, c.email as client_email,
               COALESCE(c.thumbnail_path, c.image_path) as avatar_path,
               SUM(ii.quantity) as total_qty,
               SUM(ii.line_total) as revenue,
               COUNT(DISTINCT i.id) as invoice_count
        FROM invoice_items ii
        JOIN invoices i ON i.id = ii.invoice_id
        LEFT JOIN clients c ON c.id = i.client_id
        WHERE ii.product_id = ? AND i.business_id = ? AND strftime('%Y', i.created_at) = ? AND ${statusFilter}
        GROUP BY c.id
        ORDER BY revenue DESC
        LIMIT 20
      `).all(id, businessId, year) as any[]

      // Recent invoices containing this product
      const recentInvoices = db.prepare(`
        SELECT i.id, i.invoice_number, i.created_at, i.total_amount, i.currency_code,
               c.name as client_name, COALESCE(c.thumbnail_path, c.image_path) as client_avatar,
               ist.name as status_name, ist.color as status_color,
               ii.quantity, ii.unit_price, ii.line_total
        FROM invoice_items ii
        JOIN invoices i ON i.id = ii.invoice_id
        LEFT JOIN clients c ON c.id = i.client_id
        LEFT JOIN invoice_status ist ON ist.id = i.status_id
        WHERE ii.product_id = ? AND i.business_id = ? AND strftime('%Y', i.created_at) = ? AND ${statusFilter}
        ORDER BY i.created_at DESC
        LIMIT 50
      `).all(id, businessId, year) as any[]

      // Summary KPIs
      const summary = db.prepare(`
        SELECT COALESCE(SUM(ii.quantity), 0) as total_qty,
               COALESCE(SUM(ii.line_total), 0) as total_revenue,
               COUNT(DISTINCT i.id) as total_invoices,
               COUNT(DISTINCT i.client_id) as unique_clients,
               COALESCE(AVG(ii.unit_price), 0) as avg_unit_price
        FROM invoice_items ii
        JOIN invoices i ON i.id = ii.invoice_id
        WHERE ii.product_id = ? AND i.business_id = ? AND strftime('%Y', i.created_at) = ? AND ${statusFilter}
      `).get(id, businessId, year) as any

      const costPrice = product.cost_price || 0
      const cogs = costPrice * (summary.total_qty || 0)
      const grossProfit = (summary.total_revenue || 0) - cogs
      const grossMargin = summary.total_revenue > 0 ? (grossProfit / summary.total_revenue) * 100 : 0

      // Available years
      const yearsRows = db.prepare(`
        SELECT DISTINCT strftime('%Y', i.created_at) as yr
        FROM invoice_items ii JOIN invoices i ON i.id = ii.invoice_id
        WHERE ii.product_id = ? AND i.business_id = ?
        ORDER BY yr DESC
      `).all(id, businessId) as { yr: string }[]

      return NextResponse.json({
        type: "product",
        currency,
        year,
        availableYears: yearsRows.map(r => Number(r.yr)),
        entity: product,
        summary: { ...summary, cogs, gross_profit: grossProfit, gross_margin: grossMargin },
        salesByMonth,
        topClients,
        recentInvoices,
      })
    }

    if (type === "client") {
      // Client info
      const client = db.prepare(`
        SELECT c.id, c.name, c.company_name, c.email, c.phone,
               COALESCE(c.thumbnail_path, c.image_path) as image_path,
               c.city, c.country, c.vat_number
        FROM clients c
        WHERE c.id = ? AND c.business_id = ?
      `).get(id, businessId) as any
      if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 })

      // Sales by month
      const salesByMonth = db.prepare(`
        SELECT strftime('%m', i.created_at) as month_num,
               CASE strftime('%m', i.created_at)
                 WHEN '01' THEN 'Jan' WHEN '02' THEN 'Feb' WHEN '03' THEN 'Mar'
                 WHEN '04' THEN 'Apr' WHEN '05' THEN 'May' WHEN '06' THEN 'Jun'
                 WHEN '07' THEN 'Jul' WHEN '08' THEN 'Aug' WHEN '09' THEN 'Sep'
                 WHEN '10' THEN 'Oct' WHEN '11' THEN 'Nov' WHEN '12' THEN 'Dec'
               END as month_name,
               COALESCE(SUM(i.total_amount), 0) as revenue,
               COUNT(i.id) as invoice_count
        FROM invoices i
        WHERE i.client_id = ? AND i.business_id = ? AND strftime('%Y', i.created_at) = ? AND ${statusFilter}
        GROUP BY month_num
        ORDER BY month_num
      `).all(id, businessId, year) as any[]

      // Top products bought by this client
      const topProducts = db.prepare(`
        SELECT p.id as product_id, p.name as product_name, p.sku,
               COALESCE(pi.thumbnail_path, p.image_path) as image_path,
               SUM(ii.quantity) as total_qty,
               SUM(ii.line_total) as revenue,
               COUNT(DISTINCT i.id) as invoice_count
        FROM invoice_items ii
        JOIN invoices i ON i.id = ii.invoice_id
        LEFT JOIN products p ON p.id = ii.product_id
        LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
        WHERE i.client_id = ? AND i.business_id = ? AND ii.product_id IS NOT NULL
              AND strftime('%Y', i.created_at) = ? AND ${statusFilter}
        GROUP BY p.id
        ORDER BY revenue DESC
        LIMIT 20
      `).all(id, businessId, year) as any[]

      // Recent invoices for this client
      const recentInvoices = db.prepare(`
        SELECT i.id, i.invoice_number, i.created_at, i.total_amount, i.currency_code,
               ist.name as status_name, ist.color as status_color
        FROM invoices i
        LEFT JOIN invoice_status ist ON ist.id = i.status_id
        WHERE i.client_id = ? AND i.business_id = ? AND strftime('%Y', i.created_at) = ? AND ${statusFilter}
        ORDER BY i.created_at DESC
        LIMIT 50
      `).all(id, businessId, year) as any[]

      // Summary KPIs
      const summary = db.prepare(`
        SELECT COALESCE(SUM(i.total_amount), 0) as total_revenue,
               COUNT(i.id) as total_invoices,
               COALESCE(AVG(i.total_amount), 0) as avg_invoice_amount
        FROM invoices i
        WHERE i.client_id = ? AND i.business_id = ? AND strftime('%Y', i.created_at) = ? AND ${statusFilter}
      `).get(id, businessId, year) as any

      // Products count
      const productCount = db.prepare(`
        SELECT COUNT(DISTINCT ii.product_id) as count
        FROM invoice_items ii
        JOIN invoices i ON i.id = ii.invoice_id
        WHERE i.client_id = ? AND i.business_id = ? AND ii.product_id IS NOT NULL
              AND strftime('%Y', i.created_at) = ? AND ${statusFilter}
      `).get(id, businessId, year) as { count: number }

      // Available years
      const yearsRows = db.prepare(`
        SELECT DISTINCT strftime('%Y', i.created_at) as yr
        FROM invoices i
        WHERE i.client_id = ? AND i.business_id = ?
        ORDER BY yr DESC
      `).all(id, businessId) as { yr: string }[]

      return NextResponse.json({
        type: "client",
        currency,
        year,
        availableYears: yearsRows.map(r => Number(r.yr)),
        entity: client,
        summary: { ...summary, unique_products: productCount.count },
        salesByMonth,
        topProducts,
        recentInvoices,
      })
    }

    return NextResponse.json({ error: "Invalid type" }, { status: 400 })
  } catch (err: any) {
    console.error("Generate report error:", err)
    return NextResponse.json({ error: err.message || "Server error" }, { status: 500 })
  }
}
