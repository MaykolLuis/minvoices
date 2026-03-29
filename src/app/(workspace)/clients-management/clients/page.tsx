"use client"

import { useSearchParams } from "next/navigation"
import { useState, useEffect, useCallback } from "react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { ClientsTable } from "@/components/clients/clients-table"
import { ClientsPageHeader } from "@/components/clients/clients-page-header"
import { Loader2 } from "lucide-react"
import type { Client } from "@/lib/db"

export default function ClientsManagementPage() {
  const searchParams = useSearchParams()
  const { user } = useCurrentUser()
  
  const [clients, setClients] = useState<Client[]>([])
  const [initialLoading, setInitialLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [currentBusinessId, setCurrentBusinessId] = useState<string | null>(null)
  
  const statusFilter = searchParams.get("status") as "active" | "inactive" | "blocked" | "archived" | null
  const vipFilter = searchParams.get("vip") === "true"

  // Fetch clients without showing loading state (for refreshes)
  const refreshClients = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (statusFilter) {
        params.set("status", statusFilter)
      }
      if (vipFilter) {
        params.set("vip", "true")
      }
      params.set("includeArchived", "true")
      
      const response = await fetch(`/api/clients?${params.toString()}`)
      
      if (response.ok) {
        const data = await response.json()
        setClients(data.clients || [])
      }
    } catch (err) {
      console.error("Failed to refresh clients:", err)
    }
  }, [statusFilter, vipFilter])

  // Get current business ID from API
  useEffect(() => {
    const fetchActiveBusinessId = async () => {
      try {
        const response = await fetch("/api/businesses/active")
        if (response.ok) {
          const data = await response.json()
          if (data.activeBusinessId) {
            setCurrentBusinessId(data.activeBusinessId)
          }
        }
      } catch (error) {
        console.error("Failed to get active business ID:", error)
      }
    }
    fetchActiveBusinessId()
  }, [])

  // Initial fetch with loading state
  const fetchClients = useCallback(async () => {
    try {
      setInitialLoading(true)
      setError(null)
      
      const params = new URLSearchParams()
      if (statusFilter) {
        params.set("status", statusFilter)
      }
      if (vipFilter) {
        params.set("vip", "true")
      }
      params.set("includeArchived", "true")
      
      const response = await fetch(`/api/clients?${params.toString()}`)
      
      if (!response.ok) {
        throw new Error("Failed to fetch clients")
      }
      
      const data = await response.json()
      setClients(data.clients || [])
    } catch (err) {
      console.error("Failed to fetch clients:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch clients")
    } finally {
      setInitialLoading(false)
    }
  }, [statusFilter, vipFilter])

  useEffect(() => {
    fetchClients()
  }, [fetchClients])

  // Get page title and description based on filter
  const getPageInfo = () => {
    if (vipFilter) {
      return {
        title: "VIP Clients",
        description: "Manage your VIP clients. These are your favorite clients marked for quick access."
      }
    }
    
    switch (statusFilter) {
      case "active":
        return {
          title: "Active Clients",
          description: "Manage your active clients. These clients can be used in invoices and transactions."
        }
      case "inactive":
        return {
          title: "Inactive Clients", 
          description: "Manage your inactive clients. These clients are temporarily unavailable."
        }
      case "blocked":
        return {
          title: "Blocked Clients",
          description: "Manage your blocked clients. These clients cannot be used in new invoices."
        }
      case "archived":
        return {
          title: "Archived Clients",
          description: "Manage your archived clients. These clients are hidden from active lists."
        }
      default:
        return {
          title: "Client Management",
          description: "Full management of your clients. Add, edit, delete, and organize your client database."
        }
    }
  }

  const pageInfo = getPageInfo()

  if (initialLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "Client Management", href: "/clients-management/clients" },
            { label: "Clients" },
            ...(statusFilter ? [{ label: pageInfo.title.split(" ")[0] }] : [])
          ]}
        />
        <PageLoader message="Loading clients..." />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "Client Management", href: "/clients-management/clients" },
            { label: "Clients" },
            ...(statusFilter ? [{ label: pageInfo.title.split(" ")[0] }] : [])
          ]}
        />
        <section className="space-y-6 p-6">
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Workspace" },
          { label: "Client Management", href: "/clients-management/clients" },
          { label: "Clients" },
          ...(statusFilter || vipFilter ? [{ label: pageInfo.title.split(" ")[0] }] : [])
        ]}
      />
      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">{pageInfo.title}</h1>
            <p className="text-sm text-muted-foreground">
              {pageInfo.description}
            </p>
          </div>
          <ClientsPageHeader userRole={user?.role || ""} onRefresh={refreshClients} clients={clients} />
        </div>

        <ClientsTable 
          clients={clients} 
          userRole={user?.role || ""}
          showStatusFilter={!statusFilter && !vipFilter}
          onRefresh={refreshClients}
          currentBusinessId={currentBusinessId || undefined}
        />
      </section>
    </div>
  )
}
