import { NextRequest, NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { db, createBusiness, createCurrency, createJobTitle, createTaxRate, createPaymentMethod, createInvoiceStatus, createCountry, setDefaultCountry, createTier, createClientTag, createUnit, createProductCategory } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { randomUUID } from "node:crypto"
import { cookies } from "next/headers"

const ACTIVE_BUSINESS_COOKIE_NAME = "minv_active_business"

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    
    const { ipAddress, userAgent } = await getRequestMetadata()

    const body = await request.json()
    const { 
      userId, 
      businessName,
      email,
      phone,
      website,
      address,
      city,
      state,
      postalCode,
      country,
      identificationNumber,
      bankAccount,
      includeCurrencies, 
      includeJobTitles, 
      includeTaxRates, 
      includePaymentMethods, 
      includeInvoiceStatuses,
      includeCountries,
      includeTiers,
      includeClientTags,
      includeUnits,
      includeProductCategories
    } = body

    console.log("Setup request body:", {
      includeCurrencies,
      includeJobTitles,
      includeTaxRates,
      includePaymentMethods,
      includeInvoiceStatuses,
      includeCountries,
      includeTiers,
      includeClientTags,
      includeUnits,
      includeProductCategories
    })

    if (!businessName?.trim()) {
      return NextResponse.json({ error: "Business name is required" }, { status: 400 })
    }

    // Clean up any default "Minvoice HQ" business for this user
    const defaultBusiness = db.prepare(`
      SELECT b.id 
      FROM businesses b
      JOIN user_businesses ub ON b.id = ub.business_id
      WHERE ub.user_id = ? AND b.name = 'Minvoice HQ'
    `).get(userId) as { id: string } | undefined

    if (defaultBusiness) {
      // Remove the default business assignment
      db.prepare("DELETE FROM user_businesses WHERE user_id = ? AND business_id = ?").run(userId, defaultBusiness.id)
      // Optionally delete the default business if no other users are assigned
      const otherUsers = db.prepare("SELECT COUNT(*) as count FROM user_businesses WHERE business_id = ?").get(defaultBusiness.id) as { count: number }
      if (otherUsers.count === 0) {
        db.prepare("DELETE FROM businesses WHERE id = ?").run(defaultBusiness.id)
      }
    }

    // Create the business
    const business = createBusiness({
      name: businessName.trim(),
      description: "Primary business workspace",
      address: address?.trim() || "",
      city: city?.trim() || "",
      state: state?.trim() || "",
      postalCode: postalCode?.trim() || "",
      country: country?.trim() || "",
      phone: phone?.trim() || "",
      email: email?.trim() || "",
      website: website?.trim() || "",
      identificationNumber: identificationNumber?.trim() || "",
      bankAccount: bankAccount?.trim() || "",
      taxId: "",
      registrationNumber: "",
      createdBy: userId,
    })

    if (!business) {
      return NextResponse.json({ error: "Failed to create business" }, { status: 500 })
    }

    // Assign user to business as owner
    db.prepare("INSERT INTO user_businesses (user_id, business_id, role) VALUES (?, ?, ?)").run(
      userId, 
      business.id, 
      "owner"
    )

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

    // Add default client tags if requested
    if (includeClientTags) {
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
          createClientTag(randomUUID(), tag.name, tag.description, tag.color, business.id)
          createdItems.clientTags++
        } catch (error) {
          console.error(`Failed to create client tag ${tag.name}:`, error)
        }
      }
    }

    // Add default currencies if requested
    if (includeCurrencies) {
      const defaultCurrencies = [
        { code: "CZK", name: "Czech Koruna", symbol: "Kč", decimalPlaces: 2, isDefault: false },
        { code: "EUR", name: "Euro", symbol: "€", decimalPlaces: 2, isDefault: false },
        { code: "USD", name: "US Dollar", symbol: "$", decimalPlaces: 2, isDefault: false },
        { code: "PLN", name: "Polish Zloty", symbol: "zł", decimalPlaces: 2, isDefault: false },
        { code: "GBP", name: "British Pound", symbol: "£", decimalPlaces: 2, isDefault: false },
      ]

      for (const currency of defaultCurrencies) {
        try {
          createCurrency(
            currency.code,
            currency.name,
            currency.symbol,
            currency.decimalPlaces,
            business.id
          )
          createdItems.currencies++
        } catch (error) {
          console.error(`Failed to create currency ${currency.code}:`, error)
        }
      }
    }

    // Add default job titles if requested
    if (includeJobTitles) {
      const defaultJobTitles = [
        { name: "App Owner", description: "Primary owner and administrator of the application" },
        { name: "Accountant", description: "Handles accounting tasks and invoice processing" },
        { name: "Administrative Assistant", description: "Provides administrative support and office management" },
        { name: "Finance Manager", description: "Manages financial operations and reporting" },
        { name: "Invoice Clerk", description: "Processes and manages invoice documentation" },
      ]

      for (const jobTitle of defaultJobTitles) {
        try {
          createJobTitle(
            randomUUID(),
            jobTitle.name,
            jobTitle.description,
            business.id
          )
          createdItems.jobTitles++
        } catch (error) {
          console.error(`Failed to create job title ${jobTitle.name}:`, error)
        }
      }
    }

    // Add default tax rates if requested
    let defaultTaxRateId: string | null = null
    if (includeTaxRates) {
      const defaultTaxRates = [
        { name: "No Tax", rate: 0, country: "", description: "No tax applied", isDefault: false },
        { name: "Standard Rate", rate: 20, country: "", description: "Standard tax rate", isDefault: false },
        { name: "Reduced Rate", rate: 10, country: "", description: "Reduced tax rate", isDefault: false },
        { name: "VAT Standard", rate: 21, country: "", description: "VAT standard rate", isDefault: false },
        { name: "VAT Reduced", rate: 12, country: "", description: "VAT reduced rate", isDefault: false },
        { name: "Sales Tax", rate: 8.5, country: "", description: "Sales tax rate", isDefault: false },
        { name: "Service Tax", rate: 15, country: "", description: "Service tax rate", isDefault: false },
      ]

      for (const taxRate of defaultTaxRates) {
        try {
          const createdTaxRate = createTaxRate(
            randomUUID(),
            taxRate.name,
            taxRate.rate,
            taxRate.country,
            taxRate.description,
            business.id
          )
          createdItems.taxRates++
          
          // Store the ID of the first tax rate to use as default
          if (!defaultTaxRateId) {
            defaultTaxRateId = createdTaxRate.id
          }
        } catch (error) {
          console.error(`Failed to create tax rate ${taxRate.name}:`, error)
        }
      }
      
      // Update business with default tax rate
      if (defaultTaxRateId) {
        db.prepare("UPDATE businesses SET default_tax_rate_id = ? WHERE id = ?").run(defaultTaxRateId, business.id)
      }
    }

    // Add default payment methods if requested
    if (includePaymentMethods) {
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
          createPaymentMethod(
            randomUUID(),
            paymentMethod.name,
            paymentMethod.description,
            business.id
          )
          createdItems.paymentMethods++
        } catch (error) {
          console.error(`Failed to create payment method ${paymentMethod.name}:`, error)
        }
      }
    }

    // Add default invoice statuses if requested
    if (includeInvoiceStatuses) {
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
          createInvoiceStatus(
            randomUUID(),
            invoiceStatus.name,
            invoiceStatus.description,
            invoiceStatus.color,
            business.id
          )
          createdItems.invoiceStatuses++
        } catch (error) {
          console.error(`Failed to create invoice status ${invoiceStatus.name}:`, error)
        }
      }
    }

    // Add default countries if requested
    if (includeCountries) {
      const defaultCountries = [
        { code: "CZ", name: "Czech Republic" },
        { code: "SK", name: "Slovakia" },
        { code: "PL", name: "Poland" },
        { code: "DE", name: "Germany" },
        { code: "AT", name: "Austria" },
        { code: "HU", name: "Hungary" },
      ]

      for (const country of defaultCountries) {
        try {
          createCountry(
            country.code,
            country.name,
            business.id
          )
          createdItems.countries++
        } catch (error) {
          console.error(`Failed to create country ${country.name}:`, error)
        }
      }

      // Set CZ as the default country
      try {
        setDefaultCountry("CZ", business.id)
      } catch (error) {
        console.error("Failed to set CZ as default country:", error)
      }
    }

    // Add default pricing tiers if requested
    if (includeTiers) {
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
            business_id: business.id,
          })
          createdItems.tiers++
        } catch (error) {
          console.error(`Failed to create tier ${tier.name}:`, error)
        }
      }
    }

    // Add default units if requested
    if (includeUnits) {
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
          createUnit({
            name: unit.name,
            abbreviation: unit.abbreviation,
            business_id: business.id,
          })
          createdItems.units++
        } catch (error) {
          console.error(`Failed to create unit ${unit.name}:`, error)
        }
      }
    }

    // Add default product categories if requested
    if (includeProductCategories) {
      const defaultCategories = [
        { name: "Services", description: "Labor and service items", sort_order: 1 },
        { name: "Products", description: "Physical goods and parts", sort_order: 2 },
        { name: "Digital", description: "Digital products and downloads", sort_order: 3 },
        { name: "Fees", description: "Shipping, handling, and other fees", sort_order: 4 },
      ]

      for (const category of defaultCategories) {
        try {
          createProductCategory({
            name: category.name,
            description: category.description,
            sort_order: category.sort_order,
            business_id: business.id,
          })
          createdItems.productCategories++
        } catch (error) {
          console.error(`Failed to create category ${category.name}:`, error)
        }
      }
    }

    // Log the setup completion
    const setupSummary = [
      `Business "${business.name}" was created successfully`,
      `Initial data setup completed:`,
      `  • ${createdItems.currencies} currencies`,
      `  • ${createdItems.jobTitles} job titles`,
      `  • ${createdItems.taxRates} tax rates`,
      `  • ${createdItems.paymentMethods} payment methods`,
      `  • ${createdItems.invoiceStatuses} invoice statuses`,
      `  • ${createdItems.countries} countries`,
      `  • ${createdItems.tiers} pricing tiers`,
      `  • ${createdItems.clientTags} client tags`,
      `  • ${createdItems.units} units`,
      `  • ${createdItems.productCategories} product categories`
    ].join('\n')
    
    await logAuditEvent({
      userId: user.id,
      action: "business_setup_completed",
      details: setupSummary,
      businessId: business.id,
      ipAddress,
      userAgent,
    })

    // Set the active business cookie
    const cookieStore = await cookies()
    cookieStore.set(ACTIVE_BUSINESS_COOKIE_NAME, business.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 30, // 30 days
    })

    return NextResponse.json({
      success: true,
      business,
      createdItems,
    })

  } catch (error) {
    console.error("Setup error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
