import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const body = await request.json()
    const { businessId, direction } = body

    if (!businessId || !direction) {
      return NextResponse.json({ error: "Business ID and direction are required" }, { status: 400 })
    }

    // Get all user's businesses ordered by display_order
    const userBusinesses = db.prepare(`
      SELECT business_id, display_order
      FROM user_businesses
      WHERE user_id = ?
      ORDER BY display_order ASC, business_id ASC
    `).all(currentUser.id) as { business_id: string; display_order: number }[]

    // Find the current business index
    const currentIndex = userBusinesses.findIndex(b => b.business_id === businessId)
    if (currentIndex === -1) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    // Calculate target index based on direction
    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1

    // Check bounds
    if (targetIndex < 0 || targetIndex >= userBusinesses.length) {
      return NextResponse.json({ error: "Cannot move business in that direction" }, { status: 400 })
    }

    // Swap the display orders
    const currentBusiness = userBusinesses[currentIndex]
    const targetBusiness = userBusinesses[targetIndex]

    // Get business name for logging
    const business = db.prepare("SELECT name FROM businesses WHERE id = ?").get(businessId) as { name: string } | undefined

    db.transaction(() => {
      // Swap the display_order values
      db.prepare(`
        UPDATE user_businesses
        SET display_order = ?
        WHERE user_id = ? AND business_id = ?
      `).run(targetIndex, currentUser.id, currentBusiness.business_id)

      db.prepare(`
        UPDATE user_businesses
        SET display_order = ?
        WHERE user_id = ? AND business_id = ?
      `).run(currentIndex, currentUser.id, targetBusiness.business_id)
    })()

    // Log the action
    logAuditEvent({
      userId: currentUser.id,
      action: "business_order_changed",
      details: `Moved business "${business?.name || businessId}" ${direction}`,
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to update business order:", error)
    return NextResponse.json({ error: "Failed to update business order" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const body = await request.json()
    const { orders } = body as { orders: { businessId: string; displayOrder: number }[] }

    if (!orders || !Array.isArray(orders)) {
      return NextResponse.json({ error: "Orders array is required" }, { status: 400 })
    }

    // Update all business orders in a transaction
    const updateStmt = db.prepare(`
      UPDATE user_businesses
      SET display_order = ?
      WHERE user_id = ? AND business_id = ?
    `)

    db.transaction(() => {
      for (const order of orders) {
        updateStmt.run(order.displayOrder, currentUser.id, order.businessId)
      }
    })()

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to update business orders:", error)
    return NextResponse.json({ error: "Failed to update business orders" }, { status: 500 })
  }
}
