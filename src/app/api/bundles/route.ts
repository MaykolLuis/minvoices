import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getBundles, createBundle } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const search = searchParams.get("search") || undefined
    const includeArchived = searchParams.get("includeArchived") === "true"

    const bundles = getBundles(activeBusinessId, { search, includeArchived })
    return NextResponse.json({ bundles })
  } catch (error: any) {
    console.error("Failed to get bundles:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()

    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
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
      components,
    } = body

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Bundle name is required" }, { status: 400 })
    }

    if (!pricing_mode || !['fixed_total', 'components_plus_labor'].includes(pricing_mode)) {
      return NextResponse.json({ error: "Valid pricing mode is required (fixed_total or components_plus_labor)" }, { status: 400 })
    }

    const bundle = createBundle({
      business_id: activeBusinessId,
      name: name.trim(),
      code: code?.trim() || null,
      description: description?.trim() || null,
      pricing_mode,
      fixed_total_price: fixed_total_price ?? null,
      labor_price: labor_price ?? 0,
      tax_rate_id: tax_rate_id || null,
      currency_code: currency_code || 'CZK',
      components: components || [],
    })

    logAuditEvent({
      userId: currentUser.id,
      action: "bundle_created",
      details: `Created bundle: ${bundle.name}${bundle.code ? ` (${bundle.code})` : ""}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ bundle }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to create bundle:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
