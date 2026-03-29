"use server"

import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getCurrentUser, createWorkspaceUser, getActiveBusinessId, getWorkspaceUsers } from "@/lib/auth"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"

export async function GET() {
  try {
    const [currentUser, activeBusinessId] = await Promise.all([
      getCurrentUser(),
      getActiveBusinessId(),
    ])

    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const businessId = activeBusinessId || (currentUser.businesses.length > 0 ? currentUser.businesses[0].id : null)

    if (!businessId) {
      return NextResponse.json({ users: [] })
    }

    const users = getWorkspaceUsers({
      businessId,
      includeSuspended: true,
    }).map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      suspended_at: u.suspended_at,
    }))

    return NextResponse.json({ users })
  } catch (error) {
    console.error("Error fetching users:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const [currentUser, activeBusinessId, requestMeta] = await Promise.all([
      getCurrentUser(),
      getActiveBusinessId(),
      getRequestMetadata(),
    ])
    const { ipAddress, userAgent } = requestMeta
    
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Only owners and admins can create users
    if (currentUser.role !== "owner" && currentUser.role !== "admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { name, email, phone, job_title_id, role, address_line, city, state, postal_code, country } = body

    // Validate required fields
    if (!name?.trim() || !email?.trim()) {
      return NextResponse.json({ error: "Name and email are required" }, { status: 400 })
    }

    // Validate role - admins cannot create owners or other admins
    if (currentUser.role === "admin" && (role === "owner" || role === "admin")) {
      return NextResponse.json({ error: "Admins can only create employees" }, { status: 403 })
    }

    // Get the business ID - use active business or fall back to user's first business
    const businessId = activeBusinessId || (currentUser.businesses.length > 0 ? currentUser.businesses[0].id : null)

    if (!businessId) {
      return NextResponse.json({ error: "No business selected" }, { status: 400 })
    }

    // Check if user already exists globally
    const existingUser = db
      .prepare("SELECT id, name, email FROM users WHERE LOWER(email) = LOWER(?)")
      .get(email.trim()) as { id: string; name: string; email: string } | undefined
    
    if (existingUser) {
      // User exists - check if they're already in this business
      const userInBusiness = db
        .prepare("SELECT user_id FROM user_businesses WHERE user_id = ? AND business_id = ?")
        .get(existingUser.id, businessId) as { user_id: string } | undefined
      
      if (userInBusiness) {
        return NextResponse.json({ error: "User is already a member of this business" }, { status: 409 })
      }

      // Add existing user to this business
      db.prepare(`
        INSERT INTO user_businesses (user_id, business_id, role)
        VALUES (?, ?, ?)
      `).run(existingUser.id, businessId, role || "employee")

      // Log audit event
      logAuditEvent({
        userId: currentUser.id,
        action: "user_added_to_business",
        details: `Added existing user ${existingUser.name} (${existingUser.email}) to business with role: ${role || "employee"}`,
        businessId,
        ipAddress,
        userAgent,
      })

      return NextResponse.json({ 
        id: existingUser.id, 
        name: existingUser.name, 
        email: existingUser.email,
        addedToBusiness: true 
      }, { status: 201 })
    }

    // Check if phone already exists (if provided) - only for new users
    if (phone?.trim()) {
      const existingPhone = db
        .prepare("SELECT id FROM users WHERE phone = ?")
        .get(phone.trim()) as { id: string } | undefined
      
      if (existingPhone) {
        return NextResponse.json({ error: "Phone number already exists" }, { status: 409 })
      }
    }

    // Check if name already exists - only for new users
    const existingName = db
      .prepare("SELECT id FROM users WHERE LOWER(name) = LOWER(?)")
      .get(name.trim()) as { id: string } | undefined
    
    if (existingName) {
      return NextResponse.json({ error: "Name already exists" }, { status: 409 })
    }

    // Create the user with default password "User1234"
    const newUser = createWorkspaceUser({
      name: name.trim(),
      email: email.trim(),
      password: "User1234",
      role: role || "employee",
      phone: phone?.trim() || null,
      jobTitleId: job_title_id || null,
      addressLine: address_line?.trim() || null,
      city: city?.trim() || null,
      state: state?.trim() || null,
      postalCode: postal_code?.trim() || null,
      country: country?.trim() || null,
      businessId,
      actor: {
        id: currentUser.id,
        name: currentUser.name,
        email: currentUser.email,
      },
      ipAddress,
      userAgent,
    })

    return NextResponse.json(newUser, { status: 201 })
  } catch (error) {
    console.error("Failed to create user:", error)
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 })
  }
}
