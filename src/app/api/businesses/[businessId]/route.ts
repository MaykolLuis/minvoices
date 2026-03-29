import { NextRequest, NextResponse } from "next/server"
import { requireUser } from "@/lib/auth"
import { db } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const resolvedParams = await params
    const businessId = resolvedParams.businessId

    // Check if user has access to this business
    const userBusiness = db.prepare(`
      SELECT ub.role FROM user_businesses ub
      WHERE ub.user_id = ? AND ub.business_id = ?
    `).get(currentUser.id, businessId) as { role: string } | undefined

    if (!userBusiness) {
      return NextResponse.json({ error: "Business not found" }, { status: 404 })
    }

    const business = db.prepare("SELECT * FROM businesses WHERE id = ?").get(businessId)

    // Get user stats for the business
    const userStats = db.prepare(`
      SELECT COUNT(*) as total
      FROM user_businesses
      WHERE business_id = ?
    `).get(businessId) as { total: number }

    // Get last added user
    const lastUser = db.prepare(`
      SELECT u.name, u.created_at
      FROM users u
      JOIN user_businesses ub ON u.id = ub.user_id
      WHERE ub.business_id = ?
      ORDER BY u.created_at DESC
      LIMIT 1
    `).get(businessId) as { name: string; created_at: string } | undefined

    // Get real counts from database
    const clientCount = db.prepare(`
      SELECT COUNT(*) as total FROM clients WHERE business_id = ?
    `).get(businessId) as { total: number }

    const productCount = db.prepare(`
      SELECT COUNT(*) as total FROM products WHERE business_id = ?
    `).get(businessId) as { total: number }

    const invoiceCount = db.prepare(`
      SELECT COUNT(*) as total FROM invoices WHERE business_id = ?
    `).get(businessId) as { total: number }

    // Get last added client
    const lastClient = db.prepare(`
      SELECT name, created_at FROM clients 
      WHERE business_id = ? 
      ORDER BY created_at DESC LIMIT 1
    `).get(businessId) as { name: string; created_at: string } | undefined

    // Get last added product
    const lastProduct = db.prepare(`
      SELECT name, created_at FROM products 
      WHERE business_id = ? 
      ORDER BY created_at DESC LIMIT 1
    `).get(businessId) as { name: string; created_at: string } | undefined

    // Get last added invoice
    const lastInvoice = db.prepare(`
      SELECT invoice_number as name, created_at FROM invoices 
      WHERE business_id = ? 
      ORDER BY created_at DESC LIMIT 1
    `).get(businessId) as { name: string; created_at: string } | undefined

    const stats = {
      users: {
        total: userStats.total || 0,
        lastAdded: lastUser ? { name: lastUser.name, date: lastUser.created_at } : null,
      },
      invoices: {
        total: invoiceCount.total || 0,
        lastAdded: lastInvoice ? { name: lastInvoice.name, date: lastInvoice.created_at } : null,
      },
      clients: {
        total: clientCount.total || 0,
        lastAdded: lastClient ? { name: lastClient.name, date: lastClient.created_at } : null,
      },
      products: {
        total: productCount.total || 0,
        lastAdded: lastProduct ? { name: lastProduct.name, date: lastProduct.created_at } : null,
      },
    }

    return NextResponse.json({ business, stats })
  } catch (error) {
    console.error("Failed to fetch business:", error)
    return NextResponse.json({ error: "Failed to fetch business" }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const resolvedParams = await params
    const businessId = resolvedParams.businessId

    // Only owners can edit business
    if (currentUser.role !== "owner") {
      return NextResponse.json({ error: "Only owners can edit business settings" }, { status: 403 })
    }

    // Check if user has access to this business as owner
    const userBusiness = db.prepare(`
      SELECT ub.role FROM user_businesses ub
      WHERE ub.user_id = ? AND ub.business_id = ?
    `).get(currentUser.id, businessId) as { role: string } | undefined

    if (!userBusiness || userBusiness.role !== "owner") {
      return NextResponse.json({ error: "You don't have permission to edit this business" }, { status: 403 })
    }

    const body = await request.json()
    const { 
      name, 
      address_line, 
      city, 
      state, 
      postal_code, 
      country, 
      phone, 
      email, 
      website,
      identification_number,
      currency_code,
      default_tax_rate_id,
      bank_account 
    } = body

    if (!name?.trim()) {
      return NextResponse.json({ error: "Business name is required" }, { status: 400 })
    }

    // Check if business name already exists (excluding current business)
    const existingBusiness = db
      .prepare("SELECT id FROM businesses WHERE LOWER(name) = LOWER(?) AND id != ?")
      .get(name.trim(), businessId) as { id: string } | undefined

    if (existingBusiness) {
      return NextResponse.json({ error: "Business name already exists" }, { status: 409 })
    }

    // Get current business data to track changes
    const currentBusiness = db.prepare("SELECT * FROM businesses WHERE id = ?").get(businessId) as any

    // Track changed fields
    const changedFields: string[] = []
    if (currentBusiness.name !== name.trim()) changedFields.push("name")
    if (currentBusiness.address_line !== (address_line?.trim() || null)) changedFields.push("address")
    if (currentBusiness.city !== (city?.trim() || null)) changedFields.push("city")
    if (currentBusiness.state !== (state?.trim() || null)) changedFields.push("state")
    if (currentBusiness.postal_code !== (postal_code?.trim() || null)) changedFields.push("postal code")
    if (currentBusiness.country !== (country?.trim() || null)) changedFields.push("country")
    if (currentBusiness.phone !== (phone?.trim() || null)) changedFields.push("phone")
    if (currentBusiness.email !== (email?.trim() || null)) changedFields.push("email")
    if (currentBusiness.website !== (website?.trim() || null)) changedFields.push("website")
    if (currentBusiness.identification_number !== (identification_number?.trim() || null)) changedFields.push("tax ID")
    if (currentBusiness.currency_code !== (currency_code?.trim() || "CZK")) changedFields.push("currency")
    if (currentBusiness.default_tax_rate_id !== (default_tax_rate_id?.trim() || null)) changedFields.push("default tax rate")
    if (currentBusiness.bank_account !== (bank_account?.trim() || null)) changedFields.push("bank account")

    // Update business
    db.prepare(`
      UPDATE businesses
      SET name = ?, address_line = ?, city = ?, state = ?, postal_code = ?, 
          country = ?, phone = ?, email = ?, website = ?, 
          identification_number = ?, currency_code = ?, default_tax_rate_id = ?, bank_account = ?
      WHERE id = ?
    `).run(
      name.trim(),
      address_line?.trim() || null,
      city?.trim() || null,
      state?.trim() || null,
      postal_code?.trim() || null,
      country?.trim() || null,
      phone?.trim() || null,
      email?.trim() || null,
      website?.trim() || null,
      identification_number?.trim() || null,
      currency_code?.trim() || "CZK",
      default_tax_rate_id?.trim() || null,
      bank_account?.trim() || null,
      businessId
    )

    // Log audit event with changed fields
    const details = changedFields.length > 0
      ? `Updated business "${name.trim()}": changed ${changedFields.join(", ")}`
      : `Updated business "${name.trim()}" (no changes)`
    
    logAuditEvent({
      userId: currentUser.id,
      action: "business_updated",
      details,
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to update business:", error)
    return NextResponse.json({ error: "Failed to update business" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ businessId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()
    const resolvedParams = await params
    const businessId = resolvedParams.businessId

    // Only owners can delete business
    if (currentUser.role !== "owner") {
      return NextResponse.json({ error: "Only owners can delete businesses" }, { status: 403 })
    }

    // Check if user has access to this business as owner
    const userBusiness = db.prepare(`
      SELECT ub.role FROM user_businesses ub
      WHERE ub.user_id = ? AND ub.business_id = ?
    `).get(currentUser.id, businessId) as { role: string } | undefined

    if (!userBusiness || userBusiness.role !== "owner") {
      return NextResponse.json({ error: "You don't have permission to delete this business" }, { status: 403 })
    }

    // Check if this is the last business
    const businessCount = db.prepare("SELECT COUNT(*) as count FROM businesses").get() as { count: number }
    if (businessCount.count <= 1) {
      return NextResponse.json({ error: "Cannot delete the last business" }, { status: 400 })
    }

    const business = db.prepare("SELECT name FROM businesses WHERE id = ?").get(businessId) as { name: string }

    // Delete all related data for this business
    db.prepare("DELETE FROM currencies WHERE business_id = ?").run(businessId)
    db.prepare("DELETE FROM countries WHERE business_id = ?").run(businessId)
    db.prepare("DELETE FROM tax_rates WHERE business_id = ?").run(businessId)
    db.prepare("DELETE FROM payment_methods WHERE business_id = ?").run(businessId)
    db.prepare("DELETE FROM invoice_status WHERE business_id = ?").run(businessId)
    db.prepare(
      "UPDATE users SET job_title_id = NULL WHERE job_title_id IN (SELECT id FROM job_titles WHERE business_id = ?)"
    ).run(businessId)
    db.prepare("DELETE FROM job_titles WHERE business_id = ?").run(businessId)
    db.prepare("DELETE FROM user_businesses WHERE business_id = ?").run(businessId)
    db.prepare("DELETE FROM audit_logs WHERE business_id = ?").run(businessId)
    
    // Delete business
    db.prepare("DELETE FROM businesses WHERE id = ?").run(businessId)

    // Log audit event (note: businessId is null since the business is deleted)
    logAuditEvent({
      userId: currentUser.id,
      action: "business_deleted",
      details: `Deleted business: ${business.name}`,
      businessId: null,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to delete business:", error)
    return NextResponse.json({ error: "Failed to delete business" }, { status: 500 })
  }
}
