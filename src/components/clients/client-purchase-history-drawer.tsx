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
import { Input } from "@/components/ui/input"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { PurchaseHistoryItem } from "@/components/clients/purchase-history-item"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { FileText } from "lucide-react"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"
import { 
  ChevronLeftIcon, 
  ChevronRightIcon, 
  Clock, 
  SearchIcon,
  XIcon,
  CheckIcon,
  ChevronDownIcon,
  ListFilterIcon
} from "lucide-react"

interface ClientPurchaseHistoryDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  client: {
    id: string
    name: string
  } | null
}

const PAGE_SIZE = 10

// StatusSelect component (inline for consistency)
function StatusSelect({ 
  options, 
  value, 
  onValueChange, 
  placeholder = "All statuses",
  searchPlaceholder = "Search statuses...",
  emptyMessage = "No status found.",
  className 
}: { 
  options: { value: string; label: string }[]
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyMessage?: string
  className?: string
}) {
  const [open, setOpen] = React.useState(false)

  const selectedOption = options.find((option) => option.value === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "w-[140px] justify-between font-normal",
            !value && "text-muted-foreground",
            className
          )}
        >
          <span className="truncate">
            {selectedOption?.label || placeholder}
          </span>
          <ChevronDownIcon
            className="ml-2 h-4 w-4 shrink-0 opacity-50"
            aria-hidden="true"
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent 
        className="w-[180px] p-0" 
        align="start"
      >
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyMessage}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  onSelect={(currentValue: string) => {
                    onValueChange(currentValue === value ? "all" : currentValue)
                    setOpen(false)
                  }}
                  keywords={[option.label]}
                >
                  {option.label}
                  {value === option.value && (
                    <CheckIcon className="ml-auto h-4 w-4" />
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export function ClientPurchaseHistoryDrawer({ open, onOpenChange, client }: ClientPurchaseHistoryDrawerProps) {
  const [purchases, setPurchases] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<string>("all")
  const [currentPage, setCurrentPage] = React.useState(1)
  const [previewInvoiceId, setPreviewInvoiceId] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (client && open) {
      fetchPurchases(client.id)
      setSearchQuery("")
      setStatusFilter("all")
      setCurrentPage(1)
    }
  }, [client, open])

  const fetchPurchases = async (clientId: string) => {
    setLoading(true)
    try {
      const response = await fetch(`/api/clients/${clientId}/purchases?limit=100`)
      if (response.ok) {
        const data = await response.json()
        const purchases = (data.purchases || []).map((p: any) => ({
          id: p.id,
          invoice_number: p.invoice_number,
          amount: p.total_amount,
          currency: p.currency || "USD",
          status: p.status,
          status_color: p.status_color || null,
          created_at: p.issue_date,
          due_date: p.due_date,
          items: [],
        }))
        setPurchases(purchases)
      } else {
        setPurchases([])
      }
    } catch (error) {
      console.error("Failed to fetch purchases:", error)
      setPurchases([])
    } finally {
      setLoading(false)
    }
  }

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString)
    return {
      date: date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
      time: date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    }
  }

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
    }).format(amount)
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "paid":
        return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
      case "pending":
        return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
      case "overdue":
        return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
      default:
        return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400"
    }
  }

  // Get unique statuses for filter dropdown
  const uniqueStatuses = React.useMemo(() => {
    const statuses = [{ value: "all", label: "All statuses" }, ...[...new Set(purchases.map((p) => p.status))].sort().map(status => ({
      value: status,
      label: status.charAt(0).toUpperCase() + status.slice(1)
    }))]
    return statuses
  }, [purchases])

  // Filter purchases based on search query and status filter
  const filteredPurchases = React.useMemo(() => {
    let filtered = purchases

    // Apply status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter((purchase) => purchase.status === statusFilter)
    }

    // Apply search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter((purchase) => {
        const invoiceNumber = purchase.invoice_number.toLowerCase()
        const items = purchase.items.join(" ").toLowerCase()
        return invoiceNumber.includes(query) || items.includes(query)
      })
    }

    return filtered
  }, [purchases, searchQuery, statusFilter])

  // Paginate filtered purchases
  const totalPages = Math.ceil(filteredPurchases.length / PAGE_SIZE)
  const paginatedPurchases = React.useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredPurchases.slice(start, start + PAGE_SIZE)
  }, [filteredPurchases, currentPage])

  // Reset to page 1 when search or filter changes
  React.useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery, statusFilter])

  if (!client) return null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <FileText className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <SheetTitle className="text-lg font-semibold">Purchase History</SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                {client.name}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Search and filter bar */}
        <div className="px-6 py-3 border-b">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <ListFilterIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/80" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by invoice or items..."
                className={cn(
                  "peer min-w-60 ps-9",
                  Boolean(searchQuery) && "pe-9",
                )}
              />
              {Boolean(searchQuery) && (
                <button
                  aria-label="Clear filter"
                  className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => setSearchQuery("")}
                  type="button"
                >
                  <XIcon aria-hidden="true" size={16} />
                </button>
              )}
            </div>
            
            {/* Status filter */}
            <StatusSelect
              options={uniqueStatuses}
              value={statusFilter}
              onValueChange={setStatusFilter}
              placeholder="All statuses"
              searchPlaceholder="Search statuses..."
            />
          </div>
          
          {/* Clear filters button */}
          {(statusFilter !== "all" || searchQuery) && (
            <div className="pt-3 border-t">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStatusFilter("all")
                  setSearchQuery("")
                }}
              >
                <XIcon className="mr-1 h-4 w-4" />
                Clear filters
              </Button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="p-6">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : paginatedPurchases.length > 0 ? (
              <div className="space-y-3">
                {paginatedPurchases.map((purchase) => (
                  <PurchaseHistoryItem
                    key={purchase.id}
                    purchase={{
                      id: purchase.id,
                      invoice_number: purchase.invoice_number,
                      total_amount: purchase.amount,
                      currency: purchase.currency,
                      status: purchase.status,
                      status_color: purchase.status_color || undefined,
                      issue_date: purchase.created_at,
                      due_date: purchase.due_date
                    }}
                    onView={(purchaseId) => {
                      setPreviewInvoiceId(purchaseId)
                    }}
                    compact={false}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-8 border-2 border-dashed border-muted rounded-xl">
                <Clock className="size-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  {searchQuery ? "No purchases match your search" : "No purchase history found"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {searchQuery ? "Try adjusting your search terms" : "Client purchases will appear here once invoices are created"}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="border-t p-4 flex items-center justify-between">
          {/* Pagination */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {filteredPurchases.length > 0 && (
              <>
                <span>
                  {(currentPage - 1) * PAGE_SIZE + 1}-{Math.min(currentPage * PAGE_SIZE, filteredPurchases.length)} of {filteredPurchases.length}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeftIcon className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <ChevronRightIcon className="h-4 w-4" />
                  </Button>
                </div>
              </>
            )}
          </div>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </SheetContent>

      <InvoicePreviewDrawer
        open={!!previewInvoiceId}
        onOpenChange={(open) => { if (!open) setPreviewInvoiceId(null) }}
        invoiceId={previewInvoiceId}
      />
    </Sheet>
  )
}
