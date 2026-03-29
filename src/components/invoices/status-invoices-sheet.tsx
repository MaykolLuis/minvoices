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
import { PageLoader } from "@/components/ui/page-loader"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { 
  Loader2, 
  FileText, 
  ChevronLeft, 
  ChevronRight, 
  ListFilterIcon, 
  XIcon,
  Calendar,
  DollarSign,
} from "lucide-react"

interface Invoice {
  id: string
  invoice_number: string
  client_name: string | null
  client_email: string | null
  total_amount: number
  currency_code: string
  status_id: string | null
  due_date: string | null
  notes: string | null
  created_at: string
}

interface StatusInvoicesSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  statusId: string | null
  statusName: string | null
  statusColor: string | null
}

const PAGE_SIZE = 10

export function StatusInvoicesSheet({
  open,
  onOpenChange,
  statusId,
  statusName,
  statusColor,
}: StatusInvoicesSheetProps) {
  const [invoices, setInvoices] = React.useState<Invoice[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [currentPage, setCurrentPage] = React.useState(1)
  const [searchQuery, setSearchQuery] = React.useState("")

  // Filter invoices based on search
  const filteredInvoices = React.useMemo(() => {
    if (!searchQuery.trim()) return invoices
    const query = searchQuery.toLowerCase()
    return invoices.filter(
      (invoice) =>
        invoice.invoice_number.toLowerCase().includes(query) ||
        (invoice.client_name?.toLowerCase().includes(query) ?? false) ||
        (invoice.client_email?.toLowerCase().includes(query) ?? false)
    )
  }, [invoices, searchQuery])

  // Calculate pagination on filtered invoices
  const totalPages = Math.ceil(filteredInvoices.length / PAGE_SIZE)
  const startIndex = (currentPage - 1) * PAGE_SIZE
  const endIndex = startIndex + PAGE_SIZE
  const paginatedInvoices = filteredInvoices.slice(startIndex, endIndex)

  // Reset page when search changes
  React.useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery])

  // Fetch invoices when sheet opens
  React.useEffect(() => {
    if (open && statusId) {
      const fetchInvoices = async () => {
        setIsLoading(true)
        setError(null)
        setCurrentPage(1)
        setSearchQuery("")
        try {
          const response = await fetch(`/api/invoice-status/${statusId}/invoices`)
          if (response.ok) {
            const data = await response.json()
            setInvoices(data)
          } else {
            const errorData = await response.json()
            setError(errorData.error || "Failed to fetch invoices")
          }
        } catch (err) {
          console.error("Error fetching invoices:", err)
          setError("Failed to fetch invoices")
        } finally {
          setIsLoading(false)
        }
      }
      fetchInvoices()
    } else {
      // Reset state when sheet closes
      setInvoices([])
      setError(null)
      setCurrentPage(1)
      setSearchQuery("")
    }
  }, [open, statusId])

  const handleRetry = () => {
    if (statusId) {
      setIsLoading(true)
      setError(null)
      fetch(`/api/invoice-status/${statusId}/invoices`)
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            setInvoices(data)
          } else {
            setError(data.error || "Failed to fetch invoices")
          }
        })
        .catch(() => setError("Failed to fetch invoices"))
        .finally(() => setIsLoading(false))
    }
  }

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 2
    }).format(amount)
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "—"
    const date = new Date(dateString)
    return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col p-0 w-[90vw] sm:max-w-lg">
        {/* Header */}
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <div 
              className="flex size-9 shrink-0 items-center justify-center rounded-full border"
              style={{ backgroundColor: statusColor || '#6B7280' }}
            >
              <FileText className="size-4 text-white" />
            </div>
            <div>
              <SheetTitle className="text-left text-lg font-semibold">
                Invoices with "{statusName}"
              </SheetTitle>
              <SheetDescription className="text-left text-sm text-muted-foreground">
                {isLoading
                  ? "Loading invoices..."
                  : `${invoices.length} invoice${invoices.length !== 1 ? "s" : ""} with this status`}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Search bar */}
        {!isLoading && !error && invoices.length > 0 && (
          <div className="px-6 py-3 border-b">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <ListFilterIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/80" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by invoice number or client..."
                  className={cn(
                    "ps-9",
                    Boolean(searchQuery) && "pe-9",
                  )}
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
            <PageLoader message="Loading invoices..." />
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
          ) : filteredInvoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center px-6">
              <FileText className="size-12 text-muted-foreground/50 mb-4" />
              <p className="text-muted-foreground">
                {searchQuery
                  ? "No invoices match your search"
                  : "No invoices with this status."}
              </p>
              {searchQuery && (
                <p className="text-xs text-muted-foreground mt-1">
                  Try adjusting your search terms
                </p>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {paginatedInvoices.map((invoice) => (
                <div
                  key={invoice.id}
                  className="flex items-center gap-3 px-6 py-3 hover:bg-accent/50 transition-colors"
                >
                  <div className="flex items-center justify-center size-9 rounded-lg bg-primary/10 flex-shrink-0">
                    <FileText className="size-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm truncate">{invoice.invoice_number}</p>
                      <Badge variant="outline" className="font-mono text-xs">
                        {formatCurrency(invoice.total_amount, invoice.currency_code)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="truncate">{invoice.client_name || "No client"}</span>
                      {invoice.due_date && (
                        <>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Calendar className="size-3" />
                            {formatDate(invoice.due_date)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {formatDate(invoice.created_at)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer with pagination */}
        <div className="border-t px-6 py-4 flex items-center justify-between">
          {filteredInvoices.length > 0 ? (
            <>
              <span className="text-sm text-muted-foreground">
                {startIndex + 1}-{Math.min(endIndex, filteredInvoices.length)} of {filteredInvoices.length}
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
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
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
  )
}
