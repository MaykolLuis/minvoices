import { NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { generateLowStockNotifications } from "@/lib/db"

// POST — trigger low stock notification generation (called on layout load)
export async function POST() {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) {
      return NextResponse.json({ generated: 0 })
    }

    const count = generateLowStockNotifications(businessId)
    return NextResponse.json({ generated: count })
  } catch (error) {
    console.error("Failed to generate low stock notifications:", error)
    return NextResponse.json({ generated: 0 })
  }
}
