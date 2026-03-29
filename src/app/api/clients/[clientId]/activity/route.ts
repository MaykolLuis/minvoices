import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getClientById, db } from "@/lib/db"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const resolvedParams = await params
    const clientId = resolvedParams.clientId

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const client = getClientById(clientId)
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }

    if (client.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get("page") || "1", 10)
    const pageSize = parseInt(searchParams.get("pageSize") || "10", 10)
    const search = searchParams.get("search") || ""
    const actionFilter = searchParams.get("action") || ""
    const roleFilter = searchParams.get("role") || ""
    const offset = (page - 1) * pageSize

    // Build WHERE conditions
    let whereConditions = `al.business_id = ? AND (al.details LIKE ? OR al.details LIKE ?)`
    const queryParams: (string | number)[] = [activeBusinessId, `%${client.name}%`, `%${clientId}%`]

    if (search) {
      whereConditions += ` AND (al.details LIKE ? OR al.action LIKE ? OR u.name LIKE ?)`
      queryParams.push(`%${search}%`, `%${search}%`, `%${search}%`)
    }

    if (actionFilter) {
      whereConditions += ` AND al.action = ?`
      queryParams.push(actionFilter)
    }

    if (roleFilter) {
      whereConditions += ` AND ub.role = ?`
      queryParams.push(roleFilter)
    }

    // Get audit logs related to this client with pagination
    const logs = db.prepare(`
      SELECT 
        al.id,
        al.action,
        al.details,
        al.created_at,
        u.name as user_name,
        u.email as user_email,
        ub.role as user_role
      FROM audit_logs al
      LEFT JOIN users u ON u.id = al.user_id
      LEFT JOIN user_businesses ub ON ub.user_id = al.user_id AND ub.business_id = al.business_id
      WHERE ${whereConditions}
      ORDER BY al.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...queryParams, pageSize, offset) as Array<{
      id: string
      action: string
      details: string
      created_at: string
      user_name: string | null
      user_email: string | null
      user_role: string | null
    }>

    // Get total count for pagination
    const totalResult = db.prepare(`
      SELECT COUNT(*) as total
      FROM audit_logs al
      LEFT JOIN users u ON u.id = al.user_id
      LEFT JOIN user_businesses ub ON ub.user_id = al.user_id AND ub.business_id = al.business_id
      WHERE ${whereConditions}
    `).get(...queryParams) as { total: number }

    const total = totalResult?.total || 0
    const totalPages = Math.ceil(total / pageSize)

    return NextResponse.json({
      logs,
      activities: logs, // Keep backward compatibility
      total,
      page,
      pageSize,
      totalPages,
    })
  } catch (error: any) {
    console.error("Failed to get client activity:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
