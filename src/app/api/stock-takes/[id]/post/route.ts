import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { postStockTake, db } from "@/lib/db"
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
      return NextResponse.json({ error: "Only owners and admins can post stock takes" }, { status: 403 })
    }

    const { id } = await params

    // Verify ownership and status
    const st = db.prepare("SELECT business_id, status FROM stock_takes WHERE id = ?").get(id) as { business_id: string; status: string } | undefined
    if (!st || st.business_id !== businessId) {
      return NextResponse.json({ error: "Stock take not found" }, { status: 404 })
    }
    if (st.status === "posted") {
      return NextResponse.json({ error: "Stock take is already posted and locked. Use Recount to correct." }, { status: 409 })
    }

    // Fetch stock take details before posting for audit log
    const stDetail = db.prepare(`
      SELECT st.reference, st.location_id, sl.name as location_name,
             (SELECT COUNT(*) FROM stock_take_items sti WHERE sti.stock_take_id = st.id AND sti.counted_qty IS NOT NULL AND sti.discrepancy_qty != 0) as items_adjusted,
             (SELECT COALESCE(SUM(sti.discrepancy_qty), 0) FROM stock_take_items sti WHERE sti.stock_take_id = st.id AND sti.counted_qty IS NOT NULL AND sti.discrepancy_qty != 0) as net_delta
      FROM stock_takes st
      LEFT JOIN storage_locations sl ON sl.id = st.location_id
      WHERE st.id = ?
    `).get(id) as { reference: string | null; location_id: string; location_name: string; items_adjusted: number; net_delta: number } | undefined

    const result = postStockTake(id, currentUser.id)

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }

    // Audit log
    const locName = stDetail?.location_name || "Unknown"
    const ref = stDetail?.reference ? ` (${stDetail.reference})` : ""
    const itemsAdj = stDetail?.items_adjusted ?? result.movementsCreated ?? 0
    const netDelta = stDetail?.net_delta ?? 0
    const deltaStr = netDelta > 0 ? `+${netDelta}` : String(netDelta)

    logAuditEvent({
      userId: currentUser.id,
      action: "stock_take_posted",
      details: `Stock take posted at ${locName}${ref} \u2014 ${itemsAdj} item${itemsAdj !== 1 ? "s" : ""} adjusted, net delta: ${deltaStr}`,
      businessId,
    })

    return NextResponse.json({
      success: true,
      movements_created: result.movementsCreated,
    })
  } catch (error: any) {
    console.error("Error posting stock take:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
