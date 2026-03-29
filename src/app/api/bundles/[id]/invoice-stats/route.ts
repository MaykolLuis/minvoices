import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getBundleInvoiceStats, getInvoicesByBundleId } from "@/lib/db"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { id: bundleId } = await params

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const includeInvoices = searchParams.get("includeInvoices") === "true"
    const limit = parseInt(searchParams.get("limit") || "50")

    const stats = getBundleInvoiceStats(activeBusinessId, bundleId)

    if (includeInvoices) {
      const invoices = getInvoicesByBundleId(activeBusinessId, bundleId, limit)
      return NextResponse.json({ stats, invoices })
    }

    return NextResponse.json({ stats })
  } catch (error: any) {
    console.error("Failed to get bundle invoice stats:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
