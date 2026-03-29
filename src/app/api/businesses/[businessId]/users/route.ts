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

    // Get all users in this business
    const users = db.prepare(`
      SELECT 
        u.id,
        u.name,
        u.email,
        ub.role,
        jt.name as job_title,
        u.profile_image,
        u.thumbnail_path
      FROM users u
      JOIN user_businesses ub ON u.id = ub.user_id
      LEFT JOIN job_titles jt ON u.job_title_id = jt.id
      WHERE ub.business_id = ?
      ORDER BY 
        CASE ub.role 
          WHEN 'owner' THEN 1 
          WHEN 'admin' THEN 2 
          ELSE 3 
        END,
        u.name ASC
    `).all(businessId)

    return NextResponse.json({ users })
  } catch (error) {
    console.error("Failed to fetch business users:", error)
    return NextResponse.json({ error: "Failed to fetch business users" }, { status: 500 })
  }
}
