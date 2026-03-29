import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getInvoicesByStatusId } from "@/lib/db"

type RouteContext = {
  params: Promise<{ invoiceStatusId: string }>
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const user = await requireUser()
    const { invoiceStatusId } = await context.params
    
    // Only owners and admins can view invoices
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    
    const businessId = await getActiveBusinessId()
    
    // Get all invoices with this status in the current business
    const invoices = getInvoicesByStatusId(invoiceStatusId, businessId)
    
    return NextResponse.json(invoices)
  } catch (error) {
    console.error("Error fetching invoices for status:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
