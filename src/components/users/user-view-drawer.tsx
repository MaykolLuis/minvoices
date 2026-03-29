"use client"

import * as React from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { RoleBadge } from "@/components/ui/role-badge"
import { StatusBadge } from "@/components/ui/status-badge"
import {
  Mail,
  Phone,
  MapPin,
  Calendar,
  Building2,
  CreditCard,
  FileText,
  Clock,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

interface UserViewDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: {
    id: string
    name: string
    email: string
    phone?: string | null
    jobTitle?: string | null
    location: string
    role: string
    status: "Active" | "Inactive"
    suspended_at?: string | null
    created_at?: string | null
    address_line?: string | null
    city?: string | null
    state?: string | null
    postal_code?: string | null
    country?: string | null
    identification_number?: string | null
    bank_account?: string | null
    profile_image?: string | null
    thumbnail_path?: string | null
  } | null
  onEditClick?: () => void
  canEdit?: boolean
}

export function UserViewDrawer({ open, onOpenChange, user, onEditClick, canEdit = true }: UserViewDrawerProps) {
  const [recentLogs, setRecentLogs] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(false)

  React.useEffect(() => {
    if (user && open) {
      fetchRecentLogs(user.id)
    }
  }, [user, open])

  const fetchRecentLogs = async (userId: string) => {
    setLoading(true)
    try {
      const response = await fetch(`/api/users/${userId}/recent-logs?limit=5`)
      if (response.ok) {
        const logs = await response.json()
        setRecentLogs(logs)
      }
    } catch (error) {
      console.error("Failed to fetch recent logs:", error)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })
  }

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString)
    return {
      date: date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
      time: date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    }
  }

  const formatAction = (action: string) => {
    return action.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())
  }

  if (!user) return null

  const fullAddress = [user.address_line, user.city, user.state, user.postal_code, user.country]
    .filter(Boolean)
    .join(", ")

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <SheetTitle className="text-lg font-semibold">User Details</SheetTitle>
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                #{user.id.slice(0, 8)}
              </span>
            </div>
           
          </div>
          <SheetDescription className="sr-only">
            View details for {user.name}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">
            <section className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Personal Detail</h3>
              <div className="flex gap-4">
                <Avatar className="size-14 shrink-0">
                  {(user.thumbnail_path || user.profile_image) && (
                    <AvatarImage src={user.thumbnail_path || user.profile_image!} alt={user.name} />
                  )}
                  <AvatarFallback className="text-xl font-semibold">
                    {user.name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)}
                  </AvatarFallback>
                </Avatar>
                <div className="space-y-1 min-w-0">
                  <h4 className="text-base font-semibold truncate">{user.name}</h4>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5" />
                      {user.phone || "No phone"}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5" />
                      {user.email}
                    </span>
                  </div>
                </div>
              </div>

              {user.jobTitle && (
                <div className="bg-muted/50 rounded-lg p-3 border">
                  <span className="text-xs text-muted-foreground block mb-1">Profession</span>
                  <p className="text-sm font-medium">{user.jobTitle}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground">Role</span>
                  <div>
                    <RoleBadge role={user.role} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground">Status</span>
                  <div>
                    <StatusBadge status={user.status} />
                  </div>
                </div>
              </div>
            </section>

            <Separator />

            <section className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Account Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <MapPin className="h-3 w-3" />
                    Location
                  </span>
                  <p className="text-sm font-medium">{user.location || "—"}</p>
                </div>
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Calendar className="h-3 w-3" />
                    Member Since
                  </span>
                  <p className="text-sm font-medium">
                    {user.created_at ? formatDate(user.created_at) : "—"}
                  </p>
                </div>
              </div>

              {fullAddress && (
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Building2 className="h-3 w-3" />
                    Address
                  </span>
                  <p className="text-sm font-medium">{fullAddress}</p>
                </div>
              )}
            </section>

            {(user.identification_number || user.bank_account) && (
              <>
                <Separator />
                <section className="space-y-4">
                  <h3 className="text-sm font-medium text-foreground">Business Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    {user.identification_number && (
                      <div className="space-y-1.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <FileText className="h-3 w-3" />
                          Tax ID / IČO
                        </span>
                        <p className="text-sm font-medium font-mono">{user.identification_number}</p>
                      </div>
                    )}
                    {user.bank_account && (
                      <div className="space-y-1.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <CreditCard className="h-3 w-3" />
                          Bank Account
                        </span>
                        <p className="text-sm font-medium font-mono">{user.bank_account}</p>
                      </div>
                    )}
                  </div>
                </section>
              </>
            )}

            <Separator />

            <section className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Activity History</h3>
              <div className="space-y-3">
                {loading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  </div>
                ) : recentLogs.length > 0 ? (
                  recentLogs.map((log) => {
                    const { date, time } = formatDateTime(log.created_at)
                    return (
                      <div key={log.id} className="relative pl-6 pb-4 last:pb-0">
                        <div className="absolute left-0 top-1.5 h-full w-px bg-border" />
                        <div className="absolute left-[-3px] top-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium">{formatAction(log.action)}</span>
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {date} {time}
                            </span>
                          </div>
                          {log.details && (
                            <p className="text-xs text-muted-foreground">{log.details}</p>
                          )}
                        </div>
                      </div>
                    )
                  })
                ) : (
                  <div className="text-center py-8 text-sm text-muted-foreground">
                    No activity recorded
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>

        <div className="border-t p-4 flex items-center justify-end gap-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {canEdit && (
            <Button onClick={() => {
              onOpenChange(false)
              onEditClick?.()
            }}>
              Edit User
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
