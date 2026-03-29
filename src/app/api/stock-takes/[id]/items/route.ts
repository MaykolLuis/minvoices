import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { updateStockTakeItems, db } from "@/lib/db"

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { id } = await params

    // Verify ownership
    const st = db.prepare("SELECT business_id, status FROM stock_takes WHERE id = ?").get(id) as { business_id: string; status: string } | undefined
    if (!st || st.business_id !== businessId) {
      return NextResponse.json({ error: "Stock take not found" }, { status: 404 })
    }
    if (st.status === "posted") {
      return NextResponse.json({ error: "Stock take is posted and locked. Use Recount to correct." }, { status: 409 })
    }
    if (st.status !== "in_progress") {
      return NextResponse.json({ error: "Can only update items on in-progress stock takes" }, { status: 400 })
    }

    const body = await request.json()
    if (!Array.isArray(body.items)) {
      return NextResponse.json({ error: "items array is required" }, { status: 400 })
    }

    // Validate items
    const items = body.items.map((item: any) => ({
      product_id: item.product_id,
      counted_qty: item.counted_qty !== null && item.counted_qty !== undefined ? Number(item.counted_qty) : null,
    }))

    const updated = updateStockTakeItems(id, items)

    return NextResponse.json({ updated_count: updated })
  } catch (error: any) {
    console.error("Error updating stock take items:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
