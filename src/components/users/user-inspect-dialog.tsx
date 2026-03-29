"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Phone, Mail, MapPin, Calendar, Building2, CreditCard, Loader2, Hash, ExternalLink } from "lucide-react"
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import { PageLoader } from "@/components/ui/page-loader"
import { Button } from "@/components/ui/button"
import Link from "next/link"

export interface InspectUserData {
  name: string
  email?: string | null
  image?: string | null
  userId?: string | null
}

interface UserInspectDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: InspectUserData | null
}

interface FullUserData {
  id: string
  name: string
  email: string
  phone: string | null
  profile_image: string | null
  thumbnail_path: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string | null
  identification_number: string | null
  bank_account: string | null
  created_at: string
  suspended_at: string | null
  role: string | null
  job_title_name: string | null
  business_name: string | null
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function roleBadge(role: string | null) {
  switch (role) {
    case "owner":
      return <Badge className="bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-800">Owner</Badge>
    case "admin":
      return <Badge className="bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800">Admin</Badge>
    case "employee":
      return <Badge className="bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-700">Employee</Badge>
    default:
      return <Badge variant="outline">{role || "—"}</Badge>
  }
}

export function UserInspectDialog({ open, onOpenChange, user }: UserInspectDialogProps) {
  const [fullData, setFullData] = React.useState<FullUserData | null>(null)
  const [loading, setLoading] = React.useState(false)

  React.useEffect(() => {
    if (!open || !user?.userId) {
      setFullData(null)
      return
    }
    setLoading(true)
    fetch(`/api/users/${user.userId}`)
      .then(r => r.json())
      .then(d => { if (d.user) setFullData(d.user) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [open, user?.userId])

  if (!user) return null

  const data = fullData
  const avatarSrc = data?.thumbnail_path || data?.profile_image || user.image

  const locationParts = [data?.city, data?.country].filter(Boolean)
  const locationStr = locationParts.length > 0 ? locationParts.join(", ") : null

  const addressParts = [data?.address_line, data?.city, data?.postal_code, data?.country].filter(Boolean)
  const addressStr = addressParts.length > 0 ? addressParts.join(", ") : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="sr-only">User Details</DialogTitle>
        </DialogHeader>

        {loading ? (
          <PageLoader message="Loading user details..." />
        ) : (
          <div className="space-y-5">
            {/* Personal Detail */}
            <div>
              <h4 className="text-sm font-semibold mb-3">Personal Detail</h4>
              <div className="flex items-start gap-3">
                <Avatar className="size-14">
                  {avatarSrc && <AvatarImage src={avatarSrc} alt={user.name} />}
                  <AvatarFallback className="text-lg font-semibold bg-primary/10 text-primary">
                    {getInitials(data?.name || user.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-semibold text-base">{data?.name || user.name}</p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {data?.phone && (
                      <span className="flex items-center gap-1"><Phone className="size-3.5" /> {data.phone}</span>
                    )}
                    <span className="flex items-center gap-1"><Mail className="size-3.5" /> {data?.email || user.email}</span>
                  </div>
                </div>
              </div>
              {data && (
                <div className="flex items-center gap-6 mt-3">
                  <div>
                    <p className="text-xs text-muted-foreground mb-0.5">Role</p>
                    {roleBadge(data.role)}
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-0.5">Status</p>
                    <div className="flex items-center gap-1.5">
                      <span className={cn("size-2 rounded-full", data.suspended_at ? "bg-red-500" : "bg-green-500")} />
                      <span className={cn("text-sm font-medium", data.suspended_at ? "text-red-700 dark:text-red-400" : "text-green-700 dark:text-green-400")}>
                        {data.suspended_at ? "Suspended" : "Active"}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {data && (locationStr || data.created_at || addressStr) && (
              <>
                <Separator />
                <div>
                  <h4 className="text-sm font-semibold mb-3">Account Information</h4>
                  <div className="grid grid-cols-2 gap-3">
                    {locationStr && (
                      <div>
                        <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="size-3" /> Location</p>
                        <p className="text-sm font-medium mt-0.5">{locationStr}</p>
                      </div>
                    )}
                    {data.created_at && (
                      <div>
                        <p className="text-xs text-muted-foreground flex items-center gap-1"><Calendar className="size-3" /> Member Since</p>
                        <p className="text-sm font-medium mt-0.5">{format(new Date(data.created_at), "d MMMM yyyy")}</p>
                      </div>
                    )}
                  </div>
                  {addressStr && (
                    <div className="mt-3">
                      <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="size-3" /> Address</p>
                      <p className="text-sm font-medium mt-0.5">{addressStr}</p>
                    </div>
                  )}
                </div>
              </>
            )}

            {data && (data.identification_number || data.bank_account) && (
              <>
                <Separator />
                <div>
                  <h4 className="text-sm font-semibold mb-3">Business Information</h4>
                  <div className="grid grid-cols-2 gap-3">
                    {data.identification_number && (
                      <div>
                        <p className="text-xs text-muted-foreground flex items-center gap-1"><Hash className="size-3" /> Tax ID / IČO</p>
                        <p className="text-sm font-medium mt-0.5">{data.identification_number}</p>
                      </div>
                    )}
                    {data.bank_account && (
                      <div>
                        <p className="text-xs text-muted-foreground flex items-center gap-1"><CreditCard className="size-3" /> Bank Account</p>
                        <p className="text-sm font-medium mt-0.5">{data.bank_account}</p>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* Quick Actions */}
            {data && user.userId && (
              <>
                <Separator />
                <div>
                  <h4 className="text-sm font-semibold mb-2">Quick Actions</h4>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" asChild onClick={() => onOpenChange(false)}>
                      <Link href={`/users/${user.userId}`}>
                        <ExternalLink className="size-3.5 mr-1.5" />
                        View User Detail Page
                      </Link>
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
