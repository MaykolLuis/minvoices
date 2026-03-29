import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getCurrencies, createCurrency } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

const defaultCurrencies = [
  { code: "CZK", name: "Czech Koruna", symbol: "Kč", decimalPlaces: 2 },
  { code: "EUR", name: "Euro", symbol: "€", decimalPlaces: 2 },
  { code: "USD", name: "US Dollar", symbol: "$", decimalPlaces: 2 },
  { code: "PLN", name: "Polish Zloty", symbol: "zł", decimalPlaces: 2 },
  { code: "GBP", name: "British Pound", symbol: "£", decimalPlaces: 2 },
]

export async function POST(request: NextRequest) {
  try {
    const currentUser = await requireUser()
    const activeBusinessId = await getActiveBusinessId()
    const { ipAddress, userAgent } = await getRequestMetadata()
    
    if (!activeBusinessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    // Only owners and admins can seed currencies
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if currencies already exist
    const existingCurrencies = getCurrencies(false, activeBusinessId)
    if (existingCurrencies.length > 0) {
      return NextResponse.json({ 
        message: "Currencies already exist for this business",
        currencies: existingCurrencies 
      })
    }

    // Create default currencies
    const createdCurrencies = []
    for (const currency of defaultCurrencies) {
      try {
        const created = createCurrency(
          currency.code,
          currency.name,
          currency.symbol,
          currency.decimalPlaces,
          activeBusinessId
        )
        createdCurrencies.push(created)
      } catch (error) {
        console.error(`Failed to create currency ${currency.code}:`, error)
      }
    }

    logAuditEvent({
      userId: currentUser.id,
      action: "currencies_seeded",
      details: `Seeded ${createdCurrencies.length} default currencies`,
      businessId: activeBusinessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ 
      message: `Created ${createdCurrencies.length} default currencies`,
      currencies: createdCurrencies 
    }, { status: 201 })
  } catch (error: any) {
    console.error("Failed to seed currencies:", error)
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 })
  }
}
