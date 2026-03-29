import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const resolvedParams = await params
    const businessId = resolvedParams.businessId

    // Check if user has access to this business
    const userBusiness = db.prepare(`
      SELECT ub.role FROM user_businesses ub
      WHERE ub.user_id = ? AND ub.business_id = ?
    `).get(currentUser.id, businessId) as { role: string } | undefined

    if (!userBusiness) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    // Get audit logs for this business
    const logs = db.prepare(`
      SELECT 
        al.id,
        al.action,
        al.details,
        al.created_at,
        u.name as user_name
      FROM audit_logs al
      JOIN users u ON al.user_id = u.id
      WHERE al.business_id = ?
      ORDER BY al.created_at DESC
      LIMIT 50
    `).all(businessId)

    return NextResponse.json({ logs })
  } catch (error) {
    console.error("Failed to fetch business logs:", error)
    return NextResponse.json({ error: "Failed to fetch business logs" }, { status: 500 })
  }
}
