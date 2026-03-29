import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/auth"
import { getRecentAuditLogs } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')
    
    // Only owners and admins can view all audit logs
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const logs = getRecentAuditLogs(limit + offset) // Get more logs for pagination
    
    // Return paginated results
    const paginatedLogs = logs.slice(offset, offset + limit)
    
    return NextResponse.json({
      logs: paginatedLogs,
      total: logs.length,
      limit,
      offset,
      hasMore: offset + limit < logs.length
    })
  } catch (error) {
    console.error("Failed to fetch audit logs:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
