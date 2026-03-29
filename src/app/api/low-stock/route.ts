import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getLowStockCount, getOutOfStockCount, getLowStockProducts, updateProductThreshold, getProductById } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const { searchParams } = new URL(request.url)
    const countOnly = searchParams.get("countOnly") === "true"

    if (countOnly) {
      const count = getLowStockCount(businessId)
      const outOfStockCount = getOutOfStockCount(businessId)
      return NextResponse.json({ count, outOfStockCount })
    }

    const products = getLowStockProducts(businessId)
    const count = products.length
    return NextResponse.json({ count, products })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    if (user.role !== "owner" && user.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { productId, low_stock_threshold, low_stock_enabled, reorder_quantity } = body

    if (!productId) {
      return NextResponse.json({ error: "Product ID is required" }, { status: 400 })
    }

    const existing = getProductById(productId)
    if (!existing || existing.business_id !== businessId) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    const updated = updateProductThreshold(productId, {
      low_stock_threshold: low_stock_threshold ?? null,
      low_stock_enabled: low_stock_enabled !== undefined ? low_stock_enabled : undefined,
      reorder_quantity: reorder_quantity !== undefined ? reorder_quantity : undefined,
    })

    logAuditEvent({
      userId: user.id,
      action: "product_threshold_updated",
      details: `Updated low stock threshold for "${existing.name}": threshold=${low_stock_threshold ?? "none"}, enabled=${low_stock_enabled ?? existing.low_stock_enabled}`,
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ product: updated })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
