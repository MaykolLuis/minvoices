import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getInvoiceById, getInvoiceStockLocationOptions } from "@/lib/db"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ invoiceId: string }> }
) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { invoiceId } = await params
    const invoice = getInvoiceById(invoiceId)
    if (!invoice || invoice.business_id !== businessId) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 })
    }

    const options = getInvoiceStockLocationOptions(invoiceId, businessId)
    return NextResponse.json(options)
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
