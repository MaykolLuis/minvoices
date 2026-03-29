"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import {
  Briefcase,
  Building2,
  Camera,
  ExternalLink,
  Eye,
  KeyRound,
  PauseIcon,
  Pencil,
  PlayIcon,
  ScrollText,
  Shield,
  User,
} from "lucide-react"
import { UserEditDrawer } from "@/components/users/user-edit-drawer"
import { UserAvatarDialog } from "@/components/users/user-avatar-dialog"
import { UserRoleDialog } from "@/components/users/user-role-dialog"
import { UserProfessionDialog } from "@/components/users/user-profession-dialog"
import { UserSuspendDialog } from "@/components/users/user-suspend-dialog"
import { UserPasswordDialog } from "@/components/users/user-password-dialog"
import { UserInviteDialog } from "@/components/users/user-invite-dialog"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"

interface UserData {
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
  job_title_id?: string | null
  business_name: string | null
}

interface InvoiceData {
  id: string
  invoice_number: string
  total_amount: number
  currency_code: string | null
  created_at: string
  status_name: string | null
}

interface UserDetailActionsProps {
  user: UserData
  currentUserId: string
  currentUserRole: string
}

interface UserDetailInvoicesProps {
  recentInvoices: InvoiceData[]
}

function formatMoney(amount: number, currencyCode?: string | null) {
  return `${currencyCode || "USD"} ${Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function UserDetailActions({
  user,
  currentUserId,
  currentUserRole,
}: UserDetailActionsProps) {
  const router = useRouter()

  // Role-based access
  const isCurrentUserOwner = currentUserRole === "owner"
  const isCurrentUserAdmin = currentUserRole === "admin"
  const isTargetOwner = user.role === "owner"
  const isTargetAdmin = user.role === "admin"
  const isSelf = user.id === currentUserId
  const canManageUser = isCurrentUserOwner || (isCurrentUserAdmin && (!isTargetAdmin || isSelf))

  // Dialog state
  const [isEditDrawerOpen, setIsEditDrawerOpen] = React.useState(false)
  const [isAvatarDialogOpen, setIsAvatarDialogOpen] = React.useState(false)
  const [isRoleDialogOpen, setIsRoleDialogOpen] = React.useState(false)
  const [isProfessionDialogOpen, setIsProfessionDialogOpen] = React.useState(false)
  const [isSuspendDialogOpen, setIsSuspendDialogOpen] = React.useState(false)
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = React.useState(false)
  const [isInviteDialogOpen, setIsInviteDialogOpen] = React.useState(false)

  const handleSuccess = () => {
    router.refresh()
  }

  const handleFeedback = (feedback: { type: "success" | "error"; title: string; description: string }) => {
    if (feedback.type === "success") {
      toast.success(feedback.title, { description: feedback.description })
    } else {
      toast.error(feedback.title, { description: feedback.description })
    }
  }

  const userDataForEdit = {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    jobTitle: user.job_title_name,
    role: user.role,
    address_line: user.address_line,
    city: user.city,
    state: user.state,
    postal_code: user.postal_code,
    country: user.country,
    identification_number: user.identification_number,
    bank_account: user.bank_account,
    profile_image: user.profile_image,
    thumbnail_path: user.thumbnail_path,
  }

  const isSuspended = Boolean(user.suspended_at)

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2">
          <Button variant="outline" asChild className="justify-start">
            <Link href={`/users?q=${encodeURIComponent(user.email || user.name)}`}>
              <User className="mr-2 size-4" />
              Open in User Management
            </Link>
          </Button>
          {canManageUser && (
            <Button variant="outline" className="justify-start" onClick={() => setIsEditDrawerOpen(true)}>
              <Pencil className="mr-2 size-4" />
              Edit User
            </Button>
          )}
          {canManageUser && (
            <Button variant="outline" className="justify-start" onClick={() => setIsAvatarDialogOpen(true)}>
              <Camera className="mr-2 size-4" />
              Change Avatar
            </Button>
          )}
          {canManageUser && (
            <Button variant="outline" className="justify-start" onClick={() => setIsRoleDialogOpen(true)}>
              <Shield className="mr-2 size-4" />
              Manage Role
            </Button>
          )}
          {canManageUser && (
            <Button variant="outline" className="justify-start" onClick={() => setIsProfessionDialogOpen(true)}>
              <Briefcase className="mr-2 size-4" />
              Manage Profession
            </Button>
          )}
          {canManageUser && !isTargetOwner && (
            <Button variant="outline" className="justify-start" onClick={() => setIsPasswordDialogOpen(true)}>
              <KeyRound className="mr-2 size-4" />
              Manage Password
            </Button>
          )}
          {canManageUser && (
            <Button variant="outline" className="justify-start" onClick={() => setIsInviteDialogOpen(true)}>
              <Building2 className="mr-2 size-4" />
              Invite to Business
            </Button>
          )}
          <Button variant="outline" asChild className="justify-start">
            <Link href={`/logs?q=${encodeURIComponent(user.name)}`}>
              <ScrollText className="mr-2 size-4" />
              View User Logs
            </Link>
          </Button>
          <Button variant="outline" asChild className="justify-start">
            <Link href={`/invoices?createdById=${encodeURIComponent(user.id)}`}>
              <ExternalLink className="mr-2 size-4" />
              View User Invoices
            </Link>
          </Button>
          {canManageUser && !isTargetOwner && (
            <Button
              variant="outline"
              className="justify-start"
              onClick={() => setIsSuspendDialogOpen(true)}
            >
              {isSuspended ? (
                <>
                  <PlayIcon className="mr-2 size-4" />
                  Activate User
                </>
              ) : (
                <>
                  <PauseIcon className="mr-2 size-4" />
                  Suspend User
                </>
              )}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* All dialogs */}
      <UserEditDrawer
        open={isEditDrawerOpen}
        onOpenChange={setIsEditDrawerOpen}
        user={userDataForEdit}
        onSuccess={handleSuccess}
      />

      <UserAvatarDialog
        open={isAvatarDialogOpen}
        onOpenChange={setIsAvatarDialogOpen}
        user={{ id: user.id, name: user.name, profile_image: user.profile_image }}
        onSuccess={handleSuccess}
      />

      <UserRoleDialog
        open={isRoleDialogOpen}
        onOpenChange={setIsRoleDialogOpen}
        user={{ id: user.id, name: user.name, role: user.role }}
        currentUserRole={currentUserRole}
        onSuccess={handleSuccess}
      />

      <UserProfessionDialog
        open={isProfessionDialogOpen}
        onOpenChange={setIsProfessionDialogOpen}
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          job_title_name: user.job_title_name,
          job_title_id: user.job_title_id,
        }}
        onSuccess={handleSuccess}
      />

      <UserSuspendDialog
        open={isSuspendDialogOpen}
        onOpenChange={setIsSuspendDialogOpen}
        user={{ id: user.id, name: user.name, suspended_at: user.suspended_at }}
        onSuccess={handleSuccess}
      />

      <UserPasswordDialog
        open={isPasswordDialogOpen}
        onOpenChange={setIsPasswordDialogOpen}
        userId={user.id}
        userName={user.name}
        onSuccess={handleSuccess}
        onFeedback={handleFeedback}
      />

      <UserInviteDialog
        open={isInviteDialogOpen}
        onOpenChange={setIsInviteDialogOpen}
        userId={user.id}
        userName={user.name}
        currentUserRole={currentUserRole}
        onSuccess={handleSuccess}
        onFeedback={handleFeedback}
      />
    </>
  )
}

export function UserDetailInvoices({ recentInvoices }: UserDetailInvoicesProps) {
  const router = useRouter()
  const [previewInvoiceId, setPreviewInvoiceId] = React.useState<string | null>(null)

  if (recentInvoices.length === 0) {
    return <p className="text-sm text-muted-foreground">No invoices created by this user yet.</p>
  }

  return (
    <>
      <div className="space-y-2">
        {recentInvoices.map((invoice) => (
          <div
            key={invoice.id}
            className="flex items-center justify-between gap-3 rounded-lg border p-3"
          >
            <div className="space-y-1 min-w-0">
              <p className="text-sm font-medium truncate">{invoice.invoice_number}</p>
              <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <span className="size-1.5 rounded-full bg-blue-500" />
                  {invoice.status_name || "Draft"}
                </span>
                <span>· {new Date(invoice.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-sm font-semibold">{formatMoney(invoice.total_amount, invoice.currency_code)}</span>
              <Button
                variant="ghost"
                size="icon"
                className="size-8"
                onClick={() => setPreviewInvoiceId(invoice.id)}
              >
                <Eye className="size-4 text-muted-foreground" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <InvoicePreviewDrawer
        open={!!previewInvoiceId}
        onOpenChange={(open) => !open && setPreviewInvoiceId(null)}
        invoiceId={previewInvoiceId}
        onEdit={(id) => router.push(`/invoices/${id}/edit`)}
        onDownloadPdf={(id) => {
          setPreviewInvoiceId(null)
          router.push(`/invoices/${id}`)
        }}
      />
    </>
  )
}
