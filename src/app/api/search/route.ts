import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const query = searchParams.get("q")?.trim()

    if (!query || query.length < 2) {
      return NextResponse.json({ results: [] })
    }

    const like = `%${query}%`

    // Search clients
    const clients = db.prepare(`
      SELECT id, name, email, company_name, 'client' as type
      FROM clients
      WHERE business_id = ? AND archived_at IS NULL
        AND (name LIKE ? OR email LIKE ? OR company_name LIKE ?)
      ORDER BY name LIMIT 5
    `).all(businessId, like, like, like) as any[]

    // Search products
    const products = db.prepare(`
      SELECT id, name, sku, type as product_type, 'product' as type
      FROM products
      WHERE business_id = ? AND is_active = 1
        AND (name LIKE ? OR sku LIKE ? OR description LIKE ?)
      ORDER BY name LIMIT 5
    `).all(businessId, like, like, like) as any[]

    // Search invoices
    const invoices = db.prepare(`
      SELECT i.id, i.invoice_number, i.client_name, i.client_email, 'invoice' as type,
        s.name as status_name, s.color as status_color
      FROM invoices i
      LEFT JOIN invoice_status s ON i.status_id = s.id
      WHERE i.business_id = ?
        AND (i.invoice_number LIKE ? OR i.client_name LIKE ? OR i.client_email LIKE ?)
      ORDER BY i.created_at DESC LIMIT 5
    `).all(businessId, like, like, like) as any[]

    // Search bundles
    const bundles = db.prepare(`
      SELECT id, name, code, pricing_mode, status, 'bundle' as type
      FROM bundles
      WHERE business_id = ? AND (name LIKE ? OR code LIKE ? OR description LIKE ?)
      ORDER BY name LIMIT 5
    `).all(businessId, like, like, like) as any[]

    // Search users
    const users = db.prepare(`
      SELECT u.id, u.name, u.email, ub.role, 'user' as type
      FROM users u
      INNER JOIN user_businesses ub ON u.id = ub.user_id
      WHERE ub.business_id = ?
        AND (u.name LIKE ? OR u.email LIKE ?)
      ORDER BY u.name LIMIT 5
    `).all(businessId, like, like) as any[]

    return NextResponse.json({
      results: [
        ...clients.map(c => ({ ...c, category: "Clients", url: `/clients/${c.id}`, subtitle: c.email || c.company_name })),
        ...products.map(p => ({ ...p, category: "Products", url: `/products/${p.id}`, subtitle: p.sku || p.product_type })),
        ...bundles.map(b => ({ ...b, category: "Bundles", url: `/products/bundles/${b.id}`, subtitle: b.code || b.pricing_mode, status_name: b.status === "archived" ? "Archived" : undefined, status_color: b.status === "archived" ? "#6B7280" : undefined })),
        ...invoices.map(i => ({ ...i, category: "Invoices", url: `/invoices/${i.id}`, subtitle: i.client_name || i.client_email })),
        ...users.map(u => ({ ...u, category: "Users", url: `/users/${u.id}`, subtitle: u.email })),
      ],
    })
  } catch (error) {
    console.error("Search error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
