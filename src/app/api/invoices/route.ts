import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db, getInvoices, createInvoice, getNextInvoiceNumber, getInvoiceStatuses, getInvoiceStatusById, changeInvoiceStatus, getProductById } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)

    // Support fetching next invoice number
    if (searchParams.get("nextNumber") === "true") {
      const nextNumber = getNextInvoiceNumber(businessId)
      return NextResponse.json({ nextNumber })
    }

    const page = parseInt(searchParams.get("page") || "1", 10)
    const pageSize = parseInt(searchParams.get("pageSize") || "10", 10)
    const search = searchParams.get("search") || ""
    const statusId = searchParams.get("statusId") || undefined
    const sortBy = searchParams.get("sortBy") || "created_at"
    const sortDir = (searchParams.get("sortDir") || "desc") as "asc" | "desc"

    // Advanced filters
    const createdFrom = searchParams.get("createdFrom") || undefined
    const createdTo = searchParams.get("createdTo") || undefined
    const dueFrom = searchParams.get("dueFrom") || undefined
    const dueTo = searchParams.get("dueTo") || undefined
    const yearParam = searchParams.get("year")
    const year = yearParam ? parseInt(yearParam, 10) : undefined
    const amountMinParam = searchParams.get("amountMin")
    const amountMin = amountMinParam ? parseFloat(amountMinParam) : undefined
    const amountMaxParam = searchParams.get("amountMax")
    const amountMax = amountMaxParam ? parseFloat(amountMaxParam) : undefined
    const currencyCode = searchParams.get("currencyCode") || undefined
    const paymentMethodId = searchParams.get("paymentMethodId") || undefined
    const clientId = searchParams.get("clientId") || undefined
    const createdById = searchParams.get("createdById") || undefined
    const discountMinParam = searchParams.get("discountMin")
    const discountMin = discountMinParam ? parseFloat(discountMinParam) : undefined
    const discountMaxParam = searchParams.get("discountMax")
    const discountMax = discountMaxParam ? parseFloat(discountMaxParam) : undefined
    const productId = searchParams.get("productId") || undefined
    const productType = searchParams.get("productType") || undefined

    const result = getInvoices(businessId, {
      search,
      statusId,
      page,
      pageSize,
      sortBy,
      sortDir,
      createdFrom,
      createdTo,
      dueFrom,
      dueTo,
      year,
      amountMin,
      amountMax,
      currencyCode,
      paymentMethodId,
      clientId,
      createdById,
      discountMin,
      discountMax,
      productId,
      productType,
    })

    return NextResponse.json(result)
  } catch (error: any) {
    console.error("Error fetching invoices:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const body = await request.json()

    if (!body.invoice_number) {
      return NextResponse.json({ error: "Invoice number is required" }, { status: 400 })
    }

    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ error: "At least one line item is required" }, { status: 400 })
    }

    // Determine if the requested status is non-Draft (needs stock movement handling)
    const requestedStatusId = body.status_id
    const draftStatus = getInvoiceStatuses(false, businessId).find(s => s.name.toLowerCase() === "draft")
    const requestedStatus = requestedStatusId ? getInvoiceStatusById(requestedStatusId) : null
    const isNonDraft = requestedStatus && requestedStatus.name.toLowerCase() !== "draft"

    // Server-side stock validation for non-draft invoices
    if (isNonDraft) {
      const insufficientStock: string[] = []
      // Aggregate quantities per product
      const qtyPerProduct = new Map<string, { name: string; totalQty: number }>()
      for (const item of body.items) {
        if (!item.product_id) continue
        const existing = qtyPerProduct.get(item.product_id)
        if (existing) {
          existing.totalQty += (item.quantity || 0)
        } else {
          qtyPerProduct.set(item.product_id, { name: item.description || item.item_name || "", totalQty: item.quantity || 0 })
        }
      }
      for (const [productId, { name, totalQty }] of qtyPerProduct) {
        const product = getProductById(productId)
        if (!product) continue
        const isPhysical = product.type === "physical" || product.type === "product"
        if (!isPhysical || !product.track_inventory) continue
        const stock = product.stock_on_hand ?? 0
        if (totalQty > stock) {
          insufficientStock.push(`"${product.name || name}": need ${totalQty}, only ${stock} in stock`)
        }
      }
      if (insufficientStock.length > 0) {
        return NextResponse.json(
          { error: `Insufficient stock:\n${insufficientStock.join("\n")}` },
          { status: 400 }
        )
      }
    }

    // Wrap creation + status transition in a transaction so a failed send
    // doesn't leave an orphan Draft behind
    const txn = db.transaction(() => {
      // Always create as Draft first, then transition if needed
      const invoice = createInvoice({
        ...body,
        status_id: isNonDraft ? (draftStatus?.id || body.status_id) : body.status_id,
        business_id: businessId,
        created_by: user.id,
      })

      // If requested status is non-Draft, transition to it for proper stock handling
      let stockChanges: any[] = []
      let finalInvoice = invoice
      if (isNonDraft && requestedStatusId) {
        const result = changeInvoiceStatus(invoice.id, requestedStatusId, user.id, {
          stockSelections: body.stockSelections,
        })
        finalInvoice = result.invoice
        stockChanges = result.stockChanges
      }

      return { invoice, finalInvoice, stockChanges }
    })

    const { invoice, finalInvoice, stockChanges } = txn()

    const formattedTotal = Number(invoice.total_amount || 0).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

    // Audit logging (outside transaction — non-critical)
    logAuditEvent({
      userId: user.id,
      action: "invoice_created",
      details: `Created invoice ${invoice.invoice_number} (${body.items.length} items, total: ${invoice.currency_code || "USD"} ${formattedTotal})`,
      businessId,
      ipAddress,
      userAgent,
    })

    if (isNonDraft && requestedStatusId) {
      logAuditEvent({
        userId: user.id,
        action: "invoice_status_changed",
        details: `Invoice ${invoice.invoice_number}: Draft → ${requestedStatus!.name}`,
        businessId,
        ipAddress,
        userAgent,
      })

      for (const sc of stockChanges) {
        logAuditEvent({
          userId: user.id,
          action: sc.direction === "decreased" ? "inventory_decreased" : "inventory_increased",
          details: `Stock ${sc.direction === "decreased" ? "-" : "+"}${sc.quantity} ${sc.product_name} (invoice ${invoice.invoice_number})`,
          businessId,
          ipAddress,
          userAgent,
        })
      }
    }

    return NextResponse.json({ invoice: finalInvoice, stockChanges }, { status: 201 })
  } catch (error: any) {
    console.error("Error creating invoice:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
