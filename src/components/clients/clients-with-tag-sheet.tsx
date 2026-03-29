"use client"

import * as React from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { PageLoader } from "@/components/ui/page-loader"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import {
  Loader2,
  Users,
  ChevronLeft,
  ChevronRight,
  ListFilterIcon,
  XIcon,
  MoreHorizontal,
  Tag,
  Eye,
} from "lucide-react"
import { ClientDetailsDrawer } from "@/components/clients/client-details-drawer"
import { ClientTagsDialog } from "@/components/clients/client-tags-dialog"

interface ClientWithTag {
  id: string
  name: string
  email: string | null
  company_name: string | null
}

interface ClientsWithTagSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tagId: string | null
  tagName: string | null
  onClientTagChanged?: () => void
}

const PAGE_SIZE = 10

export function ClientsWithTagSheet({
  open,
  onOpenChange,
  tagId,
  tagName,
  onClientTagChanged,
}: ClientsWithTagSheetProps) {
  const [clients, setClients] = React.useState<ClientWithTag[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [currentPage, setCurrentPage] = React.useState(1)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedClient, setSelectedClient] = React.useState<ClientWithTag | null>(null)
  const [isViewDrawerOpen, setIsViewDrawerOpen] = React.useState(false)
  const [isManageTagsOpen, setIsManageTagsOpen] = React.useState(false)

  // Filter clients based on search
  const filteredClients = React.useMemo(() => {
    if (!searchQuery.trim()) return clients
    const query = searchQuery.toLowerCase()
    return clients.filter(
      (client) =>
        client.name.toLowerCase().includes(query) ||
        (client.email && client.email.toLowerCase().includes(query)) ||
        (client.company_name && client.company_name.toLowerCase().includes(query))
    )
  }, [clients, searchQuery])

  // Calculate pagination on filtered clients
  const totalPages = Math.ceil(filteredClients.length / PAGE_SIZE)
  const startIndex = (currentPage - 1) * PAGE_SIZE
  const endIndex = startIndex + PAGE_SIZE
  const paginatedClients = filteredClients.slice(startIndex, endIndex)

  // Reset page when search changes
  React.useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery])

  // Fetch clients when sheet opens
  React.useEffect(() => {
    if (open && tagId) {
      const fetchClients = async () => {
        setIsLoading(true)
        setError(null)
        setCurrentPage(1)
        setSearchQuery("")
        try {
          const response = await fetch(`/api/client-tags/${tagId}/clients`)
          if (response.ok) {
            const data = await response.json()
            setClients(data)
          } else {
            const errorData = await response.json()
            setError(errorData.error || "Failed to fetch clients")
          }
        } catch (err) {
          console.error("Error fetching clients with tag:", err)
          setError("Failed to fetch clients")
        } finally {
          setIsLoading(false)
        }
      }
      fetchClients()
    } else {
      // Reset state when sheet closes
      setClients([])
      setError(null)
      setCurrentPage(1)
      setSearchQuery("")
    }
  }, [open, tagId])

  const handleRetry = () => {
    if (tagId) {
      setIsLoading(true)
      setError(null)
      fetch(`/api/client-tags/${tagId}/clients`)
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            setClients(data)
          } else {
            setError(data.error || "Failed to fetch clients")
          }
        })
        .catch(() => setError("Failed to fetch clients"))
        .finally(() => setIsLoading(false))
    }
  }

  return (
    <>
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col p-0 w-[90vw] sm:max-w-lg">
        {/* Header */}
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <Users className="size-4 text-muted-foreground" />
            </div>
            <div>
              <SheetTitle className="text-left text-lg font-semibold">
                Clients with "{tagName}"
              </SheetTitle>
              <SheetDescription className="text-left text-sm text-muted-foreground">
                {isLoading
                  ? "Loading clients..."
                  : `${clients.length} client${clients.length !== 1 ? "s" : ""} with this tag`}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Search bar */}
        {!isLoading && !error && clients.length > 0 && (
          <div className="px-6 py-3 border-b">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <ListFilterIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/80" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, email or company..."
                  className={cn("ps-9", Boolean(searchQuery) && "pe-9")}
                />
                {Boolean(searchQuery) && (
                  <button
                    aria-label="Clear search"
                    className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    onClick={() => setSearchQuery("")}
                    type="button"
                  >
                    <XIcon aria-hidden="true" size={16} />
                  </button>
                )}
              </div>
            </div>

            {/* Clear filters button */}
            {searchQuery && (
              <div className="pt-3">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSearchQuery("")}
                >
                  <XIcon className="mr-1 h-4 w-4" />
                  Clear search
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <PageLoader message="Loading clients..." />
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-16 text-center px-6">
              <p className="text-sm text-destructive">{error}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={handleRetry}
              >
                Retry
              </Button>
            </div>
          ) : filteredClients.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center px-6">
              <Users className="size-12 text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">
                {searchQuery
                  ? "No clients match your search"
                  : "No clients with this tag."}
              </p>
              {searchQuery && (
                <p className="text-xs text-muted-foreground mt-1">
                  Try adjusting your search terms
                </p>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {paginatedClients.map((client) => (
                <div
                  key={client.id}
                  className="flex items-center gap-3 px-6 py-3 hover:bg-accent/50 transition-colors"
                >
                  <Avatar className="size-9 border">
                    <AvatarFallback className="text-xs bg-primary/10 text-primary">
                      {client.name
                        ?.split(" ")
                        .map((n) => n[0])
                        .join("")
                        .toUpperCase() || "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{client.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {client.email || "No email"}
                    </p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="size-8">
                        <MoreHorizontal className="size-4" />
                        <span className="sr-only">Actions</span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => {
                          setSelectedClient(client)
                          setIsViewDrawerOpen(true)
                        }}
                      >
                        <Eye className="mr-2 size-4" />
                        View client
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          setSelectedClient(client)
                          setIsManageTagsOpen(true)
                        }}
                      >
                        <Tag className="mr-2 size-4" />
                        Manage tags
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer with pagination */}
        <div className="border-t px-6 py-4 flex items-center justify-between">
          {filteredClients.length > 0 ? (
            <>
              <span className="text-sm text-muted-foreground">
                {startIndex + 1}-{Math.min(endIndex, filteredClients.length)} of{" "}
                {filteredClients.length}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8"
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={currentPage === totalPages || totalPages === 0}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </>
          ) : (
            <div className="flex-1" />
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </SheetContent>
    </Sheet>

    <ClientDetailsDrawer
      open={isViewDrawerOpen}
      onOpenChange={setIsViewDrawerOpen}
      client={selectedClient ? {
        id: selectedClient.id,
        name: selectedClient.name,
        email: selectedClient.email,
        company_name: selectedClient.company_name,
        phone: null,
        address_line: null,
        city: null,
        state: null,
        postal_code: null,
        country: null,
        identification_number: null,
        vat_number: null,
        notes: null,
        is_favorite: 0,
        status: "active",
        tier_id: null,
        tier_name: null,
        created_at: "",
        updated_at: "",
        archived_at: null,
      } : null}
      onEditClick={() => {
        setIsViewDrawerOpen(false)
      }}
      canEdit={false}
    />

    <ClientTagsDialog
      open={isManageTagsOpen}
      onOpenChange={setIsManageTagsOpen}
      client={selectedClient ? { id: selectedClient.id, name: selectedClient.name } : null}
      onSuccess={() => {
        onClientTagChanged?.()
        // Refresh the clients list
        if (tagId) {
          fetch(`/api/client-tags/${tagId}/clients`)
            .then((res) => res.json())
            .then((data) => {
              if (Array.isArray(data)) {
                setClients(data)
              }
            })
            .catch((err) => console.error("Error refreshing clients:", err))
        }
      }}
    />
  </>
  )
}
