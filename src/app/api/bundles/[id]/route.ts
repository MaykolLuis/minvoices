import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getBundleById, updateBundle, deleteBundle } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { id } = await params

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const bundle = getBundleById(id)
    if (!bundle) {
      return NextResponse.json({ error: "Bundle not found" }, { status: 404 })
    }
    if (bundle.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json({ bundle })
  } catch (error: any) {
    console.error("Failed to get bundle:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { id } = await params

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const existing = getBundleById(id)
    if (!existing) {
      return NextResponse.json({ error: "Bundle not found" }, { status: 404 })
    }
    if (existing.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { ipAddress, userAgent } = await getRequestMetadata()
    const body = await request.json()

    const {
      name,
      code,
      description,
      pricing_mode,
      fixed_total_price,
      labor_price,
      tax_rate_id,
      currency_code,
      status,
      components,
    } = body

    if (pricing_mode && !['fixed_total', 'components_plus_labor'].includes(pricing_mode)) {
      return NextResponse.json({ error: "Invalid pricing mode" }, { status: 400 })
    }
    if (status && !['active', 'archived'].includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 })
    }

    const bundle = updateBundle(id, {
      name: name !== undefined ? name : undefined,
      code: code !== undefined ? code : undefined,
      description: description !== undefined ? description : undefined,
      pricing_mode: pricing_mode !== undefined ? pricing_mode : undefined,
      fixed_total_price: fixed_total_price !== undefined ? fixed_total_price : undefined,
      labor_price: labor_price !== undefined ? labor_price : undefined,
      tax_rate_id: tax_rate_id !== undefined ? tax_rate_id : undefined,
      currency_code: currency_code !== undefined ? currency_code : undefined,
      status: status !== undefined ? status : undefined,
      components: components !== undefined ? components : undefined,
    })

    logAuditEvent({
      userId: currentUser.id,
      action: "bundle_updated",
      details: `Updated bundle: ${bundle?.name || existing.name}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ bundle })
  } catch (error: any) {
    console.error("Failed to update bundle:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { id } = await params

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const existing = getBundleById(id)
    if (!existing) {
      return NextResponse.json({ error: "Bundle not found" }, { status: 404 })
    }
    if (existing.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { ipAddress, userAgent } = await getRequestMetadata()
    const deleted = deleteBundle(id)

    if (deleted) {
      logAuditEvent({
        userId: currentUser.id,
        action: "bundle_deleted",
        details: `Deleted bundle: ${existing.name}`,
        businessId: activeBusinessId,
        ipAddress,
        userAgent,
      })
    }

    return NextResponse.json({ success: deleted })
  } catch (error: any) {
    console.error("Failed to delete bundle:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
