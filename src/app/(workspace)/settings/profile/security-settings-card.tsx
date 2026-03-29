"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Clock, ArrowRight, FileText, Asterisk } from "lucide-react"

import { BackupInstructionsDialog } from "./profile-backup-dialog"
import { ChangePasswordDialog } from "./profile-change-password-dialog"
import { toast } from "sonner"

const MS_IN_DAY = 1000 * 60 * 60 * 24

type SecuritySettingsCardProps = {
  passwordChangedAt?: string | null
  auditEntries: {
    id: string
    action: string
    details?: string | null
    createdAtLabel: string
  }[]
  userRole?: string
}

export function SecuritySettingsCard({
  passwordChangedAt,
  auditEntries,
  userRole,
}: SecuritySettingsCardProps) {
  const router = useRouter()
  const [passwordDialogOpen, setPasswordDialogOpen] = React.useState(false)
  const [lastChanged, setLastChanged] = React.useState<string | null>(
    passwordChangedAt ?? null,
  )
  const [backupDialogOpen, setBackupDialogOpen] = React.useState(false)
  const [isDownloadingBackup, setIsDownloadingBackup] = React.useState(false)
  const [downloadProgress, setDownloadProgress] = React.useState(0)
  const canManageBackups = userRole !== "employee"

  React.useEffect(() => {
    setLastChanged(passwordChangedAt ?? null)
  }, [passwordChangedAt])

  const passwordAge = React.useMemo(() => {
    if (!lastChanged) {
      return { label: "Not recorded yet", tone: "muted" as const, overdue: false }
    }
    const parsed = Date.parse(lastChanged)
    if (Number.isNaN(parsed)) {
      return { label: "Unknown", tone: "muted" as const, overdue: false }
    }
    const diffDays = Math.floor((Date.now() - parsed) / MS_IN_DAY)
    const overdue = diffDays >= 90
    const label =
      diffDays <= 0
        ? "Changed today"
        : diffDays === 1
          ? "Changed yesterday"
          : `Changed ${diffDays} days ago`
    return {
      label,
      tone: overdue ? "warn" : "ok",
      overdue,
    }
  }, [lastChanged])

  const actionLabels: Record<string, string> = {
    password_changed: "Password updated",
    ownership_transferred: "Ownership transferred", 
    ownership_received: "Ownership received",
    user_created: "User created",
    user_updated: "User updated",
    user_deleted: "User deleted",
    user_suspended: "User suspended",
    user_unsuspended: "User unsuspended",
    currency_created: "Currency created",
    currency_updated: "Currency updated",
    currency_deleted: "Currency deleted",
    currency_set_default: "Currency set as default",
    currency_toggled: "Currency status changed",
    tax_rate_created: "Tax rate created",
    tax_rate_updated: "Tax rate updated",
    tax_rate_deleted: "Tax rate deleted",
    tax_rate_set_default: "Tax rate set as default",
    tax_rate_toggled: "Tax rate status changed",
    invoice_status_created: "Invoice status created",
    invoice_status_updated: "Invoice status updated",
    invoice_status_deleted: "Invoice status deleted",
    invoice_status_toggled: "Invoice status changed",
    payment_method_created: "Payment method created",
    payment_method_updated: "Payment method updated",
    payment_method_deleted: "Payment method deleted",
    payment_method_toggled: "Payment method changed",
  }

  
  return (
    <>
      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">Security &amp; activity</h2>
          <p className="text-sm text-muted-foreground">
            Rotate your password, keep backups handy, and review the latest updates to this workspace.
          </p>
        </div>

        <Separator className="my-6" />

        <div className="space-y-4 rounded-xl border bg-muted/40 p-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-sm font-semibold">Password health</p>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                passwordAge.tone === "warn"
                  ? "bg-amber-100 text-amber-800"
                  : passwordAge.tone === "ok"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-100 text-slate-500"
              }`}
            >
              {passwordAge.label}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            {passwordAge.overdue
              ? "It’s been a while since your last change. Rotate your password to stay safe."
              : "Change your password whenever you rotate devices or share access."}
          </p>
          <Button
            variant="secondary"
            onClick={() => setPasswordDialogOpen(true)}
            className="w-full sm:w-auto"
          >
            Change password
          </Button>
        </div>

        <Separator className="my-6" />

        <div className="space-y-4 rounded-2xl border bg-muted/30 p-4">
          <div className="space-y-1">
            <p className="text-sm font-semibold">Backups &amp; exports</p>
            <p className="text-sm text-muted-foreground">
              Copy the <code>data/minvoices.db</code> file or export invoices regularly so hardware
              failures don’t wipe your records.
            </p>
          </div>
          <div className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                className="w-full sm:flex-1"
                disabled={!canManageBackups || isDownloadingBackup}
                onClick={async () => {
                  if (!canManageBackups) {
                    return
                  }
                  try {
                    setIsDownloadingBackup(true)
                    setDownloadProgress(0)
                    const response = await fetch("/api/backups/download")
                    if (!response.ok || !response.body) {
                      throw new Error("Unable to start download.")
                    }
                    const reader = response.body.getReader()
                    const contentLength = Number(response.headers.get("Content-Length") ?? "0")
                    let receivedLength = 0
                    const chunks: BlobPart[] = []
                    while (true) {
                      const { done, value } = await reader.read()
                      if (done) {
                        break
                      }
                      if (value) {
                        chunks.push(value)
                        receivedLength += value.length
                        if (contentLength > 0) {
                          setDownloadProgress(Math.min(100, Math.round((receivedLength / contentLength) * 100)))
                        }
                      }
                    }
                    const blob = new Blob(chunks, { type: "application/octet-stream" })
                    const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
                    const url = window.URL.createObjectURL(blob)
                    const anchor = document.createElement("a")
                    anchor.href = url
                    anchor.download = `minvoices-backup-${timestamp}.db`
                    document.body.appendChild(anchor)
                    anchor.click()
                    anchor.remove()
                    window.URL.revokeObjectURL(url)
                    setDownloadProgress(100)
                  } catch (error) {
                    console.error(error)
                    toast.error("Couldn't download backup", { description: "Unable to download backup. Try again." })
                  } finally {
                    setTimeout(() => setIsDownloadingBackup(false), 800)
                  }
                }}
              >
                {isDownloadingBackup ? (
                  <span className="flex items-center gap-2">
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Downloading… {downloadProgress > 0 ? `${downloadProgress}%` : ""}
                  </span>
                ) : (
                  "Download latest backup"
                )}
              </Button>
              <Button
                variant="outline"
                className="w-full sm:flex-1"
                onClick={() => setBackupDialogOpen(true)}
                disabled={!canManageBackups}
              >
                Backup &amp; restore guide
              </Button>
            </div>
            {isDownloadingBackup ? (
              <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${downloadProgress}%` }}
                />
              </div>
            ) : null}
            {!canManageBackups ? (
              <p className="text-xs text-muted-foreground">
                Only owners or admins can download or manage backups.
              </p>
            ) : null}
          </div>
        </div>

        <Separator className="my-6" />

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Clock className="size-5 text-muted-foreground" />
                Recent Activity
              </h3>
              <span className="text-sm text-muted-foreground bg-muted/50 px-2 py-1 rounded-full">
                Last 5 logs
              </span>
            </div>
            <Link 
              href="/logs"
              className="text-sm text-primary hover:text-primary/80 flex items-center gap-1 px-3 py-1.5 rounded-md border border-primary/20 hover:border-primary/30 hover:bg-primary/5 transition-all"
            >
              View all
              <ArrowRight className="size-4" />
            </Link>
          </div>
          
          {auditEntries.length === 0 ? (
            <div className="text-center py-8 border-2 border-dashed border-muted rounded-xl">
              <Clock className="size-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">
                No recent activity to display
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Actions like password changes or system updates will appear here
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {auditEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-start gap-4 p-4 rounded-xl border bg-card hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="font-medium text-sm">
                        {actionLabels[entry.action] ?? entry.action.replaceAll("_", " ")}
                      </p>
                      <time className="text-xs text-muted-foreground whitespace-nowrap">
                        {entry.createdAtLabel}
                      </time>
                    </div>
                    {entry.details ? (
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {entry.details}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ChangePasswordDialog
        open={passwordDialogOpen}
        onClose={() => setPasswordDialogOpen(false)}
        onSuccess={(message) => {
          setPasswordDialogOpen(false)
          setLastChanged(new Date().toISOString())
          router.refresh()
          toast.success("Password updated", { description: message ?? "Password changed successfully." })
        }}
      />

      <BackupInstructionsDialog open={backupDialogOpen} onClose={() => setBackupDialogOpen(false)} />
    </>
  )
}
