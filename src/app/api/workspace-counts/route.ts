import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()

    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Fetch all counts in a single query for efficiency
    // Note: clients uses archived_at, tax_rates has no is_active, client_tags uses archived_at
    const counts = db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM user_businesses WHERE business_id = ?) as users,
        (SELECT COUNT(*) FROM job_titles WHERE (business_id = ? OR business_id IS NULL) AND archived_at IS NULL) as jobTitles,
        (SELECT COUNT(*) FROM clients WHERE business_id = ? AND archived_at IS NULL) as clients,
        (SELECT COUNT(*) FROM tiers WHERE (business_id = ? OR business_id IS NULL) AND is_active = 1) as tiers,
        (SELECT COUNT(*) FROM client_tags WHERE (business_id = ? OR business_id IS NULL) AND archived_at IS NULL) as clientTags,
        (SELECT COUNT(*) FROM products WHERE business_id = ? AND is_active = 1) as products,
        (SELECT COUNT(*) FROM units WHERE business_id = ? AND is_active = 1) as units,
        (SELECT COUNT(*) FROM product_categories WHERE business_id = ? AND is_active = 1) as categories,
        (SELECT COUNT(*) FROM currencies WHERE (business_id = ? OR business_id IS NULL) AND is_active = 1) as currencies,
        (SELECT COUNT(*) FROM tax_rates WHERE (business_id = ? OR business_id IS NULL)) as taxRates,
        (SELECT COUNT(*) FROM countries WHERE (business_id = ? OR business_id IS NULL) AND is_active = 1) as countries,
        (SELECT COUNT(*) FROM payment_methods WHERE (business_id = ? OR business_id IS NULL) AND is_active = 1) as paymentMethods,
        (SELECT COUNT(*) FROM invoice_status WHERE (business_id = ? OR business_id IS NULL) AND is_active = 1) as invoiceStatuses,
        (SELECT COUNT(*) FROM storage_locations WHERE business_id = ? AND is_active = 1) as storageLocations,
        (SELECT COUNT(*) FROM inventory_movements WHERE business_id = ?) as movements,
        (SELECT COUNT(*) FROM inventory_receipts WHERE business_id = ? AND (archived_at IS NULL OR archived_at = '')) as shipments,
        (SELECT COUNT(*) FROM inventory_receipts WHERE business_id = ?) as shipmentsAll,
        (SELECT COUNT(*) FROM stock_takes WHERE business_id = ?) as stockTakes,
        (SELECT COUNT(*) FROM bundles WHERE business_id = ? AND status = 'active') as bundles
    `).get(
      businessId, businessId, businessId, businessId, businessId,
      businessId, businessId, businessId, businessId, businessId,
      businessId, businessId, businessId, businessId, businessId,
      businessId, businessId, businessId, businessId
    ) as Record<string, number>

    // Also count client statuses (distinct status values from clients table)
    let clientStatuses = 0
    try {
      const statusCount = db.prepare(
        `SELECT COUNT(DISTINCT status) as count FROM clients WHERE business_id = ?`
      ).get(businessId) as { count: number } | undefined
      clientStatuses = statusCount?.count || 0
    } catch {
      clientStatuses = 4 // default: active, inactive, blocked, archived
    }

    return NextResponse.json({
      users: counts.users || 0,
      jobTitles: counts.jobTitles || 0,
      clients: counts.clients || 0,
      tiers: counts.tiers || 0,
      clientTags: counts.clientTags || 0,
      clientStatuses,
      products: counts.products || 0,
      units: counts.units || 0,
      categories: counts.categories || 0,
      currencies: counts.currencies || 0,
      taxRates: counts.taxRates || 0,
      countries: counts.countries || 0,
      paymentMethods: counts.paymentMethods || 0,
      invoiceStatuses: counts.invoiceStatuses || 0,
      storageLocations: counts.storageLocations || 0,
      movements: counts.movements || 0,
      shipments: counts.shipments || 0,
      shipmentsAll: counts.shipmentsAll || 0,
      stockTakes: counts.stockTakes || 0,
      bundles: counts.bundles || 0,
    })
  } catch (error) {
    console.error("Error fetching workspace counts:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
