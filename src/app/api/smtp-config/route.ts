import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { getSmtpConfig, upsertSmtpConfig } from "@/lib/db"

export async function GET() {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const config = getSmtpConfig(businessId)
    // Mask password in response
    return NextResponse.json({
      ...config,
      password: config.password ? "••••••••" : "",
    })
  } catch (error) {
    console.error("Failed to fetch SMTP config:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireUser()
    const businessId = await getActiveBusinessId()
    if (!businessId) {
      return NextResponse.json({ error: "No active business" }, { status: 400 })
    }

    const body = await request.json()

    // If password is the masked placeholder, don't update it
    if (body.password === "••••••••") {
      delete body.password
    }

    // Basic validation
    if (body.host !== undefined && typeof body.host !== "string") {
      return NextResponse.json({ error: "Invalid host" }, { status: 400 })
    }
    if (body.port !== undefined && typeof body.port !== "string") {
      return NextResponse.json({ error: "Invalid port" }, { status: 400 })
    }
    if (body.encryption !== undefined && !["none", "tls", "ssl"].includes(body.encryption)) {
      return NextResponse.json({ error: "Invalid encryption" }, { status: 400 })
    }

    const config = upsertSmtpConfig(businessId, body)
    return NextResponse.json({
      ...config,
      password: config.password ? "••••••••" : "",
    })
  } catch (error) {
    console.error("Failed to update SMTP config:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
