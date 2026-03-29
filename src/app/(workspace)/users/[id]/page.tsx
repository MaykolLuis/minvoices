import { notFound } from "next/navigation"
import { format } from "date-fns"
import Link from "next/link"
import { SmartBackButton } from "@/components/ui/smart-back-button"
import { PageHeader } from "@/components/page-header"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { requireUser, getActiveBusinessId } from "@/lib/auth"
import { db } from "@/lib/db"
import { ArrowLeft, Building2, Calendar, CreditCard, Hash, Mail, MapPin, Phone, ScrollText, Shield, User } from "lucide-react"
import { UserDetailActions, UserDetailInvoices } from "@/components/users/user-detail-actions"

type UserDetail = {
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
  role: string
  job_title_name: string | null
  job_title_id: string | null
  business_name: string | null
}

type UserActivity = {
  id: string
  action: string
  details: string | null
  created_at: string
}

type UserInvoice = {
  id: string
  invoice_number: string
  total_amount: number
  currency_code: string | null
  created_at: string
  status_name: string | null
}

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function RolePill({ role }: { role: string }) {
  if (role === "owner") return <Badge className="bg-amber-100 text-amber-800 border-amber-200">Owner</Badge>
  if (role === "admin") return <Badge className="bg-sky-100 text-sky-800 border-sky-200">Admin</Badge>
  if (role === "employee") return <Badge className="bg-slate-100 text-slate-800 border-slate-200">Employee</Badge>
  return <Badge variant="outline">{role}</Badge>
}

function formatActionLabel(action: string) {
  return action.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

export default async function UserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const [{ id }, currentUser, activeBusinessId] = await Promise.all([
    params,
    requireUser(),
    getActiveBusinessId(),
  ])

  const businessId = activeBusinessId || currentUser.businesses[0]?.id
  if (!businessId) notFound()

  const user = db
    .prepare(
      `
      SELECT u.id, u.name, u.email, u.phone, u.profile_image, u.thumbnail_path,
             u.address_line, u.city, u.state, u.postal_code, u.country,
             u.identification_number, u.bank_account, u.created_at, u.suspended_at,
             ub.role, jt.name as job_title_name, u.job_title_id, b.name as business_name
      FROM users u
      INNER JOIN user_businesses ub ON ub.user_id = u.id AND ub.business_id = ?
      LEFT JOIN job_titles jt ON jt.id = u.job_title_id
      LEFT JOIN businesses b ON b.id = ?
      WHERE u.id = ?
      LIMIT 1
    `,
    )
    .get(businessId, businessId, id) as UserDetail | undefined

  if (!user) notFound()

  const avatarSrc = user.thumbnail_path || user.profile_image || null
  const address = [user.address_line, user.city, user.state, user.postal_code, user.country]
    .filter(Boolean)
    .join(", ")

  const recentActivity = db.prepare(`
    SELECT id, action, details, created_at
    FROM audit_logs
    WHERE user_id = ? AND (business_id = ? OR business_id IS NULL)
    ORDER BY datetime(created_at) DESC
    LIMIT 6
  `).all(user.id, businessId) as UserActivity[]

  const recentInvoices = db.prepare(`
    SELECT i.id, i.invoice_number, i.total_amount, i.currency_code, i.created_at, s.name as status_name
    FROM invoices i
    LEFT JOIN invoice_status s ON s.id = i.status_id
    WHERE i.business_id = ? AND i.created_by = ?
    ORDER BY datetime(i.created_at) DESC
    LIMIT 5
  `).all(businessId, user.id) as UserInvoice[]

  const activityCount = (db.prepare(`
    SELECT COUNT(*) as count
    FROM audit_logs
    WHERE user_id = ? AND (business_id = ? OR business_id IS NULL)
  `).get(user.id, businessId) as { count: number }).count

  const invoiceCount = (db.prepare(`
    SELECT COUNT(*) as count
    FROM invoices
    WHERE business_id = ? AND created_by = ?
  `).get(businessId, user.id) as { count: number }).count

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Workspace" },
          { label: "User Management", href: "/users" },
          { label: user.name },
        ]}
      />

      <section className="space-y-6 p-6">
        <SmartBackButton fallbackHref="/users" label="Back to User Management" />

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">User details</h1>
            <p className="text-sm text-muted-foreground">
              Review profile information, recent activity, and invoices created by this user.
            </p>
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-1">
            <Card>
              <CardContent className="pt-6 space-y-5">
                <div className="flex flex-col items-center text-center">
                  <Avatar className="size-20 rounded-2xl">
                    {avatarSrc && <AvatarImage src={avatarSrc} alt={user.name} />}
                    <AvatarFallback className="rounded-2xl text-lg font-semibold bg-primary/10 text-primary">
                      {initials(user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <h1 className="mt-3 text-xl font-semibold text-foreground">{user.name}</h1>
                  <p className="text-sm text-muted-foreground">{user.job_title_name || "Team Member"}</p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border p-3 text-center">
                    <p className="text-lg font-semibold">{activityCount}</p>
                    <p className="text-xs text-muted-foreground">Activity Logs</p>
                  </div>
                  <div className="rounded-lg border p-3 text-center">
                    <p className="text-lg font-semibold">{invoiceCount}</p>
                    <p className="text-xs text-muted-foreground">Invoices</p>
                  </div>
                </div>

                <Separator />

                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-2">
                    <Mail className="size-4 text-muted-foreground shrink-0" />
                    <span className="truncate">{user.email || "—"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="size-4 text-muted-foreground shrink-0" />
                    <span>{user.phone || "—"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Shield className="size-4 text-muted-foreground shrink-0" />
                    <RolePill role={user.role} />
                    {user.suspended_at ? (
                      <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 text-xs">Suspended</Badge>
                    ) : (
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs">Active</Badge>
                    )}
                  </div>
                  {(user.city || user.country) && (
                    <div className="flex items-center gap-2">
                      <MapPin className="size-4 text-muted-foreground shrink-0" />
                      <span>{[user.city, user.country].filter(Boolean).join(", ")}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <Calendar className="size-4 text-muted-foreground shrink-0" />
                    <span>Since {format(new Date(user.created_at), "d MMMM yyyy")}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <UserDetailActions
              user={user}
              currentUserId={currentUser.id}
              currentUserRole={currentUser.role}
            />

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Account Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground mb-1 inline-flex items-center gap-1"><MapPin className="size-3.5" /> Address</p>
                  <p className="font-medium">{address || "No address added"}</p>
                </div>
                <Separator />
                <div>
                  <p className="text-xs text-muted-foreground mb-1 inline-flex items-center gap-1"><Building2 className="size-3.5" /> Business</p>
                  <p className="font-medium">{user.business_name || "—"}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Business Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground mb-1 inline-flex items-center gap-1"><Hash className="size-3.5" /> Tax ID / IČO</p>
                  <p className="font-medium">{user.identification_number || "—"}</p>
                </div>
                <Separator />
                <div>
                  <p className="text-xs text-muted-foreground mb-1 inline-flex items-center gap-1"><CreditCard className="size-3.5" /> Bank Account</p>
                  <p className="font-medium">{user.bank_account || "—"}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6 xl:col-span-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">Latest Activity</CardTitle>
                  <CardDescription>Recent actions performed by this user.</CardDescription>
                </div>
                <Badge variant="outline" className="gap-1">
                  <ScrollText className="size-3.5" /> {activityCount}
                </Badge>
              </CardHeader>
              <CardContent>
                {recentActivity.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No activity logs found.</p>
                ) : (
                  <div className="overflow-hidden rounded-lg border">
                    <div className="grid grid-cols-12 gap-3 border-b bg-muted/30 px-3 py-2 text-xs font-medium text-muted-foreground">
                      <span className="col-span-3">Action</span>
                      <span className="col-span-7">Details</span>
                      <span className="col-span-2 text-right">Date</span>
                    </div>
                    {recentActivity.map((item) => (
                      <div key={item.id} className="grid grid-cols-12 gap-3 border-b last:border-b-0 px-3 py-3 text-sm">
                        <div className="col-span-3">
                          <Badge variant="outline" className="max-w-full truncate">{formatActionLabel(item.action)}</Badge>
                        </div>
                        <p className="col-span-7 text-muted-foreground line-clamp-2">{item.details || "—"}</p>
                        <p className="col-span-2 text-right text-xs text-muted-foreground whitespace-nowrap">
                          {format(new Date(item.created_at), "dd MMM yyyy, HH:mm")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base">Recent Invoices</CardTitle>
                  <CardDescription>Invoices created by this user.</CardDescription>
                </div>
                <Badge variant="outline" className="inline-flex items-center gap-1">
                  <User className="size-3.5" /> {invoiceCount}
                </Badge>
              </CardHeader>
              <CardContent>
                <UserDetailInvoices recentInvoices={recentInvoices} />
              </CardContent>
            </Card>
          </div>
        </div>
      </section>
    </div>
  )
}
