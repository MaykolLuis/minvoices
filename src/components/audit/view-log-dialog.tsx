"use client"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { RoleBadge } from "@/components/ui/role-badge"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  User,
  Clock,
  Activity,
  FileText,
  Globe,
  Monitor,
} from "lucide-react"

function formatLogDetails(details: string, action: string): string {
  if (!details.startsWith("{") && !details.startsWith("[")) return details
  try {
    const obj = JSON.parse(details)
    if (action === "inventory_receipt_created") {
      const parts = [`Shipment ${obj.receipt_number || ""} received at ${obj.location || ""}`]
      if (obj.items) parts.push(`${obj.items} product${obj.items !== 1 ? "s" : ""}, ${obj.total_quantity || 0} units`)
      if (obj.supplier) parts.push(`from ${obj.supplier}`)
      if (obj.reference) parts.push(`(ref: ${obj.reference})`)
      return parts.join(" — ")
    }
    if (action === "inventory_receipt_deleted") {
      return `Deleted shipment ${obj.receipt_number || ""} at ${obj.location || ""} — ${obj.total_items || 0} product${(obj.total_items || 0) !== 1 ? "s" : ""}, ${obj.total_quantity || 0} units reversed`
    }
    if (action === "inventory_receipt_archived") {
      return `Archived shipment ${obj.receipt_number || ""}`
    }
    if (action === "inventory_receipt_unarchived") {
      return `Unarchived shipment ${obj.receipt_number || ""}`
    }
    // Generic fallback: show key-value pairs
    return Object.entries(obj)
      .filter(([, v]) => v != null && v !== "")
      .map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`)
      .join(", ")
  } catch {
    return details
  }
}

type AuditEntry = {
  id: string
  user_name: string
  user_email: string
  user_role: string
  action: string
  details?: string | null
  created_at: string
  ip_address?: string | null
  user_agent?: string | null
  user_profile_image?: string | null
  user_thumbnail?: string | null
}

type ViewLogDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  log: AuditEntry | null
  formatAction: (action: string) => string
}

export function ViewLogDialog({ open, onOpenChange, log, formatAction }: ViewLogDialogProps) {
  if (!log) return null

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "full",
      timeStyle: "medium",
    }).format(new Date(value))

  const parseUserAgent = (ua: string | null | undefined) => {
    if (!ua) return null
    
    // Simple parsing for common browsers
    let browser = "Unknown Browser"
    let os = "Unknown OS"
    
    if (ua.includes("Firefox")) browser = "Firefox"
    else if (ua.includes("Edg")) browser = "Microsoft Edge"
    else if (ua.includes("Chrome")) browser = "Chrome"
    else if (ua.includes("Safari")) browser = "Safari"
    else if (ua.includes("Opera") || ua.includes("OPR")) browser = "Opera"
    
    if (ua.includes("Windows NT 10")) os = "Windows 10/11"
    else if (ua.includes("Windows NT")) os = "Windows"
    else if (ua.includes("Mac OS X")) os = "macOS"
    else if (ua.includes("Linux")) os = "Linux"
    else if (ua.includes("Android")) os = "Android"
    else if (ua.includes("iOS") || ua.includes("iPhone") || ua.includes("iPad")) os = "iOS"
    
    return { browser, os, raw: ua }
  }

  const userAgentInfo = parseUserAgent(log.user_agent)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden">
        <DialogHeader className="shrink-0 p-6 pb-4">
          <DialogTitle className="flex items-center gap-2">
            <Activity className="size-5 text-primary" />
            Log Details
          </DialogTitle>
          <DialogDescription>
            Detailed information about this audit log entry
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] px-6">
          <div className="space-y-6 py-4">
          {/* Actor Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <User className="size-4" />
              Actor
            </div>
            <div className="flex items-center gap-4 p-4 rounded-lg bg-muted/50 border">
              <Avatar className="size-12">
                {(log.user_thumbnail || log.user_profile_image) && (
                  <AvatarImage src={log.user_thumbnail || log.user_profile_image!} alt={log.user_name} />
                )}
                <AvatarFallback className="text-sm font-medium">
                  {getInitials(log.user_name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-foreground">{log.user_name}</p>
                <p className="text-sm text-muted-foreground truncate">{log.user_email}</p>
              </div>
              <RoleBadge role={log.user_role} />
            </div>
          </div>

          <Separator />

          {/* Action Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Activity className="size-4" />
              Action
            </div>
            <div className="p-4 rounded-lg bg-muted/50 border">
              <p className="font-semibold text-foreground">{formatAction(log.action)}</p>
              <p className="text-xs text-muted-foreground mt-1 font-mono">{log.action}</p>
            </div>
          </div>

          {/* Details Section */}
          {log.details && (
            <>
              <Separator />
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <FileText className="size-4" />
                  Details
                </div>
                <div className="p-4 rounded-lg bg-muted/50 border">
                  <p className="text-foreground whitespace-pre-wrap">{formatLogDetails(log.details, log.action)}</p>
                </div>
              </div>
            </>
          )}

          <Separator />

          {/* Timestamp Section */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Clock className="size-4" />
              Timestamp
            </div>
            <div className="p-4 rounded-lg bg-muted/50 border">
              <p className="font-medium text-foreground">{formatDate(log.created_at)}</p>
            </div>
          </div>

          {/* Technical Details Section */}
          {(log.ip_address || log.user_agent) && (
            <>
              <Separator />
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <Monitor className="size-4" />
                  Technical Details
                </div>
                <div className="p-4 rounded-lg bg-muted/50 border space-y-3">
                  {log.ip_address && (
                    <div className="flex items-start gap-3">
                      <Globe className="size-4 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="text-xs text-muted-foreground">IP Address</p>
                        <p className="font-mono text-sm text-foreground">
                          {log.ip_address === "::1" ? "localhost (::1)" : log.ip_address}
                        </p>
                      </div>
                    </div>
                  )}
                  {userAgentInfo && (
                    <div className="flex items-start gap-3">
                      <Monitor className="size-4 text-muted-foreground mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-muted-foreground">Browser / Device</p>
                        <p className="text-sm text-foreground">
                          {userAgentInfo.browser} on {userAgentInfo.os}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1 font-mono break-all">
                          {userAgentInfo.raw}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
          </div>
        </ScrollArea>

        <div className="flex justify-end shrink-0 p-6 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
