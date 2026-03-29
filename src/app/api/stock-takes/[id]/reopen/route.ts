import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { reopenStockTake, db } from "@/lib/db"
import { logAuditEvent } from "@/lib/audit"

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    // Owner/Admin only
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Only owners and admins can reopen stock takes" }, { status: 403 })
    }

    const { id } = await params

    // Verify ownership
    const st = db.prepare("SELECT business_id, status FROM stock_takes WHERE id = ?").get(id) as { business_id: string; status: string } | undefined
    if (!st || st.business_id !== businessId) {
      return NextResponse.json({ error: "Stock take not found" }, { status: 404 })
    }
    if (st.status === "posted") {
      return NextResponse.json({ error: "Posted stock takes cannot be reopened. Use Recount to create a new corrective stock take." }, { status: 409 })
    }

    // Fetch details for audit log
    const stDetail = db.prepare(`
      SELECT st.reference, st.status, sl.name as location_name
      FROM stock_takes st
      LEFT JOIN storage_locations sl ON sl.id = st.location_id
      WHERE st.id = ?
    `).get(id) as { reference: string | null; status: string; location_name: string } | undefined

    const result = reopenStockTake(id)

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    const locName = stDetail?.location_name || "Unknown"
    const ref = stDetail?.reference ? ` (${stDetail.reference})` : ""
    const prevStatus = stDetail?.status === "posted" ? "posted" : "cancelled"
    logAuditEvent({
      userId: currentUser.id,
      action: "stock_take_reopened",
      details: `Stock take reopened at ${locName}${ref} \u2014 previously ${prevStatus}`,
      businessId,
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Error reopening stock take:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
