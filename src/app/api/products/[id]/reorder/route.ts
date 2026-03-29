import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const businessId = await getActiveBusinessId()
    const { id } = await params

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Owner/Admin only
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { reorder_enabled, reorder_point, reorder_target } = body

    // Validate product exists and belongs to business
    const product = db.prepare(
      "SELECT id, business_id, type, track_inventory FROM products WHERE id = ? AND business_id = ?"
    ).get(id, businessId) as { id: string; business_id: string; type: string; track_inventory: number } | undefined

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    // Build update fields
    const updates: string[] = []
    const values: any[] = []

    if (reorder_enabled !== undefined) {
      const enabled = reorder_enabled ? 1 : 0
      updates.push("reorder_enabled = ?")
      values.push(enabled)
    }

    if (reorder_point !== undefined) {
      if (typeof reorder_point !== "number" || reorder_point < 0) {
        return NextResponse.json({ error: "reorder_point must be a number >= 0" }, { status: 400 })
      }
      updates.push("reorder_point = ?")
      values.push(reorder_point)
    }

    if (reorder_target !== undefined) {
      if (typeof reorder_target !== "number" || reorder_target < 0) {
        return NextResponse.json({ error: "reorder_target must be a number >= 0" }, { status: 400 })
      }
      updates.push("reorder_target = ?")
      values.push(reorder_target)
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 })
    }

    // If enabling, validate target > point
    const finalEnabled = reorder_enabled !== undefined ? (reorder_enabled ? 1 : 0) : undefined
    if (finalEnabled === 1) {
      // Get the final values (either from body or existing)
      const existing = db.prepare(
        "SELECT reorder_point, reorder_target FROM products WHERE id = ?"
      ).get(id) as { reorder_point: number; reorder_target: number }

      const finalPoint = reorder_point ?? existing.reorder_point
      const finalTarget = reorder_target ?? existing.reorder_target

      if (finalTarget <= finalPoint) {
        return NextResponse.json(
          { error: "Target level must be greater than reorder point when enabled" },
          { status: 400 }
        )
      }
      if (finalTarget === 0) {
        return NextResponse.json(
          { error: "Target level must be greater than 0 when enabled" },
          { status: 400 }
        )
      }
    }

    updates.push("updated_at = datetime('now')")
    values.push(id, businessId)

    db.prepare(
      `UPDATE products SET ${updates.join(", ")} WHERE id = ? AND business_id = ?`
    ).run(...values)

    // Return updated product reorder fields
    const updated = db.prepare(
      "SELECT reorder_enabled, reorder_point, reorder_target FROM products WHERE id = ?"
    ).get(id) as { reorder_enabled: number; reorder_point: number; reorder_target: number }

    return NextResponse.json({
      product_id: id,
      reorder_enabled: !!updated.reorder_enabled,
      reorder_point: updated.reorder_point,
      reorder_target: updated.reorder_target,
    })
  } catch (error: any) {
    console.error("Failed to update reorder settings:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
