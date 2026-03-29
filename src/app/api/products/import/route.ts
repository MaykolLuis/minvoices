import { NextRequest, NextResponse } from "next/server"
import { randomUUID } from "crypto"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import {
  db,
  getProducts,
  getProductCategories,
  createProductCategory,
  getNextCategorySortOrder,
  getUnits,
  createUnit,
  getTaxRates,
  createProduct,
  updateProduct,
  ensureDefaultLocation,
  applyMovementReceive,
  getStorageLocations,
} from "@/lib/db"

// ── Types ──

interface ImportRow {
  name?: string
  type?: string
  sku?: string
  description?: string
  unit_price?: string | number
  cost_price?: string | number
  currency_code?: string
  category?: string
  category_id?: string
  unit?: string
  unit_id?: string
  tax_rate?: string
  track_inventory?: string | boolean | number
  opening_stock_qty?: string | number
  opening_stock_location?: string
  is_active?: string | boolean | number
}

interface ImportOptions {
  updateBySku: boolean
  updateByName: boolean
  skipDuplicates: boolean
  autoCreateRefs: boolean
  defaultLocationId?: string
}

interface RowResult {
  rowIndex: number
  status: "created" | "updated" | "skipped" | "error"
  productId?: string
  message?: string
}

// ── Helpers ──

const VALID_TYPES = ["physical", "service", "digital", "fee"] as const
type ProductType = typeof VALID_TYPES[number]

function normalizeType(raw?: string): ProductType | null {
  if (!raw) return null
  const lower = raw.trim().toLowerCase()
  if (lower === "product") return "physical"
  if (VALID_TYPES.includes(lower as ProductType)) return lower as ProductType
  return null
}

function parseBool(val: unknown): boolean {
  if (val === undefined || val === null || val === "") return false
  if (typeof val === "boolean") return val
  if (typeof val === "number") return val === 1
  const s = String(val).trim().toLowerCase()
  return s === "true" || s === "1" || s === "yes"
}

function parseNum(val: unknown): number | null {
  if (val === undefined || val === null || val === "") return null
  const n = Number(val)
  return isNaN(n) ? null : n
}

// ── POST handler ──

export async function POST(request: NextRequest) {
  try {
    const user = await requireUser()
    const businessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Permission check
    const ub = db.prepare("SELECT role FROM user_businesses WHERE user_id = ? AND business_id = ?").get(user.id, businessId) as { role: string } | undefined
    const role = ub?.role || "employee"
    if (role === "employee") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 })
    }

    const body = await request.json()
    const rows: ImportRow[] = body.rows || []
    const options: ImportOptions = body.options || { updateBySku: false, autoCreateRefs: false }

    if (!rows.length) {
      return NextResponse.json({ error: "No rows to import" }, { status: 400 })
    }

    // Pre-load reference data
    const existingProducts = getProducts(businessId, { includeInactive: true })
    const skuMap = new Map<string, any>()
    const nameMap = new Map<string, any>()
    for (const p of existingProducts) {
      if (p.sku) skuMap.set(p.sku.toLowerCase(), p)
      nameMap.set(p.name.toLowerCase(), p)
    }

    const categories = getProductCategories(businessId)
    const categoryByName = new Map<string, any>()
    for (const c of categories) {
      categoryByName.set(c.name.toLowerCase(), c)
    }

    const units = getUnits(businessId)
    const unitByName = new Map<string, any>()
    const unitByAbbr = new Map<string, any>()
    for (const u of units) {
      unitByName.set(u.name.toLowerCase(), u)
      unitByAbbr.set(u.abbreviation.toLowerCase(), u)
    }

    const taxRates = getTaxRates(false, businessId)
    const taxByName = new Map<string, any>()
    const taxByRate = new Map<string, any>()
    for (const t of taxRates) {
      taxByName.set(t.name.toLowerCase(), t)
      // Also match by "20" or "20%" patterns
      taxByRate.set(String(t.rate), t)
      taxByRate.set(`${t.rate}%`, t)
    }

    const locations = getStorageLocations(businessId)
    const locationByName = new Map<string, any>()
    const locationByCode = new Map<string, any>()
    for (const loc of locations) {
      locationByName.set(loc.name.toLowerCase(), loc)
      if (loc.code) locationByCode.set(loc.code.toLowerCase(), loc)
    }

    // Get business default currency
    const biz = db.prepare("SELECT currency_code FROM businesses WHERE id = ?").get(businessId) as { currency_code?: string } | undefined
    const defaultCurrency = biz?.currency_code || "CZK"

    // Process each row
    const results: RowResult[] = []
    let created = 0, updated = 0, skipped = 0, errors = 0

    // Use a transaction for atomicity
    const importTransaction = db.transaction(() => {
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]
        const rowIndex = i

        // ── Validate required fields ──
        const name = row.name?.toString().trim()
        if (!name) {
          results.push({ rowIndex, status: "error", message: "Missing required field: name" })
          errors++
          continue
        }

        const type = normalizeType(row.type?.toString())
        if (!type) {
          results.push({ rowIndex, status: "error", message: `Invalid type: "${row.type}". Must be one of: physical, service, digital, fee` })
          errors++
          continue
        }

        // ── Parse numeric fields ──
        const unitPrice = parseNum(row.unit_price)
        if (unitPrice !== null && unitPrice < 0) {
          results.push({ rowIndex, status: "error", message: "unit_price must be >= 0" })
          errors++
          continue
        }

        const costPrice = parseNum(row.cost_price)
        if (costPrice !== null && costPrice < 0) {
          results.push({ rowIndex, status: "error", message: "cost_price must be >= 0" })
          errors++
          continue
        }

        // ── Resolve category ──
        let categoryId: string | null = null
        const categoryName = row.category?.toString().trim()
        if (row.category_id) {
          categoryId = row.category_id.toString().trim()
        } else if (categoryName) {
          const existing = categoryByName.get(categoryName.toLowerCase())
          if (existing) {
            categoryId = existing.id
          } else if (options.autoCreateRefs) {
            const newCat = createProductCategory({ name: categoryName, business_id: businessId })
            categoryByName.set(categoryName.toLowerCase(), newCat)
            categoryId = newCat.id
          } else {
            results.push({ rowIndex, status: "error", message: `Category "${categoryName}" not found. Enable "Auto-create missing" to create it automatically.` })
            errors++
            continue
          }
        }

        // ── Resolve unit ──
        let unitId: string | null = null
        const unitName = row.unit?.toString().trim()
        if (row.unit_id) {
          unitId = row.unit_id.toString().trim()
        } else if (unitName) {
          const byName = unitByName.get(unitName.toLowerCase())
          const byAbbr = unitByAbbr.get(unitName.toLowerCase())
          const existing = byName || byAbbr
          if (existing) {
            unitId = existing.id
          } else if (options.autoCreateRefs) {
            const newUnit = createUnit({ name: unitName, abbreviation: unitName.substring(0, 10), business_id: businessId })
            unitByName.set(unitName.toLowerCase(), newUnit)
            unitByAbbr.set(newUnit.abbreviation.toLowerCase(), newUnit)
            unitId = newUnit.id
          } else {
            results.push({ rowIndex, status: "error", message: `Unit "${unitName}" not found. Enable "Auto-create missing" to create it automatically.` })
            errors++
            continue
          }
        }

        // ── Resolve tax rate ──
        let taxRateId: string | null = null
        const taxRateStr = row.tax_rate?.toString().trim()
        if (taxRateStr) {
          // Try match by name, then by rate value
          const byName = taxByName.get(taxRateStr.toLowerCase())
          const byRate = taxByRate.get(taxRateStr.replace("%", "").trim())
          const byRatePercent = taxByRate.get(taxRateStr)
          const existing = byName || byRate || byRatePercent
          if (existing) {
            taxRateId = existing.id
          } else {
            // Try to parse as number and match
            const rateNum = parseFloat(taxRateStr.replace("%", ""))
            if (!isNaN(rateNum)) {
              const byNum = taxByRate.get(String(rateNum))
              if (byNum) {
                taxRateId = byNum.id
              }
            }
            if (!taxRateId) {
              results.push({ rowIndex, status: "error", message: `Tax rate "${taxRateStr}" not found. Create it in Tax & Currency settings first.` })
              errors++
              continue
            }
          }
        }

        // ── Track inventory ──
        let trackInventory = parseBool(row.track_inventory)
        if (trackInventory && type !== "physical") {
          trackInventory = false // silently ignore
        }

        // ── Currency ──
        const currencyCode = row.currency_code?.toString().trim() || defaultCurrency

        // ── SKU and update logic ──
        const sku = row.sku?.toString().trim() || null
        const isActive = row.is_active === undefined || row.is_active === "" ? true : parseBool(row.is_active)
        const openingQty = parseNum(row.opening_stock_qty)

        // Check if we should update an existing product
        let existingProduct: any = null
        if (options.updateBySku && sku) {
          existingProduct = skuMap.get(sku.toLowerCase())
        }
        if (!existingProduct && options.updateByName) {
          existingProduct = nameMap.get(name.toLowerCase())
        }

        // Skip duplicates mode: skip if product exists by SKU or name
        if (!existingProduct && options.skipDuplicates) {
          const dupBySku = sku ? skuMap.has(sku.toLowerCase()) : false
          const dupByName = nameMap.has(name.toLowerCase())
          if (dupBySku || dupByName) {
            results.push({ rowIndex, status: "skipped", message: `Product already exists (matched by ${dupBySku ? "SKU" : "name"})` })
            skipped++
            continue
          }
        }

        if (!existingProduct && sku) {
          // Check for SKU uniqueness when creating
          if (skuMap.has(sku.toLowerCase())) {
            results.push({ rowIndex, status: "error", message: `SKU "${sku}" already exists. Choose "Replace existing" to update instead.` })
            errors++
            continue
          }
        }

        // Also check name uniqueness when creating (not updating)
        if (!existingProduct && !options.skipDuplicates && nameMap.has(name.toLowerCase())) {
          results.push({ rowIndex, status: "error", message: `Product "${name}" already exists. Choose "Replace existing" or "Skip duplicates".` })
          errors++
          continue
        }

        if (existingProduct) {
          // ── Update existing ──
          updateProduct(existingProduct.id, {
            type,
            name,
            description: row.description?.toString().trim() || existingProduct.description,
            sku,
            category_id: categoryId ?? existingProduct.category_id,
            unit_id: unitId ?? existingProduct.unit_id,
            default_unit_price: unitPrice ?? existingProduct.default_unit_price,
            currency_code: currencyCode,
            cost_price: costPrice ?? existingProduct.cost_price,
            tax_rate_id: taxRateId ?? existingProduct.tax_rate_id,
            track_inventory: trackInventory,
          })

          results.push({ rowIndex, status: "updated", productId: existingProduct.id })
          updated++
        } else {
          // ── Create new ──
          const newProduct = createProduct({
            business_id: businessId,
            type,
            name,
            description: row.description?.toString().trim() || null,
            sku,
            category_id: categoryId,
            unit_id: unitId,
            default_unit_price: unitPrice ?? 0,
            currency_code: currencyCode,
            cost_price: costPrice ?? null,
            tax_rate_id: taxRateId,
            track_inventory: trackInventory,
            stock_on_hand: 0,
            userId: user.id,
          })

          // Track the new product so subsequent rows can detect duplicates
          if (sku) {
            skuMap.set(sku.toLowerCase(), newProduct)
          }
          nameMap.set(name.toLowerCase(), newProduct)

          // Handle is_active=false: archive the product
          if (!isActive) {
            db.prepare("UPDATE products SET is_active = 0, archived_at = CURRENT_TIMESTAMP, archived_by = ? WHERE id = ?")
              .run(user.id, newProduct.id)
          }

          // ── Opening stock ──
          if (openingQty && openingQty > 0 && trackInventory && type === "physical") {
            let locationId: string | undefined
            const locName = row.opening_stock_location?.toString().trim()
            if (locName) {
              const loc = locationByName.get(locName.toLowerCase()) || locationByCode.get(locName.toLowerCase())
              if (loc) locationId = loc.id
            }
            if (!locationId && options.defaultLocationId) {
              locationId = options.defaultLocationId
            }
            if (!locationId) {
              const defaultLoc = ensureDefaultLocation(businessId)
              locationId = defaultLoc.id
            }

            applyMovementReceive(businessId, newProduct.id, locationId, openingQty, {
              reason: "initial_stock",
              sourceType: "import",
              notes: "Opening stock from CSV import",
              userId: user.id,
            })
          }

          results.push({ rowIndex, status: "created", productId: newProduct.id })
          created++
        }
      }
    })

    importTransaction()

    // Audit log the import
    const parts: string[] = []
    if (created > 0) parts.push(`${created} created`)
    if (updated > 0) parts.push(`${updated} updated`)
    if (skipped > 0) parts.push(`${skipped} skipped`)
    if (errors > 0) parts.push(`${errors} errors`)

    logAuditEvent({
      userId: user.id,
      action: "product_imported",
      details: `CSV import: ${rows.length} rows processed (${parts.join(", ")})`,
      businessId,
      ipAddress,
      userAgent,
    })

    // Log individual created/updated products for per-product activity
    for (const r of results) {
      if (r.status === "created") {
        const row = rows[r.rowIndex]
        logAuditEvent({
          userId: user.id,
          action: "product_created",
          details: `Created ${row.type || "product"}: ${row.name}${row.sku ? ` (SKU: ${row.sku})` : ""} via CSV import`,
          businessId,
          ipAddress,
          userAgent,
        })
      } else if (r.status === "updated") {
        const row = rows[r.rowIndex]
        logAuditEvent({
          userId: user.id,
          action: "product_updated",
          details: `Updated ${row.type || "product"}: ${row.name}${row.sku ? ` (SKU: ${row.sku})` : ""} via CSV import`,
          businessId,
          ipAddress,
          userAgent,
        })
      }
    }

    return NextResponse.json({
      results,
      summary: { created, updated, skipped, errors, total: rows.length },
    })
  } catch (error: any) {
    console.error("Import error:", error)
    return NextResponse.json(
      { error: error.message || "Import failed" },
      { status: 500 }
    )
  }
}
