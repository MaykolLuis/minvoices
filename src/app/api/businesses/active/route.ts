import { NextRequest, NextResponse } from "next/server"
import { requireUser, setActiveBusinessId, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET() {
  try {
    const currentUser = await requireUser()
    
    // First try to get active business from cookie
    let activeBusinessId = await getActiveBusinessId()
    
    // If no cookie, check database for persisted active business
    if (!activeBusinessId) {
      const activeFromDb = db.prepare(`
        SELECT business_id FROM user_businesses 
        WHERE user_id = ? AND is_active = 1
        LIMIT 1
      `).get(currentUser.id) as { business_id: string } | undefined
      
      if (activeFromDb) {
        activeBusinessId = activeFromDb.business_id
        // Restore the cookie
        await setActiveBusinessId(activeFromDb.business_id, currentUser.id)
      }
    }
    
    return NextResponse.json({ activeBusinessId })
  } catch (error) {
    console.error("Failed to get active business:", error)
    return NextResponse.json({ error: "Failed to get active business" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const body = await request.json()
    const { businessId } = body

    if (!businessId) {
      return NextResponse.json({ error: "Business ID is required" }, { status: 400 })
    }

    // Verify user has access to this business
    const userBusiness = db.prepare(`
      SELECT ub.role FROM user_businesses ub
      WHERE ub.user_id = ? AND ub.business_id = ?
    `).get(currentUser.id, businessId) as { role: string } | undefined

    if (!userBusiness) {
      return NextResponse.json({ error: "You don't have access to this business" }, { status: 403 })
    }

    // Get business name for logging
    const business = db.prepare("SELECT name FROM businesses WHERE id = ?").get(businessId) as { name: string } | undefined

    // Set the active business cookie and persist in database
    await setActiveBusinessId(businessId, currentUser.id)

    // Log the action
    logAuditEvent({
      userId: currentUser.id,
      action: "business_switched",
      details: `Switched to business "${business?.name || businessId}"`,
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to set active business:", error)
    return NextResponse.json({ error: "Failed to set active business" }, { status: 500 })
  }
}
