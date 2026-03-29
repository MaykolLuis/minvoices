"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { ClientsTable } from "@/components/clients/clients-table"
import { ClientsStatusCard } from "./status-card"
import type { Client } from "@/lib/db"

const statusList = ["active", "inactive", "blocked", "archived", "vip"] as const

export default function ClientStatusManagementPage() {
  const searchParams = useSearchParams()
  const { user } = useCurrentUser()
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const statusFilter = (searchParams.get("status") as (typeof statusList)[number] | null) ?? null

  const fetchClients = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const response = await fetch("/api/clients?includeArchived=true")
      if (!response.ok) {
        throw new Error("Failed to fetch clients")
      }
      const data = await response.json()
      setClients(data.clients || [])
    } catch (err) {
      console.error("Failed to fetch clients:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch clients")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchClients()
  }, [fetchClients])

  const statusCounts = useMemo(() => {
    return statusList.reduce(
      (acc, status) => {
        acc[status] =
          status === "vip"
            ? clients.filter((client) => client.is_favorite === 1).length
            : clients.filter((client) => client.status === status).length
        return acc
      },
      {} as Record<(typeof statusList)[number], number>
    )
  }, [clients])

  const filteredClients = useMemo(() => {
    if (!statusFilter) return clients
    if (statusFilter === "vip") {
      return clients.filter((client) => client.is_favorite === 1)
    }
    return clients.filter((client) => client.status === statusFilter)
  }, [clients, statusFilter])

  if (loading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "Client Management", href: "/clients-management/clients" },
            { label: "Client Status" },
          ]}
        />
        <PageLoader message="Loading client statuses..." />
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
            { label: "Client Status" },
          ]}
        />
        <section className="space-y-6 p-6">
          <div className="text-sm text-destructive">{error}</div>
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
          { label: "Client Status" },
        ]}
      />
      <section className="space-y-6 p-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold text-foreground">Client Status</h1>
          <p className="text-sm text-muted-foreground">
            Manage clients by status. Click on a status card to filter the list below.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {statusList.map((status) => (
            <ClientsStatusCard
              key={status}
              status={status}
              count={statusCounts[status]}
              isActive={statusFilter === status}
            />
          ))}
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">
                {statusFilter ? `${statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)} Clients` : "All Clients"}
              </h2>
              <p className="text-sm text-muted-foreground">
                {filteredClients.length} client{filteredClients.length !== 1 ? "s" : ""}
                {statusFilter && (
                  <Link href="/clients-management/status" className="ml-2 text-primary hover:underline">
                    Clear filter
                  </Link>
                )}
              </p>
            </div>
          </div>

          <ClientsTable
            clients={filteredClients}
            userRole={user?.role || ""}
            showStatusFilter={true}
            onRefresh={fetchClients}
            hideEmptyStateAction
          />
        </div>
      </section>
    </div>
  )
}
