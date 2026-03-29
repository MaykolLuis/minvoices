import { NextRequest, NextResponse } from "next/server"
import { randomUUID } from "node:crypto"
import { requireUser } from "@/lib/auth"
import { db, createCurrency, createJobTitle, createTaxRate, createPaymentMethod, createInvoiceStatus, createCountry, setDefaultCountry, createTier, createClientTag, createUnit, createProductCategory, ensureDefaultLocation } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET() {
  try {
    const currentUser = await requireUser()
    
    // Get businesses the user belongs to with counts
    const businesses = db.prepare(`
      SELECT 
        b.*, 
        ub.role as user_role, 
        ub.display_order,
        (SELECT COUNT(*) FROM user_businesses WHERE business_id = b.id) as user_count,
        (SELECT COUNT(*) FROM clients WHERE business_id = b.id) as client_count,
        (SELECT COUNT(*) FROM products WHERE business_id = b.id) as product_count,
        (SELECT COUNT(*) FROM invoices WHERE business_id = b.id) as invoice_count
      FROM businesses b
      JOIN user_businesses ub ON b.id = ub.business_id
      WHERE ub.user_id = ?
      ORDER BY ub.display_order ASC, b.created_at ASC
    `).all(currentUser.id) as any[]

    return NextResponse.json({ businesses })
  } catch (error) {
    console.error("Failed to fetch businesses:", error)
    return NextResponse.json({ error: "Failed to fetch businesses" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const { ipAddress, userAgent } = await getRequestMetadata()

    // Only owners can create businesses
    if (currentUser.role !== "owner") {
      return NextResponse.json({ error: "Only owners can create businesses" }, { status: 403 })
    }

    const body = await request.json()
    const { 
      name, 
      includeDefaultData,
      identification_number,
      bank_account,
      currency_code,
      default_tax_rate_id,
      email,
      phone,
      website,
      address_line,
      city,
      state,
      postal_code,
      country,
    } = body

    if (!name?.trim()) {
      return NextResponse.json({ error: "Business name is required" }, { status: 400 })
    }

    // Check if business name already exists
    const existingBusiness = db
      .prepare("SELECT id FROM businesses WHERE LOWER(name) = LOWER(?)")
      .get(name.trim()) as { id: string } | undefined

    if (existingBusiness) {
      return NextResponse.json({ error: "Business name already exists" }, { status: 409 })
    }

    const businessId = randomUUID()

    // Create the business with all fields
    db.prepare(`
      INSERT INTO businesses (
        id, name, identification_number, bank_account, currency_code, 
        default_tax_rate_id, email, phone, website, address_line, 
        city, state, postal_code, country
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      businessId, 
      name.trim(),
      identification_number || null,
      bank_account || null,
      currency_code || null,
      default_tax_rate_id || null,
      email || null,
      phone || null,
      website || null,
      address_line || null,
      city || null,
      state || null,
      postal_code || null,
      country || null
    )

    // Bootstrap default storage location for the new business
    ensureDefaultLocation(businessId)

    // Add the owner to the business
    db.prepare(`
      INSERT INTO user_businesses (user_id, business_id, role)
      VALUES (?, ?, 'owner')
    `).run(currentUser.id, businessId)

    let createdItems = {
      currencies: 0,
      jobTitles: 0,
      taxRates: 0,
      paymentMethods: 0,
      invoiceStatuses: 0,
      countries: 0,
      tiers: 0,
      clientTags: 0,
      units: 0,
      productCategories: 0,
    }

    // Add default data if requested
    // Each business gets its own set of default data with the businessId
    if (includeDefaultData) {
      // Default currencies for this business
      const defaultCurrencies = [
        { code: "CZK", name: "Czech Koruna", symbol: "Kč", decimalPlaces: 2 },
        { code: "EUR", name: "Euro", symbol: "€", decimalPlaces: 2 },
        { code: "USD", name: "US Dollar", symbol: "$", decimalPlaces: 2 },
        { code: "PLN", name: "Polish Zloty", symbol: "zł", decimalPlaces: 2 },
        { code: "GBP", name: "British Pound", symbol: "£", decimalPlaces: 2 },
      ]
      for (const currency of defaultCurrencies) {
        try {
          createCurrency(currency.code, currency.name, currency.symbol, currency.decimalPlaces, businessId)
          createdItems.currencies++
        } catch {
          // Already exists globally, still count as available
          createdItems.currencies++
        }
      }

      // Default job titles for this business
      const defaultJobTitles = [
        { name: "App Owner", description: "Primary owner and administrator of the application" },
        { name: "Accountant", description: "Handles accounting tasks and invoice processing" },
        { name: "Administrative Assistant", description: "Provides administrative support and office management" },
        { name: "Finance Manager", description: "Manages financial operations and reporting" },
        { name: "Invoice Clerk", description: "Processes and manages invoice documentation" },
      ]
      for (const jobTitle of defaultJobTitles) {
        try {
          createJobTitle(randomUUID(), jobTitle.name, jobTitle.description, businessId)
          createdItems.jobTitles++
        } catch {
          // Already exists, still count as available
          createdItems.jobTitles++
        }
      }

      // Default tax rates for this business
      let defaultTaxRateId: string | null = null
      const defaultTaxRates = [
        { name: "No Tax", rate: 0, country: "", description: "No tax applied" },
        { name: "Standard Rate", rate: 20, country: "", description: "Standard tax rate" },
        { name: "Reduced Rate", rate: 10, country: "", description: "Reduced tax rate" },
        { name: "VAT Standard", rate: 21, country: "", description: "VAT standard rate" },
        { name: "VAT Reduced", rate: 12, country: "", description: "VAT reduced rate" },
        { name: "Sales Tax", rate: 8.5, country: "", description: "Sales tax rate" },
        { name: "Service Tax", rate: 15, country: "", description: "Service tax rate" },
      ]
      for (const taxRate of defaultTaxRates) {
        try {
          const createdTaxRate = createTaxRate(randomUUID(), taxRate.name, taxRate.rate, taxRate.country, taxRate.description, businessId)
          createdItems.taxRates++
          if (!defaultTaxRateId) defaultTaxRateId = createdTaxRate.id
        } catch {
          // Already exists, still count as available
          createdItems.taxRates++
        }
      }
      if (defaultTaxRateId && !default_tax_rate_id) {
        db.prepare("UPDATE businesses SET default_tax_rate_id = ? WHERE id = ?").run(defaultTaxRateId, businessId)
      }

      // Default payment methods for this business
      const defaultPaymentMethods = [
        { name: "Cash", description: "Physical cash payment" },
        { name: "Credit Card", description: "Credit card payment processing" },
        { name: "Debit Card", description: "Debit card payment processing" },
        { name: "Bank Transfer", description: "Direct bank wire transfer" },
        { name: "Apple Pay", description: "Apple Pay mobile payment" },
        { name: "Google Pay", description: "Google Pay mobile payment" },
      ]
      for (const paymentMethod of defaultPaymentMethods) {
        try {
          createPaymentMethod(randomUUID(), paymentMethod.name, paymentMethod.description, businessId)
          createdItems.paymentMethods++
        } catch {
          createdItems.paymentMethods++
        }
      }

      // Default invoice statuses for this business
      const defaultInvoiceStatuses = [
        { name: "Draft", description: "Invoice is being prepared", color: "#6b7280" },
        { name: "Sent", description: "Invoice has been sent to client", color: "#3b82f6" },
        { name: "Viewed", description: "Client has viewed the invoice", color: "#8b5cf6" },
        { name: "Partial", description: "Partial payment received", color: "#f59e0b" },
        { name: "Paid", description: "Invoice fully paid", color: "#10b981" },
        { name: "Cancelled", description: "Invoice was cancelled", color: "#6b7280" },
        { name: "Refunded", description: "Invoice was refunded", color: "#06b6d4" },
      ]
      for (const invoiceStatus of defaultInvoiceStatuses) {
        try {
          createInvoiceStatus(randomUUID(), invoiceStatus.name, invoiceStatus.description, invoiceStatus.color, businessId)
          createdItems.invoiceStatuses++
        } catch {
          createdItems.invoiceStatuses++
        }
      }

      // Default countries for this business
      const defaultCountries = [
        { code: "CZ", name: "Czech Republic" },
        { code: "SK", name: "Slovakia" },
        { code: "PL", name: "Poland" },
        { code: "DE", name: "Germany" },
        { code: "AT", name: "Austria" },
        { code: "HU", name: "Hungary" },
      ]
      for (const countryData of defaultCountries) {
        try {
          createCountry(countryData.code, countryData.name, businessId)
          createdItems.countries++
        } catch {
          // Already exists, count as available
          createdItems.countries++
        }
      }
      try {
        setDefaultCountry("CZ", businessId)
      } catch {
        // Already set or doesn't exist, ignore
      }

      // Default pricing tiers for this business
      const defaultTiers = [
        { name: "Standard", discount_percentage: null, description: "Standard pricing with no discounts", sort_order: 1, is_default: true },
        { name: "Silver", discount_percentage: -5, description: "Silver tier with 5% discount", sort_order: 2, is_default: false },
        { name: "Gold", discount_percentage: -10, description: "Gold tier with 10% discount", sort_order: 3, is_default: false },
        { name: "Wholesale", discount_percentage: -15, description: "Wholesale tier with 15% discount", sort_order: 4, is_default: false },
        { name: "Custom", discount_percentage: null, description: "Custom price list", sort_order: 5, is_default: false },
      ]
      for (const tier of defaultTiers) {
        try {
          createTier({
            name: tier.name,
            discount_percentage: tier.discount_percentage,
            description: tier.description,
            is_default: tier.is_default,
            sort_order: tier.sort_order,
            business_id: businessId,
          })
          createdItems.tiers++
        } catch (error) {
          console.error(`Failed to create tier ${tier.name}:`, error)
        }
      }

      const defaultClientTags = [
        {
          name: "Pays on time",
          description: "Client consistently pays within agreed terms.",
          color: "#16A34A",
        },
        {
          name: "Late payer",
          description: "Payments frequently arrive after the due date.",
          color: "#DC2626",
        },
        {
          name: "Needs reminders",
          description: "Usually pays only after follow-ups or reminders.",
          color: "#F59E0B",
        },
        {
          name: "Local",
          description: "Client is based in your primary operating country/region.",
          color: "#2563EB",
        },
        {
          name: "International",
          description: "Client is outside your primary country; may involve currency/VAT differences.",
          color: "#7C3AED",
        },
        {
          name: "Tax exempt",
          description: "Client qualifies for tax exemption or special tax handling.",
          color: "#64748B",
        },
        {
          name: "Monthly billing",
          description: "Invoices are issued on a monthly recurring schedule.",
          color: "#0D9488",
        },
      ]

      for (const tag of defaultClientTags) {
        try {
          createClientTag(randomUUID(), tag.name, tag.description, tag.color, businessId)
          createdItems.clientTags++
        } catch (error) {
          console.error(`Failed to create client tag ${tag.name}:`, error)
        }
      }

      // Default units for this business
      const defaultUnits = [
        { name: "Day", abbreviation: "day" },
        { name: "Hour", abbreviation: "hr" },
        { name: "Kilogram", abbreviation: "kg" },
        { name: "Liter", abbreviation: "L" },
        { name: "Meter", abbreviation: "m" },
        { name: "Package", abbreviation: "pkg" },
        { name: "Pieces", abbreviation: "pcs" },
        { name: "Service", abbreviation: "svc" },
      ]
      for (const unit of defaultUnits) {
        try {
          createUnit({ name: unit.name, abbreviation: unit.abbreviation, business_id: businessId })
          createdItems.units++
        } catch (error) {
          console.error(`Failed to create unit ${unit.name}:`, error)
        }
      }

      // Default product categories for this business
      const defaultCategories = [
        { name: "Services", description: "Labor and service items", sort_order: 1 },
        { name: "Products", description: "Physical goods and parts", sort_order: 2 },
        { name: "Digital", description: "Digital products and downloads", sort_order: 3 },
        { name: "Fees", description: "Shipping, handling, and other fees", sort_order: 4 },
      ]
      for (const category of defaultCategories) {
        try {
          createProductCategory({ name: category.name, description: category.description, sort_order: category.sort_order, business_id: businessId })
          createdItems.productCategories++
        } catch (error) {
          console.error(`Failed to create category ${category.name}:`, error)
        }
      }
    }

    // Log audit event
    const details = includeDefaultData 
      ? `Created business: ${name.trim()} with default data (${createdItems.currencies} currencies, ${createdItems.taxRates} tax rates, ${createdItems.paymentMethods} payment methods, ${createdItems.invoiceStatuses} invoice statuses, ${createdItems.jobTitles} job titles, ${createdItems.countries} countries, ${createdItems.tiers} pricing tiers, ${createdItems.clientTags} client tags, ${createdItems.units} units, ${createdItems.productCategories} product categories)`
      : `Created business: ${name.trim()}`
    
    logAuditEvent({
      userId: currentUser.id,
      action: "business_created",
      details,
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      success: true, 
      id: businessId,
      business: { id: businessId, name: name.trim() },
      createdItems: includeDefaultData ? createdItems : undefined,
    })
  } catch (error) {
    console.error("Failed to create business:", error)
    return NextResponse.json({ error: "Failed to create business" }, { status: 500 })
  }
}
