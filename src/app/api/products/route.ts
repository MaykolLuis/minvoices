import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProducts, createProduct } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const includeInactive = searchParams.get("includeInactive") === "true"
    const type = searchParams.get("type") as 'physical' | 'product' | 'service' | 'digital' | 'fee' | null
    const categoryId = searchParams.get("categoryId")
    const search = searchParams.get("search")
    const trackInventoryOnly = searchParams.get("trackInventoryOnly") === "true"
    const limitParam = searchParams.get("limit")

    let products = getProducts(activeBusinessId, {
      includeInactive,
      type: type || undefined,
      categoryId: categoryId || undefined,
      search: search || undefined,
    })

    if (trackInventoryOnly) {
      products = products.filter((p: any) => p.track_inventory === 1)
    }

    if (limitParam) {
      const limit = Math.min(parseInt(limitParam, 10), 200)
      if (!isNaN(limit) && limit > 0) {
        products = products.slice(0, limit)
      }
    }
    
    return NextResponse.json({ products })
  } catch (error: any) {
    console.error("Failed to get products:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can create products
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { 
      type,
      name, 
      description,
      sku,
      category_id,
      unit_id,
      default_unit_price,
      currency_code,
      cost_price,
      tax_rate_id,
      track_inventory,
      stock_on_hand,
      location_id,
      file_path,
      low_stock_threshold,
      low_stock_enabled,
      reorder_quantity,
    } = body

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Product name is required" }, { status: 400 })
    }

    if (!type || !['physical', 'product', 'service', 'digital', 'fee'].includes(type)) {
      return NextResponse.json({ error: "Valid product type is required (physical, service, digital, fee)" }, { status: 400 })
    }

    const product = createProduct({
      business_id: activeBusinessId,
      type,
      name: name.trim(),
      description: description?.trim() || null,
      sku: sku?.trim() || null,
      category_id: category_id || null,
      unit_id: unit_id || null,
      default_unit_price: default_unit_price || 0,
      currency_code: currency_code || 'CZK',
      cost_price: cost_price ?? null,
      tax_rate_id: tax_rate_id || null,
      track_inventory: track_inventory || false,
      stock_on_hand: stock_on_hand || 0,
      location_id: location_id || null,
      file_path: file_path || null,
      userId: currentUser.id,
      low_stock_threshold: low_stock_threshold ?? null,
      low_stock_enabled: low_stock_enabled !== undefined ? low_stock_enabled : true,
      reorder_quantity: reorder_quantity ?? null,
    })

    logAuditEvent({
      userId: currentUser.id,
      action: "product_created",
      details: `Created ${type}: ${product.name}${product.sku ? ` (SKU: ${product.sku})` : ""}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ product }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to create product:", error)
    if (error.message?.includes("UNIQUE constraint failed")) {
      if (error.message.includes("sku")) {
        return NextResponse.json({ error: "A product with this SKU already exists" }, { status: 400 })
      }
      return NextResponse.json({ error: "A product with this name already exists" }, { status: 400 })
    }
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
