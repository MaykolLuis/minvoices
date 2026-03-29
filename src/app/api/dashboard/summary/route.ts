import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const today = new Date().toISOString().split("T")[0]
    const now = new Date()
    const thisMonthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const lastMonthStart = `${lastMonth.getFullYear()}-${String(lastMonth.getMonth() + 1).padStart(2, "0")}-01`
    const lastMonthEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`
    const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]

    // YoY: same month last year
    const lastYearSameMonthStart = `${now.getFullYear() - 1}-${String(now.getMonth() + 1).padStart(2, "0")}-01`
    const lastYearSameMonthEnd = new Date(now.getFullYear() - 1, now.getMonth() + 1, 1).toISOString().split("T")[0]

    // Get excluded status IDs (paid, cancelled, refunded, draft)
    const excludedStatuses = db.prepare(
      "SELECT id, LOWER(name) as lname FROM invoice_status WHERE LOWER(name) IN ('paid', 'cancelled', 'refunded', 'draft') AND business_id = ?"
    ).all(businessId) as { id: string; lname: string }[]
    const excludedIds = excludedStatuses.map(s => s.id)
    const paidStatusIds = excludedStatuses.filter(s => s.lname === "paid").map(s => s.id)
    const placeholders = excludedIds.length > 0 ? excludedIds.map(() => "?").join(",") : "'__none__'"
    const paidPlaceholders = paidStatusIds.length > 0 ? paidStatusIds.map(() => "?").join(",") : "'__none__'"

    // Get business currency
    const biz = db.prepare("SELECT currency_code FROM businesses WHERE id = ?").get(businessId) as { currency_code: string } | undefined
    const currency = biz?.currency_code || "CZK"

    // ── KPI: Unpaid invoices ──
    const unpaid = db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as total
      FROM invoices WHERE business_id = ?
      AND (status_id IS NULL OR status_id NOT IN (${placeholders}))
    `).get(businessId, ...excludedIds) as { count: number; total: number }

    // ── KPI: Overdue invoices ──
    const overdue = db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as total
      FROM invoices WHERE business_id = ?
      AND due_date IS NOT NULL AND DATE(due_date) <= DATE(?)
      AND (status_id IS NULL OR status_id NOT IN (${placeholders}))
    `).get(businessId, today, ...excludedIds) as { count: number; total: number }

    // ── KPI: Income this month (paid invoices created this month) ──
    const incomeThisMonth = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as total
      FROM invoices WHERE business_id = ?
      AND status_id IN (${paidPlaceholders})
      AND created_at >= ?
    `).get(businessId, ...paidStatusIds, thisMonthStart) as { total: number }

    // ── KPI: Income last month ──
    const incomeLastMonth = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as total
      FROM invoices WHERE business_id = ?
      AND status_id IN (${paidPlaceholders})
      AND created_at >= ? AND created_at < ?
    `).get(businessId, ...paidStatusIds, lastMonthStart, lastMonthEnd) as { total: number }

    // ── KPI: Income same month last year (for YoY) ──
    const incomeLastYearSameMonth = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as total
      FROM invoices WHERE business_id = ?
      AND status_id IN (${paidPlaceholders})
      AND created_at >= ? AND created_at < ?
    `).get(businessId, ...paidStatusIds, lastYearSameMonthStart, lastYearSameMonthEnd) as { total: number }

    const yoyChange = incomeLastYearSameMonth.total > 0
      ? ((incomeThisMonth.total - incomeLastYearSameMonth.total) / incomeLastYearSameMonth.total) * 100
      : null

    // ── KPI: Inventory value ──
    const inventoryValue = db.prepare(`
      SELECT COALESCE(SUM(b.quantity * COALESCE(p.cost_price, 0)), 0) as total
      FROM inventory_balances b
      JOIN products p ON p.id = b.product_id
        AND p.business_id = ?
        AND p.type = 'physical'
        AND p.track_inventory = 1
        AND p.is_active = 1
        AND p.archived_at IS NULL
        AND (p.currency_code IS NULL OR p.currency_code = '' OR p.currency_code = ?)
      WHERE b.business_id = ? AND b.quantity > 0
    `).get(businessId, currency, businessId) as { total: number }

    // ── KPI: Low stock count ──
    const lowStock = db.prepare(`
      SELECT COUNT(*) as count FROM products
      WHERE business_id = ? AND is_active = 1
        AND type IN ('physical', 'product')
        AND track_inventory = 1
        AND low_stock_enabled = 1
        AND low_stock_threshold IS NOT NULL
        AND stock_on_hand <= low_stock_threshold
    `).get(businessId) as { count: number }

    // ── KPI: Critical stock (stock_on_hand = 0 for tracked products) ──
    const criticalStock = db.prepare(`
      SELECT COUNT(*) as count FROM products
      WHERE business_id = ? AND is_active = 1
        AND type IN ('physical', 'product')
        AND track_inventory = 1
        AND stock_on_hand <= 0
    `).get(businessId) as { count: number }

    // ── Top 5 overdue clients ──
    const overdueClients = db.prepare(`
      SELECT
        client_name,
        client_id,
        COUNT(*) as invoice_count,
        COALESCE(SUM(total_amount), 0) as total_overdue,
        MIN(due_date) as oldest_due_date
      FROM invoices
      WHERE business_id = ?
        AND due_date IS NOT NULL AND DATE(due_date) <= DATE(?)
        AND (status_id IS NULL OR status_id NOT IN (${placeholders}))
        AND client_name IS NOT NULL
      GROUP BY COALESCE(client_id, client_name)
      ORDER BY total_overdue DESC
      LIMIT 5
    `).all(businessId, today, ...excludedIds) as {
      client_name: string
      client_id: string | null
      invoice_count: number
      total_overdue: number
      oldest_due_date: string
    }[]

    // Compute days overdue
    const overdueClientsWithDays = overdueClients.map(c => ({
      ...c,
      days_overdue: Math.floor((Date.now() - new Date(c.oldest_due_date).getTime()) / (1000 * 60 * 60 * 24)),
    }))

    // ── Cashflow forecast (next 30 days) ──
    const cashflowExpected = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as total
      FROM invoices WHERE business_id = ?
      AND due_date IS NOT NULL AND DATE(due_date) >= DATE(?) AND DATE(due_date) <= DATE(?)
      AND (status_id IS NULL OR status_id NOT IN (${placeholders}))
    `).get(businessId, today, thirtyDaysFromNow, ...excludedIds) as { total: number }

    const cashflowOverdue = overdue.total

    // ── Recent activity (last 5 events) ──
    const recentActivity = db.prepare(`
      SELECT
        a.id, a.action, a.details, a.created_at,
        a.ip_address, a.user_agent,
        u.name as user_name, u.email as user_email,
        u.thumbnail_path as user_thumbnail, u.profile_image as user_profile_image,
        COALESCE(ub.role, 'employee') as user_role
      FROM audit_logs a
      JOIN users u ON u.id = a.user_id
      LEFT JOIN user_businesses ub ON ub.user_id = u.id AND ub.business_id = ?
      WHERE (a.business_id = ? OR a.business_id IS NULL)
        AND a.archived_at IS NULL
      ORDER BY datetime(a.created_at) DESC
      LIMIT 5
    `).all(businessId, businessId) as {
      id: string
      action: string
      details: string | null
      created_at: string
      ip_address: string | null
      user_agent: string | null
      user_name: string
      user_email: string
      user_thumbnail: string | null
      user_profile_image: string | null
      user_role: string
    }[]

    // ── Total counts ──
    const totalInvoices = db.prepare("SELECT COUNT(*) as count FROM invoices WHERE business_id = ?").get(businessId) as { count: number }
    const totalClients = db.prepare("SELECT COUNT(*) as count FROM clients WHERE business_id = ? AND archived_at IS NULL").get(businessId) as { count: number }
    const totalProducts = db.prepare("SELECT COUNT(*) as count FROM products WHERE business_id = ? AND is_active = 1").get(businessId) as { count: number }

    // ── Client stats ──
    const clientStats = db.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN archived_at IS NULL THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN archived_at IS NOT NULL THEN 1 ELSE 0 END) as archived,
        SUM(CASE WHEN archived_at IS NULL AND created_at >= ? THEN 1 ELSE 0 END) as new_this_month
      FROM clients WHERE business_id = ?
    `).get(thisMonthStart, businessId) as { total: number; active: number; archived: number; new_this_month: number }

    // ── Product & Bundle stats ──
    const productStats = db.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN type = 'physical' THEN 1 ELSE 0 END) as physical,
        SUM(CASE WHEN type = 'service' THEN 1 ELSE 0 END) as services,
        SUM(CASE WHEN type = 'digital' THEN 1 ELSE 0 END) as digital,
        SUM(CASE WHEN track_inventory = 1 AND stock_on_hand <= 0 AND type IN ('physical','product') THEN 1 ELSE 0 END) as out_of_stock,
        SUM(CASE WHEN track_inventory = 1 AND low_stock_enabled = 1 AND low_stock_threshold IS NOT NULL AND stock_on_hand <= low_stock_threshold AND stock_on_hand > 0 THEN 1 ELSE 0 END) as low_stock,
        SUM(CASE WHEN archived_at IS NOT NULL THEN 1 ELSE 0 END) as archived
      FROM products WHERE business_id = ? AND is_active = 1
    `).get(businessId) as { total: number; physical: number; services: number; digital: number; out_of_stock: number; low_stock: number; archived: number }

    const bundleStats = db.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN status = 'archived' THEN 1 ELSE 0 END) as inactive
      FROM bundles WHERE business_id = ?
    `).get(businessId) as { total: number; active: number; inactive: number }

    const topCategories = db.prepare(`
      SELECT pc.name, COUNT(p.id) as product_count
      FROM products p
      JOIN product_categories pc ON pc.id = p.category_id
      WHERE p.business_id = ? AND p.is_active = 1
      GROUP BY pc.id
      ORDER BY product_count DESC
      LIMIT 5
    `).all(businessId) as { name: string; product_count: number }[]

    // ── Invoice status breakdown ──
    const invoiceStatusBreakdown = db.prepare(`
      SELECT
        COALESCE(s.name, 'Draft') as status_name,
        s.color as status_color,
        COUNT(*) as count,
        COALESCE(SUM(i.total_amount), 0) as total_amount
      FROM invoices i
      LEFT JOIN invoice_status s ON s.id = i.status_id
      WHERE i.business_id = ?
      GROUP BY COALESCE(s.name, 'Draft')
      ORDER BY count DESC
    `).all(businessId) as { status_name: string; status_color: string | null; count: number; total_amount: number }[]

    // ── Recent invoices (last 8) ──
    const recentInvoices = db.prepare(`
      SELECT
        i.id, i.invoice_number, i.client_name, i.total_amount,
        i.due_date, i.created_at, i.currency_code, i.status_id,
        s.name as status_name, s.color as status_color
      FROM invoices i
      LEFT JOIN invoice_status s ON s.id = i.status_id
      WHERE i.business_id = ?
      ORDER BY datetime(i.created_at) DESC
      LIMIT 8
    `).all(businessId) as {
      id: string; invoice_number: string; client_name: string | null
      total_amount: number; due_date: string | null; created_at: string
      currency_code: string | null; status_id: string | null
      status_name: string | null; status_color: string | null
    }[]

    // ── Best selling products (last 30 days by decrease movements) ──
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const bestSellingProducts = db.prepare(`
      SELECT
        p.id, p.name, p.sku,
        COALESCE(pi.thumbnail_path, p.image_path) as thumbnail_path,
        COALESCE(SUM(m.quantity), 0) as qty_sold,
        COUNT(DISTINCT m.id) as sale_count
      FROM inventory_movements m
      JOIN products p ON p.id = m.product_id
      LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
      WHERE m.business_id = ?
        AND m.movement_type = 'decrease'
        AND m.created_at >= ?
      GROUP BY m.product_id
      ORDER BY qty_sold DESC
      LIMIT 8
    `).all(businessId, thirtyDaysAgo) as {
      id: string; name: string; sku: string | null
      thumbnail_path: string | null; qty_sold: number; sale_count: number
    }[]

    // ── Best clients by revenue (all time, paid invoices) ──
    const bestClients = db.prepare(`
      SELECT
        COALESCE(i.client_name, 'Unknown') as client_name,
        i.client_id,
        c.thumbnail_path as client_thumbnail,
        COUNT(*) as invoice_count,
        COALESCE(SUM(i.total_amount), 0) as total_revenue
      FROM invoices i
      JOIN invoice_status s ON s.id = i.status_id
      LEFT JOIN clients c ON c.id = i.client_id
      WHERE i.business_id = ?
        AND LOWER(s.name) = 'paid'
        AND i.client_name IS NOT NULL
      GROUP BY COALESCE(i.client_id, i.client_name)
      ORDER BY total_revenue DESC
      LIMIT 10
    `).all(businessId) as {
      client_name: string
      client_id: string | null
      client_thumbnail: string | null
      invoice_count: number
      total_revenue: number
    }[]

    // ── Payment method distribution ──
    const paymentMethodStats = db.prepare(`
      SELECT
        COALESCE(pm.name, 'Not specified') as method_name,
        COUNT(*) as invoice_count,
        COALESCE(SUM(i.total_amount), 0) as total_amount
      FROM invoices i
      LEFT JOIN payment_methods pm ON pm.id = i.payment_method_id
      WHERE i.business_id = ?
      GROUP BY COALESCE(pm.name, 'Not specified')
      ORDER BY invoice_count DESC
    `).all(businessId) as {
      method_name: string; invoice_count: number; total_amount: number
    }[]

    return NextResponse.json({
      currency,
      kpis: {
        unpaid: { count: unpaid.count, total: unpaid.total },
        overdue: { count: overdue.count, total: overdue.total },
        incomeThisMonth: incomeThisMonth.total,
        incomeLastMonth: incomeLastMonth.total,
        yoyChange,
        inventoryValue: inventoryValue.total,
        lowStockCount: lowStock.count,
        criticalStockCount: criticalStock.count,
        totalInvoices: totalInvoices.count,
        totalClients: totalClients.count,
        totalProducts: totalProducts.count,
      },
      overdueClients: overdueClientsWithDays,
      cashflow: {
        expected: cashflowExpected.total,
        overdue: cashflowOverdue,
      },
      recentActivity,
      recentInvoices,
      bestSellingProducts,
      bestClients,
      paymentMethodStats,
      productStats,
      bundleStats,
      topCategories,
      invoiceStatusBreakdown,
      clientStats,
    })
  } catch (error: any) {
    console.error("Dashboard summary error:", error)
    return NextResponse.json({ error: error.message || "Failed to load dashboard" }, { status: 500 })
  }
}
