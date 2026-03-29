import "server-only"

import { compareSync, hashSync } from "bcryptjs"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { randomUUID } from "node:crypto"

import { logAuditEvent } from "@/lib/audit"
import { db, type UserRecord } from "@/lib/db"

const SESSION_COOKIE_NAME = "minv_session"
const ACTIVE_BUSINESS_COOKIE_NAME = "minv_active_business"
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30 // 30 days
const SALT_ROUNDS = 10

type SessionRecord = {
  id: string
  user_id: string
  session_token: string
  expires_at: string
}

export function getRoles(): RoleOption[] {
  return db
    .prepare(
      "SELECT value, label, description FROM roles ORDER BY CASE value WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END",
    )
    .all() as RoleOption[]
}

export function findUserByEmail(email: string): UserRecord | undefined {
  return db
    .prepare("SELECT * FROM users WHERE email = ?")
    .get(email.trim().toLowerCase()) as UserRecord | undefined
}

export function hasAnyUsers(): boolean {
  const result = db.prepare("SELECT COUNT(*) as count FROM users").get() as { count: number }
  return result.count > 0
}

export function otherOwnerExists(userId: string): boolean {
  const row = db
    .prepare("SELECT COUNT(*) as count FROM users WHERE role = 'owner' AND id != ?")
    .get(userId) as { count: number }
  return row.count > 0
}

type WorkspaceUserListItem = UserRecord & {
  suspended_by_name: string | null
  suspended_by_email: string | null
  job_title_name: string | null
}

export function transferOwnership({
  currentOwnerId,
  currentOwnerEmail,
  targetEmail,
  identificationNumber,
  bankAccount,
  ipAddress,
  userAgent,
}: {
  currentOwnerId: string
  currentOwnerEmail: string
  targetEmail: string
  identificationNumber: string
  bankAccount: string
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const trimmedEmail = targetEmail.trim().toLowerCase()
  if (!trimmedEmail) {
    throw new Error("Provide the email of the new owner.")
  }

  const target = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(trimmedEmail) as { id: string } | undefined

  if (!target) {
    throw new Error("No user was found with that email.")
  }

  if (target.id === currentOwnerId) {
    throw new Error("Enter a teammate's email, not your own.")
  }

  if (!identificationNumber.trim() || !bankAccount.trim()) {
    throw new Error("Owners need both identification and bank details.")
  }

  // Get the business ID for the current owner
  const business = db.prepare(`
    SELECT business_id FROM user_businesses 
    WHERE user_id = ? AND role = 'owner'
    LIMIT 1
  `).get(currentOwnerId) as { business_id: string } | undefined

  if (!business) {
    throw new Error("No business found for current owner.")
  }

  const tx = db.transaction(() => {
    db.prepare(
      `
      UPDATE users
      SET role = 'owner', identification_number = ?, bank_account = ?
      WHERE id = ?
    `,
    ).run(identificationNumber.trim(), bankAccount.trim(), target.id)

    db.prepare(
      `
      UPDATE users
      SET identification_number = NULL, bank_account = NULL, role = 'admin'
      WHERE id = ?
    `,
    ).run(currentOwnerId)

    db.prepare(
      `
      UPDATE user_businesses
      SET role = 'owner'
      WHERE user_id = ?
    `,
    ).run(target.id)

    db.prepare(
      `
      UPDATE user_businesses
      SET role = 'admin'
      WHERE user_id = ?
    `,
    ).run(currentOwnerId)
  })
  tx()

  logAuditEvent({
    userId: currentOwnerId,
    action: "ownership_transferred",
    details: `Granted ownership to ${trimmedEmail}`,
    businessId: business.business_id,
    ipAddress,
    userAgent,
  })
  logAuditEvent({
    userId: target.id,
    action: "ownership_received",
    details: `Promoted to owner by ${currentOwnerEmail}`,
    businessId: business.business_id,
    ipAddress,
    userAgent,
  })
}

export function changeUserPassword({
  userId,
  currentPassword,
  newPassword,
  ipAddress,
  userAgent,
}: {
  userId: string
  currentPassword: string
  newPassword: string
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const row = db
    .prepare("SELECT password_hash FROM users WHERE id = ?")
    .get(userId) as { password_hash: string } | undefined

  if (!row?.password_hash) {
    throw new Error("User account could not be found.")
  }

  const passwordsMatch = compareSync(currentPassword, row.password_hash)
  if (!passwordsMatch) {
    throw new Error("Current password is incorrect.")
  }

  if (compareSync(newPassword, row.password_hash)) {
    throw new Error("Choose a different password than your current one.")
  }

  const newHash = hashSync(newPassword, SALT_ROUNDS)
  db.prepare(
    "UPDATE users SET password_hash = ?, password_changed_at = datetime('now') WHERE id = ?",
  ).run(newHash, userId)

  // Get business ID for audit log
  const business = db.prepare(`
    SELECT business_id FROM user_businesses 
    WHERE user_id = ? 
    ORDER BY rowid ASC 
    LIMIT 1
  `).get(userId) as { business_id: string } | undefined

  logAuditEvent({
    userId,
    action: "password_changed",
    businessId: business?.business_id,
    ipAddress,
    userAgent,
  })
}

export function resetUserPassword({
  actorId,
  actorEmail,
  actorRole,
  targetUserId,
  newPassword,
  ipAddress,
  userAgent,
}: {
  actorId: string
  actorEmail: string
  actorRole: RoleValue
  targetUserId: string
  newPassword: string
  ipAddress?: string | null
  userAgent?: string | null
}) {
  // Only owners and admins can reset passwords
  if (actorRole !== "owner" && actorRole !== "admin") {
    throw new Error("You don't have permission to reset passwords.")
  }

  const target = findUserById(targetUserId)
  if (!target) {
    throw new Error("User not found.")
  }

  // Admins cannot reset owner passwords
  if (actorRole === "admin" && target.role === "owner") {
    throw new Error("Admins cannot reset owner passwords.")
  }

  // Admins cannot reset other admin passwords (only their own)
  if (actorRole === "admin" && target.role === "admin" && actorId !== targetUserId) {
    throw new Error("Admins cannot reset other admin passwords.")
  }

  if (!newPassword || newPassword.length < 6) {
    throw new Error("Password must be at least 6 characters.")
  }

  const newHash = hashSync(newPassword, SALT_ROUNDS)
  db.prepare(
    "UPDATE users SET password_hash = ?, password_changed_at = datetime('now') WHERE id = ?",
  ).run(newHash, targetUserId)

  // Get business ID for audit log
  const business = db.prepare(`
    SELECT business_id FROM user_businesses 
    WHERE user_id = ? 
    ORDER BY rowid ASC 
    LIMIT 1
  `).get(targetUserId) as { business_id: string } | undefined

  logAuditEvent({
    userId: actorId,
    action: "password_reset",
    details: `Reset password for ${target.name} (${target.email})`,
    businessId: business?.business_id,
    ipAddress,
    userAgent,
  })

  logAuditEvent({
    userId: targetUserId,
    action: "password_reset",
    details: `Your password was reset by ${actorEmail}`,
    businessId: business?.business_id,
    ipAddress,
    userAgent,
  })
}

export function inviteUserToBusiness({
  actorId,
  actorEmail,
  actorRole,
  targetUserId,
  businessId,
  role,
  ipAddress,
  userAgent,
}: {
  actorId: string
  actorEmail: string
  actorRole: RoleValue
  targetUserId: string
  businessId: string
  role: RoleValue
  ipAddress?: string | null
  userAgent?: string | null
}) {
  // Only owners and admins can invite users
  if (actorRole !== "owner" && actorRole !== "admin") {
    throw new Error("You don't have permission to invite users to businesses.")
  }

  // Admins cannot assign owner role
  if (actorRole === "admin" && role === "owner") {
    throw new Error("Admins cannot assign owner role.")
  }

  const target = findUserById(targetUserId)
  if (!target) {
    throw new Error("User not found.")
  }

  // Check if business exists
  const business = db.prepare("SELECT id, name FROM businesses WHERE id = ?").get(businessId) as { id: string; name: string } | undefined
  if (!business) {
    throw new Error("Business not found.")
  }

  // Check if user is already in this business
  const existingMembership = db.prepare(
    "SELECT 1 FROM user_businesses WHERE user_id = ? AND business_id = ?"
  ).get(targetUserId, businessId)
  
  if (existingMembership) {
    throw new Error("User is already a member of this business.")
  }

  // Add user to business
  db.prepare(`
    INSERT INTO user_businesses (user_id, business_id, role)
    VALUES (?, ?, ?)
  `).run(targetUserId, businessId, role)

  logAuditEvent({
    userId: actorId,
    action: "user_invited_to_business",
    details: `Invited ${target.name} (${target.email}) to ${business.name} as ${role}`,
    businessId,
    ipAddress,
    userAgent,
  })

  logAuditEvent({
    userId: targetUserId,
    action: "user_invited_to_business",
    details: `You were invited to ${business.name} as ${role} by ${actorEmail}`,
    businessId,
    ipAddress,
    userAgent,
  })

  return { success: true, businessName: business.name }
}

export function getBusinessesForInvite(excludeUserId: string): { id: string; name: string }[] {
  return db.prepare(`
    SELECT b.id, b.name 
    FROM businesses b
    WHERE b.id NOT IN (
      SELECT business_id FROM user_businesses WHERE user_id = ?
    )
    ORDER BY b.name ASC
  `).all(excludeUserId) as { id: string; name: string }[]
}

export function getUsersForBusinessInvite(businessId: string): { id: string; name: string; email: string; profile_image?: string | null; thumbnail_path?: string | null }[] {
  return db.prepare(`
    SELECT u.id, u.name, u.email, u.profile_image, u.thumbnail_path
    FROM users u
    WHERE u.id NOT IN (
      SELECT user_id FROM user_businesses WHERE business_id = ?
    )
    AND u.suspended_by IS NULL
    ORDER BY u.name ASC
  `).all(businessId) as { id: string; name: string; email: string; profile_image?: string | null; thumbnail_path?: string | null }[]
}

export type CurrentUser = Omit<UserRecord, "password_hash" | "suspended_by"> & {
  businesses: {
    id: string
    name: string
    role: string
    logo_path?: string | null
  }[]
}

export type RoleOption = {
  value: string
  label: string
  description?: string | null
}

const CZECH_ICO_REGEX = /^[0-9]{8}$/
const CZECH_BANK_REGEX = /^(?:\d{1,6}-)?\d{2,10}\/\d{4}$/
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_REGEX = /^\+?[0-9\s\-]{6,20}$/
const POSTAL_REGEX = /^\d{5}$/

export const isValidCzechICO = (value: string) => CZECH_ICO_REGEX.test(value.trim())
export const isValidCzechBankAccount = (value: string) =>
  CZECH_BANK_REGEX.test(value.trim())
export const isValidEmail = (value: string) => EMAIL_REGEX.test(value.trim().toLowerCase())
export const isValidInternationalPhone = (value: string) =>
  value.trim() === "" || PHONE_REGEX.test(value.trim())
export const isValidCzechPostalCode = (value: string) =>
  value.trim() === "" || POSTAL_REGEX.test(value.trim())

export type RoleValue = "owner" | "admin" | "employee"
export const ROLE_VALUES: RoleValue[] = ["owner", "admin", "employee"]

const roleSeeds = [
  {
    value: "owner",
    label: "Owner",
    description:
      "Full control across the workspace, including managing businesses and promoting members.",
  },
  {
    value: "admin",
    label: "Admin",
    description:
      "Can manage businesses and invite new members, but cannot promote members to owners.",
  },
  {
    value: "employee",
    label: "Employee",
    description: "Can view and edit businesses, but cannot manage or invite new members.",
  },
]

const roleOrderingSql = `
CASE users.role
  WHEN 'owner' THEN 0
  WHEN 'admin' THEN 1
  ELSE 2
END
` as const

type WorkspaceUserFilters = {
  search?: string | null
  includeSuspended?: boolean
  businessId?: string | null
}

export type WorkspaceUser = WorkspaceUserListItem

export function getWorkspaceUsers(filters: WorkspaceUserFilters = {}): WorkspaceUser[] {
  const { search, includeSuspended = true, businessId } = filters
  const where: string[] = []
  const params: unknown[] = []

  if (!includeSuspended) {
    where.push("users.suspended_at IS NULL")
  }

  if (search?.trim()) {
    where.push("(LOWER(users.name) LIKE ? OR LOWER(users.email) LIKE ?)")
    const like = `%${search.trim().toLowerCase()}%`
    params.push(like, like)
  }

  // Filter by business if provided
  let joinClause = ""
  if (businessId) {
    joinClause = "INNER JOIN user_businesses ub ON ub.user_id = users.id"
    where.push("ub.business_id = ?")
    params.push(businessId)
  }

  const whereClause = where.length > 0 ? `WHERE ${where.join(" AND ")}` : ""

  const rows = db
    .prepare(
      `
      SELECT
        users.*,
        manager.name AS suspended_by_name,
        manager.email AS suspended_by_email,
        job_titles.name AS job_title_name
      FROM users
      ${joinClause}
      LEFT JOIN users AS manager ON manager.id = users.suspended_by
      LEFT JOIN job_titles ON job_titles.id = users.job_title_id
      ${whereClause}
      ORDER BY ${roleOrderingSql}, LOWER(users.name), users.created_at
    `.trim(),
    )
    .all(...params) as WorkspaceUserListItem[]

  return rows
}

type ActorContext = {
  id: string
  role: RoleValue
  name?: string | null
  email: string
}

const isOwner = (role: RoleValue) => role === "owner"
const isAdmin = (role: RoleValue) => role === "admin"

const describeUser = (user: Pick<UserRecord, "name" | "email">) =>
  `${user.name} (${user.email})`

function assertActorCanManageTarget(actor: ActorContext, target: UserRecord) {
  if (actor.id === target.id) {
    throw new Error("You cannot perform this action on yourself.")
  }
  if (actor.role === "employee") {
    throw new Error("You do not have permission to manage teammates.")
  }
  if (isAdmin(actor.role) && target.role !== "employee") {
    throw new Error("Admins can only manage employee accounts.")
  }
  if (isOwner(actor.role) && target.role === "owner") {
    throw new Error("Owners cannot perform this action on other owners.")
  }
}

function assertRoleTransition({
  actor,
  target,
  nextRole,
}: {
  actor: ActorContext
  target: UserRecord
  nextRole: RoleValue
}) {
  if (!ROLE_VALUES.includes(nextRole)) {
    throw new Error("Invalid role selected.")
  }

  assertActorCanManageTarget(actor, target)

  if (isAdmin(actor.role) && nextRole === "owner") {
    throw new Error("Admins cannot promote teammates to owners.")
  }

  if (isOwner(actor.role) && nextRole === "owner") {
    throw new Error("Owner promotions must go through the ownership transfer flow.")
  }

  if (target.role === "owner" && nextRole !== "owner" && !otherOwnerExists(target.id)) {
    throw new Error("At least one owner must remain in the workspace.")
  }
}

function findUserById(userId: string): UserRecord | undefined {
  return db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as UserRecord | undefined
}

function revokeSessionsForUser(userId: string) {
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId)
}

export function updateWorkspaceUserRole({
  actor,
  targetUserId,
  nextRole,
  businessId,
  ipAddress,
  userAgent,
}: {
  actor: ActorContext
  targetUserId: string
  nextRole: RoleValue
  businessId: string
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const target = findUserById(targetUserId)
  if (!target) {
    throw new Error("The selected user no longer exists.")
  }

  // Check current role in this specific business
  const currentBusinessRole = db.prepare(`
    SELECT role FROM user_businesses 
    WHERE user_id = ? AND business_id = ?
  `).get(targetUserId, businessId) as { role: string } | undefined

  if (!currentBusinessRole) {
    throw new Error("User is not a member of this business.")
  }

  if (currentBusinessRole.role === nextRole) {
    return target
  }

  // Use the business-specific role for transition validation
  const targetWithBusinessRole = { ...target, role: currentBusinessRole.role }
  assertRoleTransition({ actor, target: targetWithBusinessRole, nextRole })

  // Only update the role for this specific business, not all businesses
  db.prepare(`
    UPDATE user_businesses SET role = ? 
    WHERE user_id = ? AND business_id = ?
  `).run(nextRole, target.id, businessId)

  const updated = findUserById(target.id)!

  logAuditEvent({
    userId: actor.id,
    action: "user_role_changed",
    details: `Changed ${describeUser(target)} to ${nextRole}`,
    businessId,
    ipAddress,
    userAgent,
  })

  logAuditEvent({
    userId: target.id,
    action: "user_role_changed",
    details: `Your role is now ${nextRole} (updated by ${actor.email}).`,
    businessId,
    ipAddress,
    userAgent,
  })

  return updated
}

export function suspendWorkspaceUser({
  actor,
  targetUserId,
  ipAddress,
  userAgent,
}: {
  actor: ActorContext
  targetUserId: string
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const target = findUserById(targetUserId)
  if (!target) {
    throw new Error("The selected user no longer exists.")
  }

  assertActorCanManageTarget(actor, target)

  if (target.suspended_at) {
    return target
  }

  const timestamp = new Date().toISOString()
  const tx = db.transaction(() => {
    db.prepare("UPDATE users SET suspended_at = ?, suspended_by = ? WHERE id = ?").run(
      timestamp,
      actor.id,
      target.id,
    )
    revokeSessionsForUser(target.id)
  })
  tx()

  const updated = findUserById(target.id)!

  // Get business ID for audit logs
  const business = db.prepare(`
    SELECT business_id FROM user_businesses 
    WHERE user_id = ? 
    ORDER BY rowid ASC 
    LIMIT 1
  `).get(target.id) as { business_id: string } | undefined

  logAuditEvent({
    userId: actor.id,
    action: "user_suspended",
    details: `Suspended ${describeUser(target)}.`,
    businessId: business?.business_id,
    ipAddress,
    userAgent,
  })

  logAuditEvent({
    userId: target.id,
    action: "user_suspended",
    details: `Your access has been suspended by ${actor.email}.`,
    businessId: business?.business_id,
    ipAddress,
    userAgent,
  })

  return updated
}

export function unsuspendWorkspaceUser({
  actor,
  targetUserId,
  ipAddress,
  userAgent,
}: {
  actor: ActorContext
  targetUserId: string
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const target = findUserById(targetUserId)
  if (!target) {
    throw new Error("The selected user no longer exists.")
  }

  assertActorCanManageTarget(actor, target)

  if (!target.suspended_at) {
    return target
  }

  db.prepare("UPDATE users SET suspended_at = NULL, suspended_by = NULL WHERE id = ?").run(target.id)

  const updated = findUserById(target.id)!

  // Get business ID for audit logs
  const business = db.prepare(`
    SELECT business_id FROM user_businesses 
    WHERE user_id = ? 
    ORDER BY rowid ASC 
    LIMIT 1
  `).get(target.id) as { business_id: string } | undefined

  logAuditEvent({
    userId: actor.id,
    action: "user_unsuspended",
    details: `Reactivated ${describeUser(target)}.`,
    businessId: business?.business_id,
    ipAddress,
    userAgent,
  })

  logAuditEvent({
    userId: target.id,
    action: "user_unsuspended",
    details: `Your access has been restored by ${actor.email}.`,
    businessId: business?.business_id,
    ipAddress,
    userAgent,
  })

  return updated
}

const getUserCount = () => {
  const row = db.prepare("SELECT COUNT(*) as count FROM users").get() as {
    count: number
  }
  return row.count
}

const getDefaultBusiness = () => {
  const row = db
    .prepare(
      "SELECT id, name FROM businesses ORDER BY created_at ASC LIMIT 1",
    )
    .get() as { id: string; name: string } | undefined
  return row ?? null
}

export function createUser({
  name,
  email,
  password,
}: {
  name: string
  email: string
  password: string
}) {
  const trimmedName = name.trim()
  const trimmedEmail = email.trim().toLowerCase()

  if (!trimmedName || !trimmedEmail || !password) {
    throw new Error("All fields are required.")
  }

  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(trimmedEmail) as { id: string } | undefined

  if (existing) {
    throw new Error("Email already registered.")
  }

  const role: RoleValue = getUserCount() === 0 ? "owner" : "employee"
  const userId = randomUUID()
  const passwordHash = hashSync(password, SALT_ROUNDS)

  db.prepare(
    "INSERT INTO users (id, name, email, password_hash, role) VALUES (?, ?, ?, ?, ?)",
  ).run(userId, trimmedName, trimmedEmail, passwordHash, role)

  const defaultBusiness = getDefaultBusiness()
  if (defaultBusiness) {
    db.prepare(
      "INSERT OR IGNORE INTO user_businesses (user_id, business_id, role) VALUES (?, ?, ?)",
    ).run(
      userId,
      defaultBusiness.id,
      role === "owner" ? "owner" : role,
    )
  }

  return {
    id: userId,
    name: trimmedName,
    email: trimmedEmail,
    role,
  }
}

export function createWorkspaceUser({
  name,
  email,
  password,
  role,
  phone,
  jobTitleId,
  addressLine,
  city,
  state,
  postalCode,
  country,
  businessId,
  actor,
  ipAddress,
  userAgent,
}: {
  name: string
  email: string
  password: string
  role: RoleValue
  phone?: string | null
  jobTitleId?: string | null
  addressLine?: string | null
  city?: string | null
  state?: string | null
  postalCode?: string | null
  country?: string | null
  businessId?: string | null
  actor: { id: string; name: string; email: string }
  ipAddress?: string | null
  userAgent?: string | null
}) {
  const trimmedName = name.trim()
  const trimmedEmail = email.trim().toLowerCase()

  if (!trimmedName || !trimmedEmail || !password) {
    throw new Error("Name, email, and password are required.")
  }

  const userId = randomUUID()
  const passwordHash = hashSync(password, SALT_ROUNDS)

  db.prepare(`
    INSERT INTO users (id, name, email, password_hash, role, phone, job_title_id, address_line, city, state, postal_code, country)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    trimmedName,
    trimmedEmail,
    passwordHash,
    role,
    phone || null,
    jobTitleId || null,
    addressLine || null,
    city || null,
    state || null,
    postalCode || null,
    country || null,
  )

  // Use provided businessId or fall back to default business
  const targetBusinessId = businessId || getDefaultBusiness()?.id
  if (targetBusinessId) {
    db.prepare(`
      INSERT INTO user_businesses (user_id, business_id, role)
      VALUES (?, ?, ?)
    `).run(userId, targetBusinessId, role)
  }

  // Log the audit event
  logAuditEvent({
    userId: actor.id,
    action: "user_created",
    details: `Created user ${trimmedName} (${trimmedEmail}) with role ${role}`,
    businessId: targetBusinessId,
    ipAddress,
    userAgent,
  })

  return {
    id: userId,
    name: trimmedName,
    email: trimmedEmail,
    role,
  }
}

export type AuthResult = 
  | { success: true; user: UserRecord }
  | { success: false; error: "invalid_credentials" }
  | { success: false; error: "suspended"; suspendedBy: string | null; suspendedAt: string | null }

export function authenticateUser({
  email,
  password,
}: {
  email: string
  password: string
}): AuthResult {
  const trimmedEmail = email.trim().toLowerCase()
  const row = db
    .prepare(`
      SELECT users.*, suspender.name as suspended_by_name 
      FROM users 
      LEFT JOIN users as suspender ON users.suspended_by = suspender.id
      WHERE users.email = ?
    `)
    .get(trimmedEmail) as (UserRecord & { suspended_by_name: string | null }) | undefined

  if (!row) {
    return { success: false, error: "invalid_credentials" }
  }

  const isValid = compareSync(password, row.password_hash)
  if (!isValid) {
    return { success: false, error: "invalid_credentials" }
  }

  // Check if user is suspended
  if (row.suspended_at) {
    return { 
      success: false, 
      error: "suspended", 
      suspendedBy: row.suspended_by_name,
      suspendedAt: row.suspended_at 
    }
  }

  return { success: true, user: row }
}

export function getUserBusinessCount(userId: string): number {
  const result = db.prepare(`
    SELECT COUNT(*) as count FROM user_businesses WHERE user_id = ?
  `).get(userId) as { count: number }
  return result.count
}

export async function createSession(userId: string) {
  const token = randomUUID()
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000)

  db.prepare(
    "INSERT INTO sessions (id, user_id, session_token, expires_at) VALUES (?, ?, ?, ?)",
  ).run(randomUUID(), userId, token, expiresAt.toISOString())

  const store = await cookies()
  store.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    maxAge: SESSION_TTL_SECONDS,
  })

  // Get user's business count to determine if we should auto-set active business
  const businessCount = getUserBusinessCount(userId)

  // Only auto-set active business cookie if user has exactly 1 business
  // For 0 or 2+ businesses, let the choose-business page handle it
  if (businessCount === 1) {
    const userBusiness = db.prepare(`
      SELECT business_id FROM user_businesses 
      WHERE user_id = ? 
      LIMIT 1
    `).get(userId) as { business_id: string } | undefined

    if (userBusiness) {
      store.set({
        name: ACTIVE_BUSINESS_COOKIE_NAME,
        value: userBusiness.business_id,
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: SESSION_TTL_SECONDS,
      })
    }
  } else {
    // Clear any existing active business cookie for multi-business or no-business users
    store.delete(ACTIVE_BUSINESS_COOKIE_NAME)
  }
}

export async function destroySession(token?: string) {
  const store = await cookies()
  const sessionToken = token ?? store.get(SESSION_COOKIE_NAME)?.value
  if (sessionToken) {
    db.prepare("DELETE FROM sessions WHERE session_token = ?").run(
      sessionToken,
    )
    store.delete(SESSION_COOKIE_NAME)
  }
}

export async function getCurrentSession(): Promise<SessionRecord | null> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE_NAME)?.value
  if (!token) {
    return null
  }

  const row = db
    .prepare(
      `
      SELECT *
      FROM sessions
      WHERE session_token = ?
        AND datetime(expires_at) > datetime('now')
    `,
    )
    .get(token) as SessionRecord | undefined

  if (!row) {
    store.delete(SESSION_COOKIE_NAME)
    return null
  }

  return row
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getCurrentSession()
  if (!session) {
    return null
  }

  const row = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(session.user_id) as UserRecord | undefined

  if (!row) {
    await destroySession(session.session_token)
    return null
  }
  const { password_hash, ...userRow } = row

  const businesses = db
    .prepare(
      `
      SELECT businesses.id, businesses.name, businesses.logo_path, user_businesses.role
      FROM user_businesses
      JOIN businesses ON businesses.id = user_businesses.business_id
      WHERE user_businesses.user_id = ?
      ORDER BY user_businesses.display_order ASC, businesses.created_at ASC
    `,
    )
    .all(userRow.id) as CurrentUser["businesses"]

  return {
    ...userRow,
    businesses,
  }
}

export function updateUserProfile({
  userId,
  name,
  email,
  jobTitleId,
  phone,
  addressLine,
  city,
  state,
  postalCode,
  country,
  identificationNumber,
  bankAccount,
  role,
}: {
  userId: string
  name: string
  email: string
  jobTitleId?: string | null
  phone?: string
  addressLine?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
  identificationNumber?: string
  bankAccount?: string
  role: RoleValue
}) {
  const trimmedName = name.trim()
  const trimmedEmail = email.trim().toLowerCase()

  if (!trimmedName || !trimmedEmail) {
    throw new Error("Name and email are required.")
  }

  const existing = db
    .prepare("SELECT id FROM users WHERE email = ? AND id != ?")
    .get(trimmedEmail, userId) as { id: string } | undefined

  if (existing) {
    throw new Error("Email already registered by another user.")
  }

  db.prepare(
    `
    UPDATE users
    SET name = ?, email = ?, job_title_id = ?, phone = ?, address_line = ?, city = ?, state = ?, postal_code = ?, country = ?, identification_number = ?, bank_account = ?, role = ?
    WHERE id = ?
  `,
  ).run(
    trimmedName,
    trimmedEmail,
    jobTitleId || null,
    phone?.trim() || null,
    addressLine?.trim() || null,
    city?.trim() || null,
    state?.trim() || null,
    postalCode?.trim() || null,
    country?.trim() || null,
    identificationNumber?.trim() || null,
    bankAccount?.trim() || null,
    role,
    userId,
  )

  db.prepare(
    `
    UPDATE user_businesses
    SET role = ?
    WHERE user_id = ?
  `,
  ).run(role, userId)

  return {
    id: userId,
    name: trimmedName,
    email: trimmedEmail,
  }
}

export async function requireUser() {
  const user = await getCurrentUser()
  if (!user) {
    redirect("/auth")
  }
  
  // Override the global users.role with the per-business role from user_businesses
  const activeBusinessId = await getActiveBusinessId()
  if (activeBusinessId) {
    const businessRole = user.businesses.find(b => b.id === activeBusinessId)?.role
    if (businessRole) {
      return { ...user, role: businessRole }
    }
  }
  
  return user
}

export async function getActiveBusinessId(): Promise<string | null> {
  const cookieStore = await cookies()
  const activeBusinessCookie = cookieStore.get(ACTIVE_BUSINESS_COOKIE_NAME)
  return activeBusinessCookie?.value ?? null
}

export async function setActiveBusinessId(businessId: string, userId?: string): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(ACTIVE_BUSINESS_COOKIE_NAME, businessId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_TTL_SECONDS,
    path: "/",
  })
  
  // Also persist in database for the user
  const user = userId ? { id: userId } : await getCurrentUser()
  if (user) {
    // Clear previous active business for this user
    db.prepare(`UPDATE user_businesses SET is_active = 0 WHERE user_id = ?`).run(user.id)
    // Set new active business
    db.prepare(`UPDATE user_businesses SET is_active = 1 WHERE user_id = ? AND business_id = ?`).run(user.id, businessId)
  }
}

export async function clearActiveBusinessCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(ACTIVE_BUSINESS_COOKIE_NAME)
  // Note: We don't clear the database is_active flag on logout
  // so the user returns to the same business on next login
}

export async function logout() {
  await destroySession()
  await clearActiveBusinessCookie()
  redirect("/auth")
}
