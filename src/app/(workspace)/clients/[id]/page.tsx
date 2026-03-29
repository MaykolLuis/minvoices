"use client"

import { useState, useEffect, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { SmartBackButton } from "@/components/ui/smart-back-button"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/status-badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  ArrowLeft,
  Loader2,
  MoreHorizontal,
  Pencil,
  Archive,
  RotateCcw,
  Trash2,
  Star,
  StarOff,
  User,
  FileText,
  Ban,
  CheckCircle,
  Activity,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ClientProfileCard } from "@/components/clients/client-details/client-profile-card"
import { ClientContactInfo } from "@/components/clients/client-details/client-contact-info"
import { ClientActivityLog } from "@/components/clients/client-details/client-activity-log"
import { ClientInvoiceHistory } from "@/components/clients/client-details/client-invoice-history"
import { ClientEditDrawer } from "@/components/clients/client-edit-drawer"
import { toast } from "sonner"
import type { Client } from "@/lib/db"

interface ClientTag {
  id: string
  name: string
  color: string
}

interface Tier {
  id: string
  name: string
  discount_percentage: number | null
}

export default function ClientDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useCurrentUser()
  const clientId = params.id as string

  const [client, setClient] = useState<Client | null>(null)
  const [tags, setTags] = useState<ClientTag[]>([])
  const [tier, setTier] = useState<Tier | null>(null)
  const [invoiceStats, setInvoiceStats] = useState<{
    invoiceCount: number
    totalSpent: number
    lastOrderDate: string | null
    currencyCode: string | null
  } | null>(null)
  const [activityCount, setActivityCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [showEditDrawer, setShowEditDrawer] = useState(false)

  const fetchClient = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch(`/api/clients/${clientId}`)

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error("Client not found")
        }
        throw new Error("Failed to fetch client")
      }

      const data = await response.json()
      setClient(data.client)
      setTags(data.tags || [])
      
      // Fetch tier and invoice stats
      const promises: Promise<void>[] = []
      if (data.client?.tier_id) {
        promises.push(
          fetch(`/api/tiers/${data.client.tier_id}`)
            .then(r => r.ok ? r.json() : null)
            .then(d => { if (d) setTier(d.tier) })
        )
      }
      promises.push(
        fetch(`/api/clients/${clientId}/invoice-stats`)
          .then(r => r.ok ? r.json() : null)
          .then(d => { if (d) setInvoiceStats(d) })
      )
      promises.push(
        fetch(`/api/clients/${clientId}/activity?pageSize=1`)
          .then(r => r.ok ? r.json() : null)
          .then(d => { if (d) setActivityCount(d.total || 0) })
      )
      await Promise.all(promises)
    } catch (err) {
      console.error("Failed to fetch client:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch client")
    } finally {
      setLoading(false)
    }
  }, [clientId])

  useEffect(() => {
    if (clientId) {
      fetchClient()
    }
  }, [clientId, fetchClient])

  const canManageClients = user?.role === "owner" || user?.role === "admin"

  const handleDelete = async () => {
    if (!client) return
    try {
      const response = await fetch(`/api/clients/${client.id}`, {
        method: "DELETE",
      })
      if (response.ok) {
        router.push("/clients")
      }
    } catch (err) {
      console.error("Failed to delete client:", err)
    }
    setShowDeleteDialog(false)
  }

  const handleArchive = async () => {
    if (!client) return
    try {
      const action = client.status === "archived" ? "restore" : "archive"
      const response = await fetch(`/api/clients/${client.id}?action=${action}`, {
        method: "DELETE",
      })
      if (response.ok) {
        fetchClient()
        toast.success(action === "archive" ? "Client Archived" : "Client Restored", {
          description: action === "archive" 
            ? "The client has been archived and hidden from active lists."
            : "The client has been restored and is now active.",
        })
      }
    } catch (err) {
      console.error("Failed to archive/restore client:", err)
    }
  }

  const handleToggleFavorite = async () => {
    if (!client) return
    try {
      const response = await fetch(`/api/clients/${client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_favorite: client.is_favorite ? 0 : 1 }),
      })
      if (response.ok) {
        fetchClient()
      }
    } catch (err) {
      console.error("Failed to toggle favorite:", err)
    }
  }

  const handleStatusChange = async (newStatus: "active" | "inactive" | "blocked") => {
    if (!client) return
    try {
      const response = await fetch(`/api/clients/${client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      })
      if (response.ok) {
        fetchClient()
        toast.success("Status Updated", { description: `Client status changed to ${newStatus}.` })
      }
    } catch (err) {
      console.error("Failed to change status:", err)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Platform" },
            { label: "Clients", href: "/clients" },
            { label: "Details" },
          ]}
        />
        <PageLoader message="Loading client..." />
      </div>
    )
  }

  if (error || !client) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Platform" },
            { label: "Clients", href: "/clients" },
            { label: "Details" },
          ]}
        />
        <section className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-4">
            <User className="h-12 w-12 mx-auto text-muted-foreground/50" />
            <div>
              <h2 className="text-lg font-semibold">Client not found</h2>
              <p className="text-sm text-muted-foreground mt-1">
                {error || "The client you're looking for doesn't exist or has been removed."}
              </p>
            </div>
            <SmartBackButton fallbackHref="/clients" label="Back to Clients" variant="outline" />
          </div>
        </section>
      </div>
    )
  }

  const isArchived = client.status === "archived"

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Platform" },
          { label: "Clients", href: "/clients" },
          { label: client.name },
        ]}
      />
      <section className="flex-1 p-6 space-y-6">
        {/* Back Button */}
        <SmartBackButton fallbackHref="/clients" label="Back to Clients" />

        {/* HEADER AREA */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">{client.name}</h1>
              <StatusBadge status={client.status} />
              {client.is_favorite === 1 && (
                <Star className="h-5 w-5 text-amber-500 fill-amber-500" />
              )}
            </div>
            {client.company_name && (
              <p className="text-sm text-muted-foreground">{client.company_name}</p>
            )}
          </div>

          {canManageClients && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2">
                  Actions
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => setShowEditDrawer(true)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit Client
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleToggleFavorite}>
                  {client.is_favorite ? (
                    <>
                      <StarOff className="mr-2 h-4 w-4" />
                      Remove from VIP
                    </>
                  ) : (
                    <>
                      <Star className="mr-2 h-4 w-4" />
                      Mark as VIP
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {client.status !== "active" && (
                  <DropdownMenuItem onClick={() => handleStatusChange("active")}>
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Set Active
                  </DropdownMenuItem>
                )}
                {client.status !== "inactive" && client.status !== "archived" && (
                  <DropdownMenuItem onClick={() => handleStatusChange("inactive")}>
                    <User className="mr-2 h-4 w-4" />
                    Set Inactive
                  </DropdownMenuItem>
                )}
                {client.status !== "blocked" && client.status !== "archived" && (
                  <DropdownMenuItem onClick={() => handleStatusChange("blocked")}>
                    <Ban className="mr-2 h-4 w-4" />
                    Block Client
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => router.push(`/invoices/new?clientId=${client.id}`)}>
                  <FileText className="mr-2 h-4 w-4" />
                  Send Invoice
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleArchive}>
                  {isArchived ? (
                    <>
                      <RotateCcw className="mr-2 h-4 w-4" />
                      Restore
                    </>
                  ) : (
                    <>
                      <Archive className="mr-2 h-4 w-4" />
                      Archive
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => setShowDeleteDialog(true)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* MAIN CONTENT - Responsive Layout */}
        <div className="grid gap-6 grid-cols-1 lg:grid-cols-12">
          {/* LEFT COLUMN - Profile Card (sticky on larger screens) */}
          <div className="lg:col-span-4 xl:col-span-3">
            <div className="lg:sticky lg:top-6 space-y-6">
              <ClientProfileCard 
                client={client} 
                tags={tags}
                tier={tier}
                invoiceStats={invoiceStats}
                onEdit={() => setShowEditDrawer(true)}
              />
            </div>
          </div>

          {/* RIGHT COLUMN - Tabbed Content */}
          <div className="lg:col-span-8 xl:col-span-9">
            <Tabs defaultValue="activity" className="w-full">
              <TabsList className="grid w-full grid-cols-3 mb-6">
                <TabsTrigger value="activity" className="gap-1.5 text-xs sm:text-sm px-2 sm:px-3">
                  <Activity className="h-4 w-4" />
                  <span className="hidden sm:inline">Activity</span>
                  {activityCount > 0 && (
                    <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{activityCount}</Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="invoices" className="gap-1.5 text-xs sm:text-sm px-2 sm:px-3">
                  <FileText className="h-4 w-4" />
                  <span className="hidden sm:inline">Invoices</span>
                  {invoiceStats && invoiceStats.invoiceCount > 0 && (
                    <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{invoiceStats.invoiceCount}</Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="contact" className="gap-1.5 text-xs sm:text-sm px-2 sm:px-3">
                  <User className="h-4 w-4" />
                  <span className="hidden sm:inline">Contact</span>
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="activity" className="mt-0">
                <ClientActivityLog clientId={client.id} />
              </TabsContent>
              
              <TabsContent value="invoices" className="mt-0">
                <ClientInvoiceHistory clientId={client.id} />
              </TabsContent>
              
              <TabsContent value="contact" className="mt-0">
                <ClientContactInfo client={client} />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </section>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Client</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{client.name}"? This action cannot be undone.
              All associated data will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit Drawer */}
      {showEditDrawer && (
        <ClientEditDrawer
          client={client}
          open={showEditDrawer}
          onOpenChange={setShowEditDrawer}
          onSuccess={() => {
            fetchClient()
            setShowEditDrawer(false)
          }}
        />
      )}

    </div>
  )
}
