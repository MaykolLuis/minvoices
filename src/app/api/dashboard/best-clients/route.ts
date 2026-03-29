import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const period = request.nextUrl.searchParams.get("period") || "all_time"

    const paidStatusIds = (
      db.prepare(
        "SELECT id FROM invoice_status WHERE LOWER(name) = 'paid' AND business_id = ?"
      ).all(businessId) as { id: string }[]
    ).map(s => s.id)

    if (paidStatusIds.length === 0) {
      return NextResponse.json({ bestClients: [] })
    }

    const paidPlaceholders = paidStatusIds.map(() => "?").join(",")

    // Compute date cutoff (parameterized)
    let dateCutoff: string | null = null
    const now = new Date()
    if (period === "this_week") {
      const dayOfWeek = now.getDay()
      const monday = new Date(now)
      monday.setDate(now.getDate() - ((dayOfWeek + 6) % 7))
      dateCutoff = monday.toISOString().split("T")[0]
    } else if (period === "this_month") {
      dateCutoff = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`
    } else if (period === "this_year") {
      dateCutoff = `${now.getFullYear()}-01-01`
    }
    // "all_time" → dateCutoff stays null

    const dateClause = dateCutoff ? "AND i.created_at >= ?" : ""
    const params = dateCutoff
      ? [businessId, ...paidStatusIds, dateCutoff]
      : [businessId, ...paidStatusIds]

    const bestClients = db.prepare(`
      SELECT
        COALESCE(i.client_name, 'Unknown') as client_name,
        i.client_id,
        c.thumbnail_path as client_thumbnail,
        COUNT(*) as invoice_count,
        COALESCE(SUM(i.total_amount), 0) as total_revenue
      FROM invoices i
      LEFT JOIN clients c ON c.id = i.client_id
      WHERE i.business_id = ?
        AND i.status_id IN (${paidPlaceholders})
        AND i.client_name IS NOT NULL
        ${dateClause}
      GROUP BY COALESCE(i.client_id, i.client_name)
      ORDER BY total_revenue DESC
      LIMIT 10
    `).all(...params) as {
      client_name: string
      client_id: string | null
      client_thumbnail: string | null
      invoice_count: number
      total_revenue: number
    }[]

    return NextResponse.json({ bestClients })
  } catch (error: any) {
    console.error("Best clients error:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
