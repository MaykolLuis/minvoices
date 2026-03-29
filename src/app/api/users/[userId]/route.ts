import { NextRequest, NextResponse } from "next/server"
import { requireUser, getActiveBusinessId, type RoleValue } from "@/lib/auth"
import { db } from "@/lib/db"
import { logAuditEvent, getRequestMetadata } from "@/lib/audit"
import { unlink } from "fs/promises"
import { existsSync } from "fs"
import path from "path"

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const currentUser = await requireUser()
    const businessId = await getActiveBusinessId()
    const { userId } = await params

    if (!userId) return NextResponse.json({ error: "User ID is required" }, { status: 400 })

    const user = db.prepare(`
      SELECT u.id, u.name, u.email, u.phone, u.profile_image, u.thumbnail_path,
             u.address_line, u.city, u.state, u.postal_code, u.country,
             u.identification_number, u.bank_account, u.created_at, u.suspended_at,
             ub.role,
             jt.name as job_title_name,
             b.name as business_name
      FROM users u
      LEFT JOIN user_businesses ub ON ub.user_id = u.id AND ub.business_id = ?
      LEFT JOIN job_titles jt ON jt.id = u.job_title_id
      LEFT JOIN businesses b ON b.id = ?
      WHERE u.id = ?
    `).get(businessId, businessId, userId) as any

    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })

    return NextResponse.json({ user })
  } catch (error: any) {
    if (error.message?.includes("NEXT_REDIRECT")) throw error
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const [currentUser, activeBusinessId, requestMeta] = await Promise.all([
      requireUser(),
      getActiveBusinessId(),
      getRequestMetadata(),
    ])
    const { ipAddress, userAgent } = requestMeta
    const resolvedParams = await params
    const userId = resolvedParams.userId
    const businessId = activeBusinessId || (currentUser.businesses.length > 0 ? currentUser.businesses[0].id : null)

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    // Check permissions - owner can edit all, admin can edit employees only
    const targetUser = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as any
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const canEdit = 
      currentUser.role === "owner" || 
      (currentUser.role === "admin" && targetUser.role === "employee")

    if (!canEdit) {
      return NextResponse.json({ error: "You don't have permission to edit this user" }, { status: 403 })
    }

    const body = await request.json()
    const { name, email, phone, job_title_id, address_line, city, state, postal_code, country, identification_number, bank_account } = body

    // Check if this is a partial update (only job title)
    const isPartialUpdate = Object.keys(body).length === 1 && 'job_title_id' in body

    if (!isPartialUpdate) {
      // Full update validation
      if (!name?.trim() || !email?.trim()) {
        return NextResponse.json({ error: "Name and email are required" }, { status: 400 })
      }

      // Check if email is already taken by another user
      const existingEmail = db.prepare("SELECT id FROM users WHERE email = ? AND id != ?").get(email.trim().toLowerCase(), userId) as any
      if (existingEmail) {
        return NextResponse.json({ error: "Email already registered by another user" }, { status: 409 })
      }
    }

    // Update user
    if (isPartialUpdate) {
      // Only update job title
      db.prepare("UPDATE users SET job_title_id = ? WHERE id = ?").run(
        job_title_id || null,
        userId
      )
    } else {
      // Full update
      db.prepare(`
        UPDATE users
        SET name = ?, email = ?, phone = ?, job_title_id = ?, address_line = ?, city = ?, state = ?, postal_code = ?, country = ?, identification_number = ?, bank_account = ?
        WHERE id = ?
      `).run(
        name.trim(),
        email.trim().toLowerCase(),
        phone?.trim() || null,
        job_title_id || null,
        address_line?.trim() || null,
        city?.trim() || null,
        state?.trim() || null,
        postal_code?.trim() || null,
        country?.trim() || null,
        identification_number?.trim() || null,
        bank_account?.trim() || null,
        userId
      )
    }

    // Log audit event
    const changedFields = []
    if (!isPartialUpdate) {
      if (targetUser.name !== name.trim()) changedFields.push("name")
      if (targetUser.email !== email.trim().toLowerCase()) changedFields.push("email")
      if (targetUser.phone !== (phone?.trim() || null)) changedFields.push("phone")
    }
    
    // Handle profession change logging
    let professionLogMessage = null
    let oldProfession = null
    let newProfession = null
    
    if (targetUser.job_title_id !== (job_title_id || null)) {
      changedFields.push("job title")
      
      // Get profession names for detailed logging
      oldProfession = targetUser.job_title_id ? 
        db.prepare("SELECT name FROM job_titles WHERE id = ?").get(targetUser.job_title_id) as { name: string } | undefined :
        null
      newProfession = job_title_id ? 
        db.prepare("SELECT name FROM job_titles WHERE id = ?").get(job_title_id) as { name: string } | undefined :
        null
      
      // Create detailed profession change message
      if (!targetUser.job_title_id && job_title_id) {
        // User had no profession, now assigned one
        professionLogMessage = `${targetUser.name} was assigned the profession "${newProfession?.name}" by ${currentUser.name}`
      } else if (targetUser.job_title_id && !job_title_id) {
        // User had profession, now removed
        professionLogMessage = `${targetUser.name}'s profession "${oldProfession?.name}" was removed by ${currentUser.name}`
      } else if (targetUser.job_title_id && job_title_id) {
        // User had profession, now changed to another
        if (oldProfession?.name === newProfession?.name) {
          professionLogMessage = `${targetUser.name}'s profession was updated by ${currentUser.name}`
        } else {
          professionLogMessage = `${targetUser.name} was promoted from "${oldProfession?.name}" to "${newProfession?.name}" by ${currentUser.name}`
        }
      }
    }

    if (changedFields.length > 0) {
      if (professionLogMessage && isPartialUpdate) {
        // Log profession change for the admin who made the change
        logAuditEvent({
          userId: currentUser.id,
          action: "profession_changed",
          details: professionLogMessage,
          businessId,
          ipAddress,
          userAgent,
        })
        
        // Log profession change notification for the user whose profession was changed
        let userNotificationMessage = null
        if (!targetUser.job_title_id && job_title_id) {
          // User was assigned a profession
          userNotificationMessage = `Your profession is now "${newProfession?.name}" (updated by ${currentUser.email}).`
        } else if (targetUser.job_title_id && !job_title_id) {
          // User's profession was removed
          userNotificationMessage = `Your profession "${oldProfession?.name}" was removed (updated by ${currentUser.email}).`
        } else if (targetUser.job_title_id && job_title_id) {
          // User's profession was changed
          if (oldProfession?.name === newProfession?.name) {
            userNotificationMessage = `Your profession was updated (updated by ${currentUser.email}).`
          } else {
            userNotificationMessage = `Your profession was changed from "${oldProfession?.name}" to "${newProfession?.name}" (updated by ${currentUser.email}).`
          }
        }
        
        if (userNotificationMessage) {
          logAuditEvent({
            userId: targetUser.id,
            action: "profession_changed",
            details: userNotificationMessage,
            businessId,
            ipAddress,
            userAgent,
          })
        }
      } else {
        // Log general user update
        logAuditEvent({
          userId: currentUser.id,
          action: "user_updated",
          details: `Updated ${targetUser.name}: ${changedFields.join(", ")}`,
          businessId,
          ipAddress,
          userAgent,
        })
      }
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to update user:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const [currentUser, activeBusinessId, requestMeta] = await Promise.all([
      requireUser(),
      getActiveBusinessId(),
      getRequestMetadata(),
    ])
    const { ipAddress, userAgent } = requestMeta
    const resolvedParams = await params
    const userId = resolvedParams.userId
    const businessId = activeBusinessId || (currentUser.businesses.length > 0 ? currentUser.businesses[0].id : null)

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    // Check permissions - only owner can delete users
    if (currentUser.role !== "owner") {
      return NextResponse.json({ error: "Only owners can delete users" }, { status: 403 })
    }

    const targetUser = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as any
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    // Cannot delete owner
    if (targetUser.role === "owner") {
      return NextResponse.json({ error: "Cannot delete workspace owner" }, { status: 400 })
    }

    // Cannot delete yourself
    if (targetUser.id === currentUser.id) {
      return NextResponse.json({ error: "Cannot delete yourself" }, { status: 400 })
    }

    // Delete avatar files if they exist
    if (targetUser.profile_image) {
      const imgPath = path.join(process.cwd(), "public", targetUser.profile_image)
      if (existsSync(imgPath)) await unlink(imgPath)
    }
    if (targetUser.thumbnail_path) {
      const thumbPath = path.join(process.cwd(), "public", targetUser.thumbnail_path)
      if (existsSync(thumbPath)) await unlink(thumbPath)
    }

    // Delete user sessions first
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId)
    
    // Delete user business associations
    db.prepare("DELETE FROM user_businesses WHERE user_id = ?").run(userId)
    
    // Delete user
    db.prepare("DELETE FROM users WHERE id = ?").run(userId)

    // Log audit event
    logAuditEvent({
      userId: currentUser.id,
      action: "user_deleted",
      details: `Deleted user ${targetUser.name} (${targetUser.email})`,
      businessId,
      ipAddress,
      userAgent,
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to delete user:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
