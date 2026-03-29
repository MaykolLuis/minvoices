import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getProductById, updateProduct, toggleProduct, deleteProduct, checkPhysicalTypeSupport, getProductImages, recordPriceChangeIfNeeded } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import path from "path"
import fs from "fs"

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

    const product = getProductById(id)
    
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (product.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    return NextResponse.json({ product })
  } catch (error: any) {
    console.error("Failed to get product:", error)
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
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { id } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can update products
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingProduct = getProductById(id)
    if (!existingProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (existingProduct.business_id !== activeBusinessId) {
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
      file_path,
      image_path,
      low_stock_threshold,
      low_stock_enabled,
      reorder_quantity,
    } = body

    if (type && !['physical', 'product', 'service', 'digital', 'fee'].includes(type)) {
      return NextResponse.json({ error: "Invalid product type" }, { status: 400 })
    }

    // Check if database supports 'physical' type before updating
    if (type === 'physical' && !checkPhysicalTypeSupport()) {
      return NextResponse.json({ 
        error: "Database constraint doesn't support 'physical' product type yet. Please run the migration script at /scripts/migrate-product-constraint.sql" 
      }, { status: 400 })
    }

    const product = updateProduct(id, {
      type,
      name: name?.trim(),
      description: description !== undefined ? (description?.trim() || null) : undefined,
      sku: sku !== undefined ? (sku?.trim() || null) : undefined,
      category_id: category_id !== undefined ? category_id : undefined,
      unit_id: unit_id !== undefined ? unit_id : undefined,
      default_unit_price,
      currency_code,
      cost_price: cost_price !== undefined ? cost_price : undefined,
      tax_rate_id: tax_rate_id !== undefined ? tax_rate_id : undefined,
      track_inventory,
      stock_on_hand,
      file_path: file_path !== undefined ? file_path : undefined,
      image_path: image_path !== undefined ? image_path : undefined,
      low_stock_threshold: low_stock_threshold !== undefined ? low_stock_threshold : undefined,
      low_stock_enabled: low_stock_enabled !== undefined ? low_stock_enabled : undefined,
      reorder_quantity: reorder_quantity !== undefined ? reorder_quantity : undefined,
    })

    // Record price history if price changed
    if (product && (default_unit_price !== undefined || cost_price !== undefined || currency_code !== undefined)) {
      const priceRecorded = recordPriceChangeIfNeeded(
        id,
        activeBusinessId,
        product.default_unit_price,
        product.currency_code,
        product.cost_price,
        product.tax_rate_id,
        currentUser.id
      )
      if (priceRecorded) {
        logAuditEvent({
          userId: currentUser.id,
          action: "product_price_changed",
          details: `Price changed for ${product.type}: ${product.name} to ${product.default_unit_price} ${product.currency_code}`,
          businessId: activeBusinessId,
          ipAddress,
          userAgent,
        })
      }
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "product_updated",
      details: `Updated ${product?.type}: ${product?.name}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ product })
  } catch (error: any) {
    console.error("Failed to update product:", error)
    if (error.message?.includes("UNIQUE constraint failed")) {
      if (error.message.includes("sku")) {
        return NextResponse.json({ error: "A product with this SKU already exists" }, { status: 400 })
      }
      return NextResponse.json({ error: "A product with this name already exists" }, { status: 400 })
    }
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { id } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can toggle products
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingProduct = getProductById(id)
    if (!existingProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (existingProduct.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const product = toggleProduct(id, currentUser.id)

    logAuditEvent({
      userId: currentUser.id,
      action: product?.is_active ? "product_restored" : "product_archived",
      details: `${product?.is_active ? "Restored" : "Archived"} ${product?.type}: ${product?.name}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ product })
  } catch (error: any) {
    console.error("Failed to toggle product:", error)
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
    const { ipAddress, userAgent } = await getRequestMetadata()
    const { id } = await params
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can delete products
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const existingProduct = getProductById(id)
    if (!existingProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 })
    }

    if (existingProduct.business_id !== activeBusinessId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Delete all gallery images from disk (DB cascade will handle rows)
    const galleryImages = getProductImages(id)
    for (const img of galleryImages) {
      try {
        const imgPath = path.join(process.cwd(), "public", img.image_path)
        if (fs.existsSync(imgPath)) {
          fs.unlinkSync(imgPath)
        }
        const thumbPath = path.join(process.cwd(), "public", img.thumbnail_path)
        if (fs.existsSync(thumbPath) && thumbPath !== imgPath) {
          fs.unlinkSync(thumbPath)
        }
      } catch (fileError) {
        console.error("Failed to delete gallery image:", fileError)
      }
    }

    // Clean up product image folder if it exists (use product's business_id for consistency)
    const productImageDir = path.join(process.cwd(), "public", "uploads", "products", existingProduct.business_id, id)
    if (fs.existsSync(productImageDir)) {
      try {
        // Delete thumbs folder first
        const thumbsDir = path.join(productImageDir, "thumbs")
        if (fs.existsSync(thumbsDir)) {
          fs.rmSync(thumbsDir, { recursive: true, force: true })
        }
        // Delete product folder (will only succeed if empty or we force it)
        fs.rmSync(productImageDir, { recursive: true, force: true })
      } catch (folderError) {
        console.error("Failed to delete product image folder:", folderError)
      }
    }

    // Delete legacy single image if exists (backward compatibility)
    if (existingProduct.image_path) {
      try {
        const imagePath = path.join(process.cwd(), "public", existingProduct.image_path)
        if (fs.existsSync(imagePath)) {
          fs.unlinkSync(imagePath)
        }
        // Also delete thumbnail
        const thumbPath = imagePath.replace(/(\.[^.]+)$/, "-thumb$1")
        if (fs.existsSync(thumbPath)) {
          fs.unlinkSync(thumbPath)
        }
      } catch (fileError) {
        console.error("Failed to delete product image:", fileError)
      }
    }

    // Delete associated digital file if it exists
    if (existingProduct.file_path) {
      try {
        const filePath = path.join(process.cwd(), "public", existingProduct.file_path)
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath)
        }
      } catch (fileError) {
        console.error("Failed to delete digital file:", fileError)
      }
    }

    deleteProduct(id)

    logAuditEvent({
      userId: currentUser.id,
      action: "product_deleted",
      details: `Deleted ${existingProduct.type}: ${existingProduct.name}${existingProduct.sku ? ` (SKU: ${existingProduct.sku})` : ""}`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error("Failed to delete product:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
