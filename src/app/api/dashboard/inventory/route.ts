import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) return NextResponse.json({ error: "No active business" }, { status: 400 })

    const biz = db.prepare("SELECT currency_code FROM businesses WHERE id = ?").get(businessId) as { currency_code: string } | undefined
    const currency = biz?.currency_code || "CZK"

    const now = new Date()
    const daysParam = parseInt(request.nextUrl.searchParams.get("days") || "30", 10)
    const days = [7, 30, 90, 365].includes(daysParam) ? daysParam : 30
    const periodAgo = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString()

    // ── Total inventory value ──
    const inventoryValue = db.prepare(`
      SELECT
        COALESCE(SUM(b.quantity * COALESCE(p.cost_price, 0)), 0) as total_value,
        COALESCE(SUM(b.quantity), 0) as total_qty,
        COUNT(DISTINCT b.product_id) as product_count
      FROM inventory_balances b
      JOIN products p ON p.id = b.product_id
        AND p.business_id = ?
        AND p.type = 'physical'
        AND p.track_inventory = 1
        AND p.is_active = 1
        AND p.archived_at IS NULL
        AND (p.currency_code IS NULL OR p.currency_code = '' OR p.currency_code = ?)
      WHERE b.business_id = ? AND b.quantity > 0
    `).get(businessId, currency, businessId) as { total_value: number; total_qty: number; product_count: number }

    // ── Low stock products ──
    const lowStockProducts = db.prepare(`
      SELECT
        p.id, p.name, p.sku, p.stock_on_hand,
        p.low_stock_threshold,
        COALESCE(pi.thumbnail_path, p.image_path) as image_path,
        p.default_unit_price as unit_price,
        pc.name as category_name
      FROM products p
      LEFT JOIN product_categories pc ON pc.id = p.category_id
      LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
      WHERE p.business_id = ? AND p.is_active = 1
        AND p.type IN ('physical', 'product')
        AND p.track_inventory = 1
        AND p.low_stock_enabled = 1
        AND p.low_stock_threshold IS NOT NULL
        AND p.stock_on_hand <= p.low_stock_threshold
      ORDER BY (p.stock_on_hand - p.low_stock_threshold) ASC, p.name
      LIMIT 20
    `).all(businessId) as {
      id: string; name: string; sku: string | null
      stock_on_hand: number; low_stock_threshold: number
      image_path: string | null; unit_price: number | null; category_name: string | null
    }[]

    // ── Out of stock products ──
    const outOfStockProducts = db.prepare(`
      SELECT
        p.id, p.name, p.sku, p.stock_on_hand,
        p.low_stock_threshold,
        COALESCE(pi.thumbnail_path, p.image_path) as image_path,
        p.default_unit_price as unit_price,
        pc.name as category_name
      FROM products p
      LEFT JOIN product_categories pc ON pc.id = p.category_id
      LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
      WHERE p.business_id = ? AND p.is_active = 1
        AND p.type IN ('physical', 'product')
        AND p.track_inventory = 1
        AND p.archived_at IS NULL
        AND p.stock_on_hand <= 0
      ORDER BY p.name
      LIMIT 20
    `).all(businessId) as {
      id: string; name: string; sku: string | null
      stock_on_hand: number; low_stock_threshold: number
      image_path: string | null; unit_price: number | null; category_name: string | null
    }[]

    // ── Top moving products (last N days by inventory movements) ──
    const topMovers = db.prepare(`
      SELECT
        p.id, p.name, p.sku,
        p.default_unit_price as unit_price,
        COALESCE(pi.thumbnail_path, p.image_path) as image_path,
        COALESCE(SUM(CASE WHEN sm.movement_type = 'decrease' THEN sm.quantity ELSE 0 END), 0) as qty_sold,
        COALESCE(SUM(CASE WHEN sm.movement_type = 'increase' THEN sm.quantity ELSE 0 END), 0) as qty_received,
        COUNT(*) as movement_count
      FROM inventory_movements sm
      JOIN products p ON p.id = sm.product_id
      LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
      WHERE sm.business_id = ?
        AND sm.created_at >= ?
      GROUP BY sm.product_id
      ORDER BY qty_sold DESC
      LIMIT 10
    `).all(businessId, periodAgo) as {
      id: string; name: string; sku: string | null
      unit_price: number | null; image_path: string | null
      qty_sold: number; qty_received: number; movement_count: number
    }[]

    // ── Products not sold in 90 days ──
    const staleProducts = db.prepare(`
      SELECT p.id, p.name, p.sku, p.stock_on_hand, p.cost_price, p.default_unit_price as unit_price,
        COALESCE(pi.thumbnail_path, p.image_path) as image_path,
        MAX(sm.created_at) as last_movement_date
      FROM products p
      LEFT JOIN product_images pi ON pi.product_id = p.id AND pi.is_cover = 1
      LEFT JOIN inventory_movements sm ON sm.product_id = p.id
        AND sm.movement_type = 'decrease'
        AND sm.business_id = ?
      WHERE p.business_id = ? AND p.is_active = 1
        AND p.type IN ('physical', 'product')
        AND p.track_inventory = 1
        AND p.stock_on_hand > 0
      GROUP BY p.id
      HAVING last_movement_date IS NULL OR last_movement_date < ?
      ORDER BY p.stock_on_hand * COALESCE(p.cost_price, 0) DESC
      LIMIT 10
    `).all(businessId, businessId, ninetyDaysAgo) as {
      id: string; name: string; sku: string | null
      stock_on_hand: number; cost_price: number | null; unit_price: number | null
      image_path: string | null; last_movement_date: string | null
    }[]

    // ── Stock movements chart (last 30 days, grouped by day) ──
    const movementsChart = db.prepare(`
      SELECT
        DATE(sm.created_at) as date,
        COALESCE(SUM(CASE WHEN sm.movement_type = 'increase' THEN sm.quantity ELSE 0 END), 0) as qty_in,
        COALESCE(SUM(CASE WHEN sm.movement_type = 'decrease' THEN sm.quantity ELSE 0 END), 0) as qty_out
      FROM inventory_movements sm
      WHERE sm.business_id = ?
        AND sm.created_at >= ?
      GROUP BY DATE(sm.created_at)
      ORDER BY date
    `).all(businessId, periodAgo) as { date: string; qty_in: number; qty_out: number }[]

    return NextResponse.json({
      currency,
      inventoryValue: {
        totalValue: inventoryValue.total_value,
        totalQty: inventoryValue.total_qty,
        productCount: inventoryValue.product_count,
      },
      lowStockProducts,
      outOfStockProducts,
      topMovers,
      staleProducts,
      movementsChart,
    })
  } catch (error: any) {
    console.error("Dashboard inventory error:", error)
    return NextResponse.json({ error: error.message || "Failed to load inventory data" }, { status: 500 })
  }
}
