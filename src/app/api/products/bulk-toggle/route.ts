import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const body = await request.json()
    const { productIds, action } = body

    if (!productIds || !Array.isArray(productIds) || productIds.length === 0) {
      return NextResponse.json({ error: "Product IDs are required" }, { status: 400 })
    }

    if (!action || !["activate", "deactivate"].includes(action)) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    const newStatus = action === "activate" ? 1 : 0

    // Update all products in a transaction
    const updateStmt = db.prepare(`
      UPDATE products 
      SET is_active = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE id = ? AND business_id = ?
    `)

    const transaction = db.transaction(() => {
      let updatedCount = 0
      for (const productId of productIds) {
        const result = updateStmt.run(newStatus, productId, activeBusinessId)
        if (result.changes > 0) {
          updatedCount++
        }
      }
      return updatedCount
    })

    const updatedCount = transaction()

    // Log audit event
    logAuditEvent({
      userId: currentUser.id,
      action: action === "activate" ? "products_bulk_activated" : "products_bulk_deactivated",
      details: `Bulk ${action}d ${updatedCount} product(s)`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      success: true, 
      updatedCount,
      message: `Successfully ${action}d ${updatedCount} product(s)`
    })
  } catch (error) {
    console.error("Failed to bulk toggle products:", error)
    return NextResponse.json({ error: "Failed to update products" }, { status: 500 })
  }
}
