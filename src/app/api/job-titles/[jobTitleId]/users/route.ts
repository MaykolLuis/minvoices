import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

type RouteContext = {
  params: Promise<{ jobTitleId: string }>
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { jobTitleId } = await context.params
    
    // Only owners and admins can view job title users
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const businessId = await getActiveBusinessId()
    
    // Get all users with this job title in the current business
    const users = db.prepare(`
      SELECT u.id, u.name, u.email, u.profile_image, u.thumbnail_path 
      FROM users u
      JOIN user_businesses ub ON u.id = ub.user_id
      WHERE u.job_title_id = ? 
        AND u.suspended_at IS NULL
        AND ub.business_id = ?
      ORDER BY u.name
    `).all(jobTitleId, businessId) as { id: string; name: string; email: string }[]
    
    return NextResponse.json(users)
  } catch (error) {
    console.error("Error fetching users for job title:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
