import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getClientById, getInvoicesByClientName } from "@/lib/db"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const resolvedParams = await params
    const clientId = resolvedParams.clientId
    
    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '50')

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const client = getClientById(clientId)
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 })
    }

    if (client.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const invoices = getInvoicesByClientName(activeBusinessId, client.name, client.email, limit)

    const purchases = invoices.map(inv => ({
      id: inv.id,
      invoice_number: inv.invoice_number,
      total_amount: inv.total_amount,
      currency: inv.currency_code || "USD",
      status: (inv.status_name || "draft").toLowerCase(),
      status_color: inv.status_color || null,
      issue_date: inv.created_at,
      due_date: inv.due_date || undefined,
    }))

    return NextResponse.json({ 
      purchases,
      total: purchases.length
    })
  } catch (error: any) {
    console.error("Failed to get client purchases:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
