import "server-only"

import { randomUUID } from "node:crypto"
import { headers } from "next/headers"

import { db, notifyBusinessUsers, createNotification } from "@/lib/db"

type NotifiableAction = {
  type: string
  titleFn: (details?: string) => string
  actionUrlFn?: (details?: string) => string | null
  minRole?: "employee" | "admin" | "owner"
}

// Map audit actions → notification type + user-friendly title
const NOTIFIABLE_ACTIONS: Record<string, NotifiableAction> = {
  // ── Invoices ──────────────────────────────────────────────
  invoice_created:              { type: "invoice_updates", titleFn: () => "Invoice Created",           actionUrlFn: () => "/invoices" },
  invoice_status_changed:       { type: "invoice_updates", titleFn: (d) => d?.includes("Paid") ? "Invoice Paid" : d?.includes("Sent") ? "Invoice Sent" : "Invoice Status Changed", actionUrlFn: () => "/invoices" },
  invoice_deleted:              { type: "invoice_updates", titleFn: () => "Invoice Deleted",           actionUrlFn: () => "/invoices" },
  invoice_settings_updated:     { type: "invoice_updates", titleFn: () => "Invoice Settings Updated",  actionUrlFn: () => "/finance/invoice-settings" },
  invoices_bulk_deleted:        { type: "invoice_updates", titleFn: () => "Bulk Invoices Deleted",     actionUrlFn: () => "/invoices" },
  invoices_bulk_status_changed: { type: "invoice_updates", titleFn: () => "Bulk Status Change",        actionUrlFn: () => "/invoices" },
  invoices_bulk_exported:       { type: "invoice_updates", titleFn: () => "Invoices Exported",         actionUrlFn: () => "/invoices" },

  // ── Invoice Statuses ──────────────────────────────────────
  invoice_status_created:       { type: "invoice_updates", titleFn: () => "Invoice Status Created",    actionUrlFn: () => "/finance/invoice-status", minRole: "admin" },
  invoice_status_updated:       { type: "invoice_updates", titleFn: () => "Invoice Status Updated",    actionUrlFn: () => "/finance/invoice-status", minRole: "admin" },
  invoice_status_deleted:       { type: "invoice_updates", titleFn: () => "Invoice Status Deleted",    actionUrlFn: () => "/finance/invoice-status", minRole: "admin" },
  invoice_status_toggled:       { type: "invoice_updates", titleFn: () => "Invoice Status Toggled",    actionUrlFn: () => "/finance/invoice-status", minRole: "admin" },

  // ── Payments ──────────────────────────────────────────────
  payment_recorded:             { type: "payment_updates", titleFn: () => "Payment Recorded",          actionUrlFn: () => "/invoices" },
  payment_method_created:       { type: "payment_updates", titleFn: () => "Payment Method Added",      actionUrlFn: () => "/finance/payment-methods", minRole: "admin" },
  payment_method_updated:       { type: "payment_updates", titleFn: () => "Payment Method Updated",    actionUrlFn: () => "/finance/payment-methods", minRole: "admin" },
  payment_method_deleted:       { type: "payment_updates", titleFn: () => "Payment Method Deleted",    actionUrlFn: () => "/finance/payment-methods", minRole: "admin" },
  payment_method_toggled:       { type: "payment_updates", titleFn: () => "Payment Method Toggled",    actionUrlFn: () => "/finance/payment-methods", minRole: "admin" },

  // ── Clients ───────────────────────────────────────────────
  client_created:               { type: "team_activity",   titleFn: () => "Client Added",              actionUrlFn: () => "/clients-management/clients" },
  client_deleted:               { type: "team_activity",   titleFn: () => "Client Deleted",             actionUrlFn: () => "/clients-management/clients" },
  client_archived:              { type: "team_activity",   titleFn: () => "Client Archived",            actionUrlFn: () => "/clients-management/clients" },
  client_restored:              { type: "team_activity",   titleFn: () => "Client Restored",            actionUrlFn: () => "/clients-management/clients" },
  client_image_updated:         { type: "team_activity",   titleFn: () => "Client Image Updated",       actionUrlFn: () => "/clients-management/clients" },
  client_tag_created:           { type: "team_activity",   titleFn: () => "Client Tag Created",         actionUrlFn: () => "/clients-management/tags" },
  client_tag_updated:           { type: "team_activity",   titleFn: () => "Client Tag Updated",         actionUrlFn: () => "/clients-management/tags" },
  client_tag_deleted:           { type: "team_activity",   titleFn: () => "Client Tag Deleted",         actionUrlFn: () => "/clients-management/tags" },

  // ── Products & Inventory ──────────────────────────────────
  product_created:              { type: "team_activity",   titleFn: () => "Product Added",              actionUrlFn: () => "/products-management/products" },
  product_updated:              { type: "team_activity",   titleFn: () => "Product Updated",            actionUrlFn: () => "/products-management/products" },
  product_deleted:              { type: "team_activity",   titleFn: () => "Product Deleted",            actionUrlFn: () => "/products-management/products" },
  product_price_changed:        { type: "team_activity",   titleFn: () => "Product Price Changed",      actionUrlFn: () => "/products-management/products" },
  product_stock_updated:        { type: "team_activity",   titleFn: () => "Stock Updated",              actionUrlFn: () => "/products-management/products" },
  product_category_created:     { type: "team_activity",   titleFn: () => "Category Created",           actionUrlFn: () => "/products-management/categories" },
  product_category_updated:     { type: "team_activity",   titleFn: () => "Category Updated",           actionUrlFn: () => "/products-management/categories" },
  product_category_deleted:     { type: "team_activity",   titleFn: () => "Category Deleted",           actionUrlFn: () => "/products-management/categories" },

  // ── Users & Team ──────────────────────────────────────────
  user_created:                 { type: "team_activity",   titleFn: () => "Team Member Added",          actionUrlFn: () => "/users", minRole: "admin" },
  user_updated:                 { type: "team_activity",   titleFn: () => "User Updated",               actionUrlFn: () => "/users", minRole: "admin" },
  user_deleted:                 { type: "team_activity",   titleFn: () => "User Removed",               actionUrlFn: () => "/users", minRole: "admin" },
  user_added_to_business:       { type: "team_activity",   titleFn: () => "User Joined Business",       actionUrlFn: () => "/users", minRole: "admin" },
  user_invited_to_business:     { type: "team_activity",   titleFn: () => "User Invited",               actionUrlFn: () => "/users", minRole: "admin" },
  user_role_changed:            { type: "team_activity",   titleFn: () => "User Role Changed",          actionUrlFn: () => "/users", minRole: "owner" },
  user_suspended:               { type: "team_activity",   titleFn: () => "User Suspended",             actionUrlFn: () => "/users", minRole: "owner" },
  user_unsuspended:             { type: "team_activity",   titleFn: () => "User Reactivated",           actionUrlFn: () => "/users", minRole: "owner" },
  ownership_transferred:        { type: "team_activity",   titleFn: () => "Ownership Transferred",      actionUrlFn: () => "/users", minRole: "owner" },
  ownership_received:           { type: "team_activity",   titleFn: () => "Ownership Received",         actionUrlFn: () => "/users", minRole: "owner" },

  // ── Professions / Job Titles ──────────────────────────────
  profession_changed:           { type: "team_activity",   titleFn: () => "Profession Changed",         actionUrlFn: () => "/users", minRole: "admin" },
  profession_created:           { type: "team_activity",   titleFn: () => "Profession Created",         actionUrlFn: () => "/users/job-titles", minRole: "admin" },
  profession_updated:           { type: "team_activity",   titleFn: () => "Profession Updated",         actionUrlFn: () => "/users/job-titles", minRole: "admin" },
  profession_deleted:           { type: "team_activity",   titleFn: () => "Profession Deleted",         actionUrlFn: () => "/users/job-titles", minRole: "admin" },
  profession_archived:          { type: "team_activity",   titleFn: () => "Profession Archived",        actionUrlFn: () => "/users/job-titles", minRole: "admin" },
  profession_restored:          { type: "team_activity",   titleFn: () => "Profession Restored",        actionUrlFn: () => "/users/job-titles", minRole: "admin" },

  // ── Currencies ────────────────────────────────────────────
  currency_created:             { type: "system_announcements", titleFn: () => "Currency Added",        actionUrlFn: () => "/finance/currencies", minRole: "admin" },
  currency_updated:             { type: "system_announcements", titleFn: () => "Currency Updated",      actionUrlFn: () => "/finance/currencies", minRole: "admin" },
  currency_deleted:             { type: "system_announcements", titleFn: () => "Currency Deleted",      actionUrlFn: () => "/finance/currencies", minRole: "admin" },
  currency_set_default:         { type: "system_announcements", titleFn: () => "Default Currency Set",  actionUrlFn: () => "/finance/currencies", minRole: "admin" },
  currency_toggled:             { type: "system_announcements", titleFn: () => "Currency Toggled",      actionUrlFn: () => "/finance/currencies", minRole: "admin" },

  // ── Tax Rates ─────────────────────────────────────────────
  tax_rate_created:             { type: "system_announcements", titleFn: () => "Tax Rate Added",        actionUrlFn: () => "/finance/taxes", minRole: "admin" },
  tax_rate_updated:             { type: "system_announcements", titleFn: () => "Tax Rate Updated",      actionUrlFn: () => "/finance/taxes", minRole: "admin" },
  tax_rate_deleted:             { type: "system_announcements", titleFn: () => "Tax Rate Deleted",      actionUrlFn: () => "/finance/taxes", minRole: "admin" },
  tax_rate_set_default:         { type: "system_announcements", titleFn: () => "Default Tax Rate Set",  actionUrlFn: () => "/finance/taxes", minRole: "admin" },
  tax_rate_toggled:             { type: "system_announcements", titleFn: () => "Tax Rate Toggled",      actionUrlFn: () => "/finance/taxes", minRole: "admin" },

  // ── Units ─────────────────────────────────────────────────
  unit_created:                 { type: "system_announcements", titleFn: () => "Unit Created",          actionUrlFn: () => "/products-management/units", minRole: "admin" },
  unit_updated:                 { type: "system_announcements", titleFn: () => "Unit Updated",          actionUrlFn: () => "/products-management/units", minRole: "admin" },
  unit_deleted:                 { type: "system_announcements", titleFn: () => "Unit Deleted",          actionUrlFn: () => "/products-management/units", minRole: "admin" },

  // ── Tiers ─────────────────────────────────────────────────
  tier_created:                 { type: "system_announcements", titleFn: () => "Tier Created",          actionUrlFn: () => "/clients-management/tiers", minRole: "admin" },
  tier_updated:                 { type: "system_announcements", titleFn: () => "Tier Updated",          actionUrlFn: () => "/clients-management/tiers", minRole: "admin" },
  tier_deleted:                 { type: "system_announcements", titleFn: () => "Tier Deleted",          actionUrlFn: () => "/clients-management/tiers", minRole: "admin" },
  tier_set_default:             { type: "system_announcements", titleFn: () => "Default Tier Set",      actionUrlFn: () => "/clients-management/tiers", minRole: "admin" },

  // ── Countries ─────────────────────────────────────────────
  country_created:              { type: "system_announcements", titleFn: () => "Country Added",         actionUrlFn: () => "/finance/countries", minRole: "admin" },
  country_updated:              { type: "system_announcements", titleFn: () => "Country Updated",       actionUrlFn: () => "/finance/countries", minRole: "admin" },
  country_deleted:              { type: "system_announcements", titleFn: () => "Country Deleted",       actionUrlFn: () => "/finance/countries", minRole: "admin" },
  country_set_default:          { type: "system_announcements", titleFn: () => "Default Country Set",   actionUrlFn: () => "/finance/countries", minRole: "admin" },

  // ── Business ──────────────────────────────────────────────
  business_created:             { type: "system_announcements", titleFn: () => "Business Created",      actionUrlFn: () => "/businesses", minRole: "owner" },
  business_updated:             { type: "system_announcements", titleFn: () => "Business Updated",      actionUrlFn: () => "/settings/business", minRole: "owner" },
  business_deleted:             { type: "system_announcements", titleFn: () => "Business Deleted",      actionUrlFn: () => "/businesses", minRole: "owner" },
  business_logo_updated:        { type: "system_announcements", titleFn: () => "Business Logo Updated", actionUrlFn: () => "/settings/business", minRole: "owner" },
  business_switched:            { type: "system_announcements", titleFn: () => "Business Switched",     actionUrlFn: () => "/businesses", minRole: "owner" },

  // ── Security ──────────────────────────────────────────────
  password_changed:             { type: "system_announcements", titleFn: () => "Password Changed"  },
  password_reset:               { type: "system_announcements", titleFn: () => "Password Reset"    },
  profile_updated:              { type: "system_announcements", titleFn: () => "Profile Updated",       actionUrlFn: () => "/settings/profile" },
}

export async function getRequestMetadata(): Promise<{ ipAddress: string | null; userAgent: string | null }> {
  const headersList = await headers()
  const forwardedFor = headersList.get("x-forwarded-for")
  const ipAddress = forwardedFor?.split(",")[0]?.trim() || headersList.get("x-real-ip") || null
  const userAgent = headersList.get("user-agent") || null
  return { ipAddress, userAgent }
}

export type AuditLogEntry = {
  id: string
  user_id: string
  action: string
  details?: string | null
  created_at: string
  business_id?: string | null
  ip_address?: string | null
  user_agent?: string | null
}

export type AuditLogWithUser = AuditLogEntry & {
  user_name: string
  user_email: string
  user_role: string
  user_profile_image?: string | null
  user_thumbnail?: string | null
}

export type ViewerRole = "owner" | "admin" | "employee"

export function logAuditEvent({
  userId,
  action,
  details,
  businessId,
  ipAddress,
  userAgent,
}: {
  userId: string
  action: string
  details?: string
  businessId?: string | null
  ipAddress?: string | null
  userAgent?: string | null
}) {
  db.prepare(
    `INSERT INTO audit_logs (id, user_id, action, details, business_id, ip_address, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(randomUUID(), userId, action, details ?? null, businessId ?? null, ipAddress ?? null, userAgent ?? null)

  // Auto-generate in-app notifications for notifiable actions
  const notifiable = NOTIFIABLE_ACTIONS[action]
  if (notifiable) {
    try {
      const title = notifiable.titleFn(details)
      const actionUrl = notifiable.actionUrlFn?.(details) || null

      if (businessId) {
        // Notify business users filtered by minRole threshold
        notifyBusinessUsers({
          businessId,
          type: notifiable.type,
          title,
          message: details || null,
          actionUrl,
          minRole: notifiable.minRole,
          sourceUserId: userId,
        })
      } else {
        // No business context — create a single notification for the actor
        createNotification({
          userId,
          type: notifiable.type,
          title,
          message: details || null,
          actionUrl,
          minRole: notifiable.minRole,
          sourceUserId: userId,
        })
      }
    } catch {
      // Notification generation should never break audit logging
    }
  }
}

export function getRecentAuditLogs(limit = 5, userId?: string): AuditLogEntry[] {
  const baseQuery = `
    SELECT id, user_id, action, details, created_at
    FROM audit_logs
    ${userId ? "WHERE user_id = ?" : ""}
    ORDER BY datetime(created_at) DESC
    LIMIT ?
  `
  return userId
    ? (db.prepare(baseQuery).all(userId, limit) as AuditLogEntry[])
    : (db.prepare(baseQuery).all(limit) as AuditLogEntry[])
}

type AuditLogQueryOptions = {
  viewerRole: ViewerRole
  viewerId: string
  page: number
  pageSize: number
  search?: string
  action?: string
  roleFilter?: ViewerRole | "all"
  businessId?: string | null
  includeArchived?: boolean
}

export function getAuditLogsWithUsers({
  viewerRole,
  viewerId,
  page,
  pageSize,
  search,
  action,
  roleFilter,
  businessId,
  includeArchived,
}: AuditLogQueryOptions): { entries: AuditLogWithUser[]; total: number } {
  const conditions: string[] = []
  const params: (string | number)[] = []

  // Filter by business if provided
  if (businessId) {
    conditions.push("(audit_logs.business_id = ? OR audit_logs.business_id IS NULL)")
    params.push(businessId)
  }

  // Exclude archived by default
  if (!includeArchived) {
    conditions.push("audit_logs.archived_at IS NULL")
  }

  if (viewerRole === "employee") {
    conditions.push("users.id = ?")
    params.push(viewerId)
  } else if (viewerRole === "admin") {
    conditions.push("(users.id = ? OR users.role = 'employee')")
    params.push(viewerId)
  }

  if (search?.trim()) {
    const term = `%${search.trim()}%`
    conditions.push(
      "(users.name LIKE ? OR users.email LIKE ? OR audit_logs.details LIKE ? OR audit_logs.action LIKE ?)",
    )
    params.push(term, term, term, term)
  }

  if (action && action !== "all") {
    conditions.push("audit_logs.action = ?")
    params.push(action)
  }

  if (roleFilter && roleFilter !== "all") {
    conditions.push("users.role = ?")
    params.push(roleFilter)
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : ""
  const offset = Math.max(0, (page - 1) * pageSize)

  const rows = db
    .prepare(
      `
      SELECT audit_logs.*, users.name AS user_name, users.email AS user_email, users.role AS user_role,
             users.profile_image AS user_profile_image, users.thumbnail_path AS user_thumbnail
      FROM audit_logs
      JOIN users ON users.id = audit_logs.user_id
      ${whereClause}
      ORDER BY datetime(audit_logs.created_at) DESC
      LIMIT ? OFFSET ?
    `,
    )
    .all(...params, pageSize, offset) as AuditLogWithUser[]

  const totalRow = db
    .prepare(
      `
      SELECT COUNT(*) as count
      FROM audit_logs
      JOIN users ON users.id = audit_logs.user_id
      ${whereClause}
    `,
    )
    .get(...params) as { count: number }

  return {
    entries: rows,
    total: totalRow.count ?? 0,
  }
}

export function deleteAuditLog(logId: string) {
  db.prepare("DELETE FROM audit_logs WHERE id = ?").run(logId)
}

export function getProductAuditLogs(productName: string, limit = 50): AuditLogWithUser[] {
  const query = `
    SELECT 
      audit_logs.id,
      audit_logs.user_id,
      audit_logs.action,
      audit_logs.details,
      audit_logs.created_at,
      audit_logs.business_id,
      audit_logs.ip_address,
      audit_logs.user_agent,
      users.name as user_name,
      users.email as user_email,
      users.role as user_role
    FROM audit_logs
    JOIN users ON users.id = audit_logs.user_id
    WHERE audit_logs.action LIKE 'product%'
      AND audit_logs.details LIKE ?
    ORDER BY datetime(audit_logs.created_at) DESC
    LIMIT ?
  `
  return db.prepare(query).all(`%${productName}%`, limit) as AuditLogWithUser[]
}

export function getBundleAuditLogsPaginated(
  bundleName: string,
  page = 1,
  pageSize = 10,
  search = '',
  actionFilter = '',
  roleFilter = ''
): { logs: AuditLogWithUser[]; total: number; page: number; pageSize: number; totalPages: number } {
  const offset = (page - 1) * pageSize
  const params: any[] = [`%${bundleName}%`]
  
  let whereClause = `WHERE audit_logs.action LIKE 'bundle%' AND audit_logs.details LIKE ?`
  
  if (search) {
    whereClause += ` AND (audit_logs.details LIKE ? OR users.name LIKE ? OR audit_logs.action LIKE ?)`
    params.push(`%${search}%`, `%${search}%`, `%${search}%`)
  }
  
  if (actionFilter) {
    whereClause += ` AND audit_logs.action = ?`
    params.push(actionFilter)
  }
  
  if (roleFilter) {
    whereClause += ` AND users.role = ?`
    params.push(roleFilter)
  }
  
  const countQuery = `
    SELECT COUNT(*) as count
    FROM audit_logs
    JOIN users ON users.id = audit_logs.user_id
    ${whereClause}
  `
  const countResult = db.prepare(countQuery).get(...params) as { count: number }
  const total = countResult?.count || 0
  
  const query = `
    SELECT 
      audit_logs.id,
      audit_logs.user_id,
      audit_logs.action,
      audit_logs.details,
      audit_logs.created_at,
      audit_logs.business_id,
      audit_logs.ip_address,
      audit_logs.user_agent,
      users.name as user_name,
      users.email as user_email,
      users.role as user_role
    FROM audit_logs
    JOIN users ON users.id = audit_logs.user_id
    ${whereClause}
    ORDER BY datetime(audit_logs.created_at) DESC
    LIMIT ? OFFSET ?
  `
  const logs = db.prepare(query).all(...params, pageSize, offset) as AuditLogWithUser[]
  
  return {
    logs,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize)
  }
}

export function getProductAuditLogsPaginated(
  productName: string,
  page = 1,
  pageSize = 10,
  search = '',
  actionFilter = '',
  roleFilter = ''
): { logs: AuditLogWithUser[]; total: number; page: number; pageSize: number; totalPages: number } {
  const offset = (page - 1) * pageSize
  const params: any[] = [`%${productName}%`]
  
  let whereClause = `WHERE audit_logs.action LIKE 'product%' AND audit_logs.details LIKE ?`
  
  if (search) {
    whereClause += ` AND (audit_logs.details LIKE ? OR users.name LIKE ? OR audit_logs.action LIKE ?)`
    params.push(`%${search}%`, `%${search}%`, `%${search}%`)
  }
  
  if (actionFilter) {
    whereClause += ` AND audit_logs.action = ?`
    params.push(actionFilter)
  }
  
  if (roleFilter) {
    whereClause += ` AND users.role = ?`
    params.push(roleFilter)
  }
  
  const countQuery = `
    SELECT COUNT(*) as count
    FROM audit_logs
    JOIN users ON users.id = audit_logs.user_id
    ${whereClause}
  `
  const countResult = db.prepare(countQuery).get(...params) as { count: number }
  const total = countResult?.count || 0
  
  const query = `
    SELECT 
      audit_logs.id,
      audit_logs.user_id,
      audit_logs.action,
      audit_logs.details,
      audit_logs.created_at,
      audit_logs.business_id,
      audit_logs.ip_address,
      audit_logs.user_agent,
      users.name as user_name,
      users.email as user_email,
      users.role as user_role
    FROM audit_logs
    JOIN users ON users.id = audit_logs.user_id
    ${whereClause}
    ORDER BY datetime(audit_logs.created_at) DESC
    LIMIT ? OFFSET ?
  `
  const logs = db.prepare(query).all(...params, pageSize, offset) as AuditLogWithUser[]
  
  return {
    logs,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize)
  }
}
