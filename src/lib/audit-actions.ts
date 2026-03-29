import "server-only"

import { db } from "@/lib/db"

export function getAuditLogActions(): { value: string; label: string }[] {
  const actions = db.prepare(
    `SELECT DISTINCT action FROM audit_logs ORDER BY action`
  ).all() as { action: string }[]

  return actions.map(({ action }) => ({
    value: action,
    label: action.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
  }))
}
