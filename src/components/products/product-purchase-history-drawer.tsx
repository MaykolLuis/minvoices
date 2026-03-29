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
import { Badge } from "@/components/ui/badge"
import { PurchaseHistoryItem } from "@/components/clients/purchase-history-item"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"
import { cn } from "@/lib/utils"
import {
  FileText,
  ChevronLeftIcon,
  ChevronRightIcon,
  Clock,
  ListFilterIcon,
  XIcon,
} from "lucide-react"

interface ProductPurchaseHistoryDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  productId: string | null
  productName?: string
}

const PAGE_SIZE = 10

export function ProductPurchaseHistoryDrawer({
  open,
  onOpenChange,
  productId,
  productName,
}: ProductPurchaseHistoryDrawerProps) {
  const [purchases, setPurchases] = React.useState<any[]>([])
  const [loading, setLoading] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [currentPage, setCurrentPage] = React.useState(1)
  const [previewInvoiceId, setPreviewInvoiceId] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (productId && open) {
      fetchPurchases(productId)
      setSearchQuery("")
      setCurrentPage(1)
    }
  }, [productId, open])

  const fetchPurchases = async (pid: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/products/${pid}/invoice-stats?includeInvoices=true&limit=100`)
      if (res.ok) {
        const data = await res.json()
        const invoices = (data.invoices || []).map((inv: any) => ({
          id: inv.id,
          invoice_number: inv.invoice_number,
          total_amount: inv.total_amount,
          currency: inv.currency_code || "USD",
          status: inv.status,
          status_color: inv.status_color || null,
          issue_date: inv.issue_date || inv.created_at,
          due_date: inv.due_date,
          client_name: inv.client_name,
          item_quantity: inv.item_quantity,
          item_total: inv.item_total,
        }))
        setPurchases(invoices)
      } else {
        setPurchases([])
      }
    } catch (error) {
      console.error("Failed to fetch product purchases:", error)
      setPurchases([])
    } finally {
      setLoading(false)
    }
  }

  const filteredPurchases = React.useMemo(() => {
    if (!searchQuery.trim()) return purchases
    const query = searchQuery.toLowerCase()
    return purchases.filter((p) => {
      return (
        p.invoice_number?.toLowerCase().includes(query) ||
        p.client_name?.toLowerCase().includes(query) ||
        p.status?.toLowerCase().includes(query)
      )
    })
  }, [purchases, searchQuery])

  const totalPages = Math.ceil(filteredPurchases.length / PAGE_SIZE)
  const paginatedPurchases = React.useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredPurchases.slice(start, start + PAGE_SIZE)
  }, [filteredPurchases, currentPage])

  React.useEffect(() => {
    setCurrentPage(1)
  }, [searchQuery])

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
                {productName || "Product"} · {filteredPurchases.length} invoice{filteredPurchases.length !== 1 ? "s" : ""}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Search bar */}
        <div className="px-6 py-3 border-b">
          <div className="relative">
            <ListFilterIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/80" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by invoice number or client..."
              className={cn(
                "peer ps-9",
                Boolean(searchQuery) && "pe-9",
              )}
            />
            {Boolean(searchQuery) && (
              <button
                aria-label="Clear filter"
                className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                onClick={() => setSearchQuery("")}
                type="button"
              >
                <XIcon aria-hidden="true" size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable content */}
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
                      total_amount: purchase.total_amount || purchase.item_total || 0,
                      currency: purchase.currency,
                      status: purchase.status,
                      status_color: purchase.status_color || undefined,
                      issue_date: purchase.issue_date,
                      due_date: purchase.due_date,
                    }}
                    onView={(purchaseId) => setPreviewInvoiceId(purchaseId)}
                    compact={false}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-8 border-2 border-dashed border-muted rounded-xl">
                <Clock className="size-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  {searchQuery ? "No invoices match your search" : "No purchase history found"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {searchQuery ? "Try adjusting your search terms" : "Invoices containing this product will appear here"}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {filteredPurchases.length > 0 && (
              <>
                <span>
                  {(currentPage - 1) * PAGE_SIZE + 1}-{Math.min(currentPage * PAGE_SIZE, filteredPurchases.length)} of {filteredPurchases.length}
                </span>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="icon" className="h-8 w-8" disabled={currentPage === 1} onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}>
                      <ChevronLeftIcon className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="icon" className="h-8 w-8" disabled={currentPage >= totalPages} onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}>
                      <ChevronRightIcon className="h-4 w-4" />
                    </Button>
                  </div>
                )}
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
