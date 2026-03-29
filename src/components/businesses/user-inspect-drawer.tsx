"use client"

import * as React from "react"
import {
  Mail,
  Phone,
  MapPin,
  Hash,
  CreditCard,
  Calendar,
  Clock,
  Briefcase,
  Shield,
  Loader2,
} from "lucide-react"
import { PageLoader } from "@/components/ui/page-loader"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

interface UserInspectData {
  id: string
  name: string
  email: string
  phone?: string | null
  role: string
  job_title?: string | null
  job_title_name?: string | null
  address_line?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country?: string | null
  identification_number?: string | null
  bank_account?: string | null
  created_at?: string | null
  status?: string | null
}

interface AuditLog {
  id: string
  action: string
  details: string
  created_at: string
}

interface UserInspectDrawerProps {
  user: { id: string; name: string; email: string; role: string; job_title?: string | null; profile_image?: string | null; thumbnail_path?: string | null } | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

const formatAction = (action: string) => {
  return action.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())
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

export function UserInspectDrawer({ user, open, onOpenChange }: UserInspectDrawerProps) {
  const [userDetails, setUserDetails] = React.useState<UserInspectData | null>(null)
  const [recentLogs, setRecentLogs] = React.useState<AuditLog[]>([])
  const [loading, setLoading] = React.useState(false)

  React.useEffect(() => {
    if (open && user) {
      setLoading(true)
      Promise.all([
        fetch(`/api/users/${user.id}/recent-logs?limit=5`).then(res => res.json()).catch(() => []),
      ])
        .then(([logs]) => {
          // Use the data we already have from the team member + enrich with logs
          setUserDetails({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            job_title_name: user.job_title || null,
          })
          setRecentLogs(Array.isArray(logs) ? logs : [])
        })
        .catch(console.error)
        .finally(() => setLoading(false))
    } else {
      setUserDetails(null)
      setRecentLogs([])
    }
  }, [open, user])

  if (!user) return null

  const initials = user.name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()

  const roleColor = {
    owner: "bg-amber-500/10 text-amber-600 border-amber-500/20",
    admin: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    employee: "bg-green-500/10 text-green-600 border-green-500/20",
  }[user.role] || "bg-muted text-muted-foreground"

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-md w-full p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-4">
            <Avatar className="size-14">
              {(user.thumbnail_path || user.profile_image) && (
                <AvatarImage src={user.thumbnail_path || user.profile_image!} alt={user.name} />
              )}
              <AvatarFallback className="text-lg font-semibold">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-lg font-semibold truncate">{user.name}</SheetTitle>
              <p className="text-sm text-muted-foreground truncate">{user.email}</p>
              <div className="flex items-center gap-2 mt-1.5">
                <Badge variant="outline" className={`text-xs capitalize ${roleColor}`}>
                  <Shield className="size-3 mr-1" />
                  {user.role}
                </Badge>
                {user.job_title && (
                  <Badge variant="secondary" className="text-xs">
                    <Briefcase className="size-3 mr-1" />
                    {user.job_title}
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <PageLoader message="Loading user details..." />
          ) : (
            <div className="p-6 space-y-6">
              {/* Contact Information */}
              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">Contact Information</h3>
                <div className="grid gap-3">
                  <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                    <Mail className="size-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">Email</p>
                      <p className="text-sm font-medium truncate">{user.email}</p>
                    </div>
                  </div>
                  {userDetails?.phone && (
                    <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                      <Phone className="size-4 text-muted-foreground shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Phone</p>
                        <p className="text-sm font-medium">{userDetails.phone}</p>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              <Separator />

              {/* Role & Profession */}
              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">Role & Profession</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg border bg-muted/30">
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Shield className="size-3" />
                      Role
                    </p>
                    <p className="text-sm font-medium capitalize mt-1">{user.role}</p>
                  </div>
                  <div className="p-3 rounded-lg border bg-muted/30">
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <Briefcase className="size-3" />
                      Profession
                    </p>
                    <p className="text-sm font-medium mt-1">{user.job_title || "—"}</p>
                  </div>
                </div>
              </section>

              <Separator />

              {/* Recent Activity */}
              <section className="space-y-3">
                <h3 className="text-sm font-medium text-foreground flex items-center gap-2">
                  <Clock className="size-4" />
                  Recent Activity
                  {recentLogs.length > 0 && (
                    <span className="text-xs font-normal text-muted-foreground">({recentLogs.length})</span>
                  )}
                </h3>
                {recentLogs.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No recent activity.</p>
                ) : (
                  <div className="space-y-2">
                    {recentLogs.map((log) => {
                      const { date, time } = formatDateTime(log.created_at)
                      return (
                        <div key={log.id} className="p-3 rounded-lg border bg-muted/30 text-xs">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <p className="font-medium text-sm">{formatAction(log.action)}</p>
                            <time className="text-muted-foreground whitespace-nowrap flex items-center gap-1">
                              <Clock className="size-3" />
                              {date} {time}
                            </time>
                          </div>
                          {log.details && (
                            <p className="text-muted-foreground leading-relaxed">{log.details}</p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>

        <div className="border-t p-4 flex justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
