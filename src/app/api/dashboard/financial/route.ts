import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const now = new Date()
    const currentYear = now.getFullYear()

    // Parse query params
    const yearParam = parseInt(request.nextUrl.searchParams.get("year") || String(currentYear), 10)
    const selectedYear = yearParam >= 2000 && yearParam <= currentYear + 1 ? yearParam : currentYear
    const compareYearParam = request.nextUrl.searchParams.get("compareYear")
    const compareYear = compareYearParam ? parseInt(compareYearParam, 10) : null

    // Get business currency
    const biz = db.prepare("SELECT currency_code FROM businesses WHERE id = ?").get(businessId) as { currency_code: string } | undefined
    const currency = biz?.currency_code || "CZK"

    // Get paid status IDs
    const paidStatuses = db.prepare(
      "SELECT id FROM invoice_status WHERE LOWER(name) = 'paid' AND business_id = ?"
    ).all(businessId) as { id: string }[]
    const paidIds = paidStatuses.map(s => s.id)
    const paidPlaceholders = paidIds.length > 0 ? paidIds.map(() => "?").join(",") : "'__none__'"

    // Helper: get monthly revenue for a given year
    function getMonthlyRevenue(year: number) {
      const rows = db.prepare(`
        SELECT
          CAST(strftime('%m', created_at) AS INTEGER) as month,
          COALESCE(SUM(total_amount), 0) as total
        FROM invoices
        WHERE business_id = ?
          AND status_id IN (${paidPlaceholders})
          AND strftime('%Y', created_at) = ?
        GROUP BY strftime('%m', created_at)
        ORDER BY month
      `).all(businessId, ...paidIds, String(year)) as { month: number; total: number }[]
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
      return monthNames.map((name, idx) => {
        const found = rows.find(r => r.month === idx + 1)
        return { month: name, total: found?.total || 0 }
      })
    }

    // ── Revenue by month (selected year) ──
    const monthlyRevenue = getMonthlyRevenue(selectedYear)

    // ── Comparison monthly revenue (if requested) ──
    const compareMonthlyRevenue = compareYear && compareYear !== selectedYear
      ? getMonthlyRevenue(compareYear)
      : null

    // ── Revenue by year (last 5 years) ──
    const revenueByYear = db.prepare(`
      SELECT
        CAST(strftime('%Y', created_at) AS INTEGER) as year,
        COALESCE(SUM(total_amount), 0) as total
      FROM invoices
      WHERE business_id = ?
        AND status_id IN (${paidPlaceholders})
        AND CAST(strftime('%Y', created_at) AS INTEGER) >= ?
      GROUP BY strftime('%Y', created_at)
      ORDER BY year
    `).all(businessId, ...paidIds, currentYear - 4) as { year: number; total: number }[]

    // Fill all 5 years
    const yearlyRevenue = Array.from({ length: 5 }, (_, i) => {
      const year = currentYear - 4 + i
      const found = revenueByYear.find(r => r.year === year)
      return { year, total: found?.total || 0 }
    })

    // ── Period summaries (this week / this month / this quarter / this year) ──
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - now.getDay())
    const weekStartStr = weekStart.toISOString().split("T")[0]
    const monthStartStr = `${selectedYear}-${String(now.getMonth() + 1).padStart(2, "0")}-01`
    const quarter = Math.floor(now.getMonth() / 3)
    const quarterStartStr = `${selectedYear}-${String(quarter * 3 + 1).padStart(2, "0")}-01`
    const yearStartStr = `${selectedYear}-01-01`

    function periodTotal(startDate: string) {
      return (db.prepare(`
        SELECT COALESCE(SUM(total_amount), 0) as total
        FROM invoices WHERE business_id = ? AND status_id IN (${paidPlaceholders}) AND created_at >= ?
      `).get(businessId, ...paidIds, startDate) as { total: number }).total
    }

    const periodSummary = {
      thisWeek: periodTotal(weekStartStr),
      thisMonth: periodTotal(monthStartStr),
      thisQuarter: periodTotal(quarterStartStr),
      thisYear: periodTotal(yearStartStr),
    }

    // ── Detailed period breakdowns for dynamic visualization ──
    // Week: 7 days (Sun-Sat)
    const weeklyBreakdown = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(weekStart)
      d.setDate(weekStart.getDate() + i)
      const dateStr = d.toISOString().split("T")[0]
      const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
      const total = (db.prepare(`
        SELECT COALESCE(SUM(total_amount), 0) as total
        FROM invoices
        WHERE business_id = ? AND status_id IN (${paidPlaceholders})
          AND DATE(created_at) = ?
      `).get(businessId, ...paidIds, dateStr) as { total: number }).total
      return { label: dayNames[d.getDay()], value: total }
    })

    // Month: weeks (4-5 weeks)
    const monthStart = new Date(selectedYear, now.getMonth(), 1)
    const monthEnd = new Date(selectedYear, now.getMonth() + 1, 0)
    const weeksInMonth: { label: string; value: number }[] = []
    let weekNum = 1
    let currentWeekStart = new Date(monthStart)
    while (currentWeekStart <= monthEnd) {
      const weekEndDate = new Date(currentWeekStart)
      weekEndDate.setDate(currentWeekStart.getDate() + 6)
      const actualEnd = weekEndDate > monthEnd ? monthEnd : weekEndDate
      const startStr = currentWeekStart.toISOString().split("T")[0]
      const endStr = actualEnd.toISOString().split("T")[0]
      const total = (db.prepare(`
        SELECT COALESCE(SUM(total_amount), 0) as total
        FROM invoices
        WHERE business_id = ? AND status_id IN (${paidPlaceholders})
          AND DATE(created_at) >= ? AND DATE(created_at) <= ?
      `).get(businessId, ...paidIds, startStr, endStr) as { total: number }).total
      weeksInMonth.push({ label: `W${weekNum}`, value: total })
      currentWeekStart.setDate(currentWeekStart.getDate() + 7)
      weekNum++
    }

    // Quarter: 3 months
    const quarterMonths = Array.from({ length: 3 }, (_, i) => {
      const monthIdx = quarter * 3 + i
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
      const monthStartStr = `${selectedYear}-${String(monthIdx + 1).padStart(2, "0")}-01`
      const nextMonth = monthIdx + 1
      const monthEndStr = nextMonth < 12
        ? `${selectedYear}-${String(nextMonth + 1).padStart(2, "0")}-01`
        : `${selectedYear + 1}-01-01`
      const total = (db.prepare(`
        SELECT COALESCE(SUM(total_amount), 0) as total
        FROM invoices
        WHERE business_id = ? AND status_id IN (${paidPlaceholders})
          AND created_at >= ? AND created_at < ?
      `).get(businessId, ...paidIds, monthStartStr, monthEndStr) as { total: number }).total
      return { label: monthNames[monthIdx], value: total }
    })

    // Year: 12 months
    const yearMonths = Array.from({ length: 12 }, (_, i) => {
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
      const monthStartStr = `${selectedYear}-${String(i + 1).padStart(2, "0")}-01`
      const nextMonth = i + 1
      const monthEndStr = nextMonth < 12
        ? `${selectedYear}-${String(nextMonth + 1).padStart(2, "0")}-01`
        : `${selectedYear + 1}-01-01`
      const total = (db.prepare(`
        SELECT COALESCE(SUM(total_amount), 0) as total
        FROM invoices
        WHERE business_id = ? AND status_id IN (${paidPlaceholders})
          AND created_at >= ? AND created_at < ?
      `).get(businessId, ...paidIds, monthStartStr, monthEndStr) as { total: number }).total
      return { label: monthNames[i], value: total }
    })

    // ── Revenue by client (top 10) ──
    const revenueByClient = db.prepare(`
      SELECT
        COALESCE(i.client_name, 'Unknown') as client_name,
        i.client_id,
        c.thumbnail_path as client_thumbnail,
        c.email as client_email,
        COUNT(*) as invoice_count,
        COALESCE(SUM(i.total_amount), 0) as total_revenue
      FROM invoices i
      LEFT JOIN clients c ON c.id = i.client_id
      WHERE i.business_id = ?
        AND i.status_id IN (${paidPlaceholders})
      GROUP BY COALESCE(i.client_id, i.client_name)
      ORDER BY total_revenue DESC
      LIMIT 10
    `).all(businessId, ...paidIds) as {
      client_name: string
      client_id: string | null
      client_thumbnail: string | null
      client_email: string | null
      invoice_count: number
      total_revenue: number
    }[]

    // ── Gross profit this month (revenue - cost) ──
    const thisMonthStart = `${currentYear}-${String(now.getMonth() + 1).padStart(2, "0")}-01`
    const grossProfit = db.prepare(`
      SELECT
        COALESCE(SUM(ii.total), 0) as revenue,
        COALESCE(SUM(ii.quantity * COALESCE(p.cost_price, 0)), 0) as cost
      FROM invoice_items ii
      JOIN invoices i ON i.id = ii.invoice_id
      LEFT JOIN products p ON p.id = ii.product_id
      WHERE i.business_id = ?
        AND i.status_id IN (${paidPlaceholders})
        AND i.created_at >= ?
    `).get(businessId, ...paidIds, thisMonthStart) as { revenue: number; cost: number }

    // ── Total revenue all time ──
    const totalRevenue = db.prepare(`
      SELECT COALESCE(SUM(total_amount), 0) as total
      FROM invoices WHERE business_id = ? AND status_id IN (${paidPlaceholders})
    `).get(businessId, ...paidIds) as { total: number }

    // ── Average invoice value ──
    const avgInvoice = db.prepare(`
      SELECT COALESCE(AVG(total_amount), 0) as avg_amount
      FROM invoices WHERE business_id = ? AND status_id IN (${paidPlaceholders})
    `).get(businessId, ...paidIds) as { avg_amount: number }

    // ── Available years (for the year selector) ──
    const availableYears = db.prepare(`
      SELECT DISTINCT CAST(strftime('%Y', created_at) AS INTEGER) as year
      FROM invoices WHERE business_id = ?
      ORDER BY year DESC
    `).all(businessId) as { year: number }[]

    return NextResponse.json({
      currency,
      selectedYear,
      availableYears: availableYears.map(y => y.year),
      monthlyRevenue,
      compareMonthlyRevenue,
      compareYear: compareYear && compareYear !== selectedYear ? compareYear : null,
      yearlyRevenue,
      periodSummary,
      periodBreakdowns: {
        week: weeklyBreakdown,
        month: weeksInMonth,
        quarter: quarterMonths,
        year: yearMonths,
      },
      revenueByClient,
      grossProfit: {
        revenue: grossProfit.revenue,
        cost: grossProfit.cost,
        profit: grossProfit.revenue - grossProfit.cost,
        margin: grossProfit.revenue > 0
          ? ((grossProfit.revenue - grossProfit.cost) / grossProfit.revenue) * 100
          : 0,
      },
      totalRevenue: totalRevenue.total,
      avgInvoiceValue: avgInvoice.avg_amount,
    })
  } catch (error: any) {
    console.error("Dashboard financial error:", error)
    return NextResponse.json({ error: error.message || "Failed to load financial data" }, { status: 500 })
  }
}
