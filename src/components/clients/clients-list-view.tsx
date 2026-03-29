"use client"

import { useState, useMemo, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight, Send, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ClientListViewItem } from "./client-list-view-item"
import { ClientDetailsDrawer } from "./client-details-drawer"
import { ClientPurchaseHistoryDrawer } from "./client-purchase-history-drawer"

interface Client {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  thumbnail_path?: string | null
  company_name?: string | null
  address_line?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country?: string | null
  identification_number?: string | null
  vat_number?: string | null
  notes?: string | null
  is_favorite?: number
  status?: "active" | "inactive" | "blocked" | "archived"
  created_at?: string
  tier_name?: string | null
  tags?: Array<{ id: string; name: string; color: string }>
}

interface ClientsListViewProps {
  clients: Client[]
  onRefresh?: () => void
  pageSize?: number
  selectedIds?: Set<string>
  onSelectionChange?: (ids: Set<string>) => void
}

const PAGE_SIZE = 20

export function ClientsListView({ clients, onRefresh, pageSize, selectedIds: externalSelectedIds, onSelectionChange }: ClientsListViewProps) {
  const router = useRouter()
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [isDetailsDrawerOpen, setIsDetailsDrawerOpen] = useState(false)
  const [isPurchaseHistoryOpen, setIsPurchaseHistoryOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [internalSelectedIds, setInternalSelectedIds] = useState<Set<string>>(new Set())

  const selectedIds = externalSelectedIds ?? internalSelectedIds
  const setSelectedIds = onSelectionChange ?? setInternalSelectedIds

  const perPage = pageSize || PAGE_SIZE
  const totalPages = Math.ceil(clients.length / perPage)
  const paginatedClients = useMemo(() => {
    const start = (page - 1) * perPage
    return clients.slice(start, start + perPage)
  }, [clients, page, perPage])

  // Reset to page 1 when client list changes (filters applied)
  useEffect(() => {
    setPage(1)
  }, [clients.length])

  const handleViewDetails = (client: Client) => {
    // Navigate to the client details page
    router.push(`/clients/${client.id}`)
  }

  const handleViewPurchaseHistory = (client: Client) => {
    setSelectedClient(client)
    setIsPurchaseHistoryOpen(true)
  }

  const handleSendInvoice = (client: Client) => {
    router.push(`/invoices/new?clientId=${client.id}`)
  }

  const toggleClient = (client: Client) => {
    const next = new Set(selectedIds)
    if (next.has(client.id)) next.delete(client.id)
    else next.add(client.id)
    setSelectedIds(next)
  }

  const clearSelection = () => setSelectedIds(new Set())

  return (
    <>
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 pb-16">
        {paginatedClients.map((client) => (
          <ClientListViewItem
            key={client.id}
            client={client}
            onViewDetails={handleViewDetails}
            onSendInvoice={handleSendInvoice}
            onViewPurchaseHistory={handleViewPurchaseHistory}
            isSelected={selectedIds.has(client.id)}
            onToggleSelect={toggleClient}
          />
        ))}
      </div>

      {/* Sticky pagination footer */}
      {clients.length > 0 && (
        <div className="fixed bottom-0 right-0 z-40 flex items-center justify-between px-6 py-3 border-t bg-background/95 backdrop-blur-sm shadow-[0_-2px_10px_rgba(0,0,0,0.05)]" style={{ left: 'var(--sidebar-width, 16rem)' }}>
          <div className="flex items-center gap-3">
            <p className="text-xs text-muted-foreground">
              {clients.length} client{clients.length !== 1 ? "s" : ""}
              {totalPages > 1 && <> · Page {page} of {totalPages}</>}
            </p>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-7"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page <= 1}
                >
                  <ChevronLeft className="size-3.5" />
                </Button>
                {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                  let pageNum: number
                  if (totalPages <= 7) {
                    pageNum = i + 1
                  } else if (page <= 4) {
                    pageNum = i + 1
                  } else if (page >= totalPages - 3) {
                    pageNum = totalPages - 6 + i
                  } else {
                    pageNum = page - 3 + i
                  }
                  return (
                    <Button
                      key={pageNum}
                      variant={pageNum === page ? "default" : "outline"}
                      size="icon"
                      className="size-7 text-xs"
                      onClick={() => setPage(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  )
                })}
                <Button
                  variant="outline"
                  size="icon"
                  className="size-7"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            )}
          </div>

          {/* Right: selection + action */}
          <div className="flex items-center gap-3">
            {selectedIds.size > 0 && (
              <>
                <div className="flex items-center gap-1.5">
                  <Users className="size-3.5 text-muted-foreground" />
                  <span className="text-sm font-medium">{selectedIds.size} selected</span>
                </div>
                <Button variant="ghost" size="sm" onClick={clearSelection} className="h-7 gap-1 text-xs">
                  Clear
                </Button>
                {selectedIds.size === 1 && (
                  <Button
                    size="sm"
                    onClick={() => {
                      const clientId = Array.from(selectedIds)[0]
                      router.push(`/invoices/new?clientId=${clientId}`)
                    }}
                    className="gap-1.5"
                  >
                    <Send className="size-3.5" />
                    Send invoice
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Client Details Drawer */}
      <ClientDetailsDrawer
        open={isDetailsDrawerOpen}
        onOpenChange={setIsDetailsDrawerOpen}
        client={selectedClient ? {
          id: selectedClient.id,
          name: selectedClient.name,
          company_name: selectedClient.company_name || null,
          email: selectedClient.email || null,
          phone: selectedClient.phone || null,
          address_line: selectedClient.address_line || null,
          city: selectedClient.city || null,
          state: selectedClient.state || null,
          postal_code: selectedClient.postal_code || null,
          country: selectedClient.country || null,
          identification_number: selectedClient.identification_number || null,
          vat_number: selectedClient.vat_number || null,
          notes: selectedClient.notes || null,
          is_favorite: selectedClient.is_favorite || 0,
          status: (selectedClient.status as "active" | "inactive" | "blocked" | "archived") || "active",
          created_at: selectedClient.created_at || new Date().toISOString(),
          updated_at: selectedClient.created_at || new Date().toISOString(),
          tier_name: selectedClient.tier_name || null,
          tags: selectedClient.tags || [],
          image_path: null,
          thumbnail_path: selectedClient.thumbnail_path || null,
        } : null}
      />

      {/* Purchase History Drawer */}
      <ClientPurchaseHistoryDrawer
        open={isPurchaseHistoryOpen}
        onOpenChange={setIsPurchaseHistoryOpen}
        client={selectedClient ? { id: selectedClient.id, name: selectedClient.name } : null}
      />
    </>
  )
}
