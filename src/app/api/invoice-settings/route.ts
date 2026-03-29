import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getInvoiceSettings, createOrUpdateInvoiceSettings, getNextInvoiceNumber } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const settings = getInvoiceSettings(businessId)

    // Generate a preview of the next invoice number
    const nextNumber = getNextInvoiceNumber(businessId)

    return NextResponse.json({
      settings: settings || null,
      nextNumber,
    })
  } catch (error) {
    console.error("Error fetching invoice settings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const businessId = await getActiveBusinessId()

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can update invoice settings
    if (user.role === "employee") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const {
      number_prefix,
      number_format,
      number_padding,
      include_year,
      year_format,
      separator,
      next_number,
      thanks_message,
      footer_text,
      default_payment_method_id,
      default_due_days,
      invoice_language,
      show_business_logo,
      billed_by_source,
      show_qr_code,
    } = body

    const settings = createOrUpdateInvoiceSettings(businessId, {
      number_prefix,
      number_format,
      number_padding,
      include_year,
      year_format,
      separator,
      next_number,
      thanks_message,
      footer_text,
      default_payment_method_id,
      default_due_days,
      invoice_language,
      show_business_logo,
      billed_by_source,
      show_qr_code,
    })

    // Generate preview of next number with new settings
    const nextNumber = getNextInvoiceNumber(businessId)

    logAuditEvent({
      userId: user.id,
      action: "invoice_settings_updated",
      details: "Updated invoice settings",
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ settings, nextNumber })
  } catch (error) {
    console.error("Error updating invoice settings:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
