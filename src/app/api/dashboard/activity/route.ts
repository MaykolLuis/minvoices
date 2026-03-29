import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"))
    const pageSize = Math.min(50, Math.max(5, parseInt(searchParams.get("pageSize") || "20")))
    const entityType = searchParams.get("entityType") || ""
    const userId = searchParams.get("userId") || ""
    const dateFrom = searchParams.get("dateFrom") || ""
    const dateTo = searchParams.get("dateTo") || ""
    const search = searchParams.get("search") || ""

    const conditions: string[] = ["(a.business_id = ? OR a.business_id IS NULL)", "a.archived_at IS NULL"]
    const params: (string | number)[] = [businessId]

    // Entity type filter maps to action prefix
    if (entityType) {
      const prefixMap: Record<string, string> = {
        invoice: "invoice%",
        product: "product%",
        shipment: "shipment%",
        stock: "stock%",
        client: "client%",
        user: "user%",
        bundle: "bundle%",
        order: "order%",
      }
      const prefix = prefixMap[entityType]
      if (prefix) {
        conditions.push("a.action LIKE ?")
        params.push(prefix)
      }
    }

    if (userId) {
      conditions.push("a.user_id = ?")
      params.push(userId)
    }

    if (dateFrom) {
      conditions.push("a.created_at >= ?")
      params.push(dateFrom)
    }

    if (dateTo) {
      conditions.push("a.created_at <= ?")
      params.push(dateTo + "T23:59:59.999Z")
    }

    if (search) {
      conditions.push("(a.details LIKE ? OR a.action LIKE ? OR u.name LIKE ?)")
      const term = `%${search}%`
      params.push(term, term, term)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : ""
    const offset = (page - 1) * pageSize

    const entries = db.prepare(`
      SELECT
        a.id, a.action, a.details, a.created_at, a.user_id,
        u.name as user_name, u.email as user_email,
        u.thumbnail_path as user_thumbnail, u.role as user_role
      FROM audit_logs a
      JOIN users u ON u.id = a.user_id
      ${whereClause}
      ORDER BY datetime(a.created_at) DESC
      LIMIT ? OFFSET ?
    `).all(...params, pageSize, offset) as {
      id: string; action: string; details: string | null
      created_at: string; user_id: string
      user_name: string; user_email: string
      user_thumbnail: string | null; user_role: string
    }[]

    const totalRow = db.prepare(`
      SELECT COUNT(*) as count
      FROM audit_logs a
      JOIN users u ON u.id = a.user_id
      ${whereClause}
    `).get(...params) as { count: number }

    const total = totalRow?.count || 0

    // Get unique users for filter dropdown
    const users = db.prepare(`
      SELECT DISTINCT u.id, u.name, u.email
      FROM audit_logs a
      JOIN users u ON u.id = a.user_id
      WHERE a.business_id = ? OR a.business_id IS NULL
      ORDER BY u.name
      LIMIT 50
    `).all(businessId) as { id: string; name: string; email: string }[]

    return NextResponse.json({
      entries,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
      users,
    })
  } catch (error: any) {
    console.error("Dashboard activity error:", error)
    return NextResponse.json({ error: error.message || "Failed to load activity" }, { status: 500 })
  }
}
