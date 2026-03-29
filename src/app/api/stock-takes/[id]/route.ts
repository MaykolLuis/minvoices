import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getStockTakeDetail, updateStockTake, getMovementsDuringStockTake, db } from "@/lib/db"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { id } = await params
    const result = getStockTakeDetail(id)

    if (!result || result.stockTake.business_id !== businessId) {
      return NextResponse.json({ error: "Stock take not found" }, { status: 404 })
    }

    // Compute summary
    const items = result.items
    const itemsTotal = items.length
    const itemsCounted = items.filter((i: any) => i.counted_qty !== null).length
    const discrepanciesCount = items.filter((i: any) => i.counted_qty !== null && i.discrepancy_qty !== 0).length
    const netAdjustment = items.reduce((sum: number, i: any) => {
      if (i.counted_qty !== null) return sum + i.discrepancy_qty
      return sum
    }, 0)

    // Detect concurrent movements during this stock take
    const concurrentMovements = getMovementsDuringStockTake(id)

    return NextResponse.json({
      ...result.stockTake,
      items: result.items,
      summary: {
        items_total: itemsTotal,
        items_counted: itemsCounted,
        discrepancies_count: discrepanciesCount,
        net_adjustment: netAdjustment,
      },
      concurrent_movements: {
        count: concurrentMovements.count,
        movements: concurrentMovements.movements,
      },
    })
  } catch (error: any) {
    console.error("Error fetching stock take:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { id } = await params
    const body = await request.json()

    // Verify ownership
    const st = db.prepare("SELECT business_id, status FROM stock_takes WHERE id = ?").get(id) as { business_id: string; status: string } | undefined
    if (!st || st.business_id !== businessId) {
      return NextResponse.json({ error: "Stock take not found" }, { status: 404 })
    }
    if (st.status === "posted") {
      return NextResponse.json({ error: "Stock take is posted and locked. Use Recount to correct." }, { status: 409 })
    }
    if (st.status !== "in_progress") {
      return NextResponse.json({ error: "Can only edit stock takes that are in progress" }, { status: 400 })
    }

    const updated = updateStockTake(id, {
      reference: body.reference,
      notes: body.notes,
    })

    return NextResponse.json(updated)
  } catch (error: any) {
    console.error("Error updating stock take:", error)
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
