"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  FileText,
  MoreHorizontal,
  Eye,
  Pencil,
  Copy,
  ArrowRightLeft,
  Download,
  Printer,
  Send,
  Trash2,
  AlertTriangle,
  Clock,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

interface Invoice {
  id: string
  invoice_number: string
  client_name: string | null
  client_email: string | null
  total_amount: number
  currency_code: string
  status: string | null
  status_id: string | null
  due_date: string | null
  notes: string | null
  created_at: string
  updated_at: string
  business_id: string | null
  created_by: string | null
  status_name?: string | null
  status_color?: string | null
  client_thumbnail_path?: string | null
}

interface InvoiceGridViewProps {
  invoices: Invoice[]
  onPreview?: (id: string) => void
  onDuplicate?: (invoice: Invoice) => void
  onChangeStatus?: (invoice: Invoice) => void
  onDownloadPdf?: (invoice: Invoice) => void
  onPrint?: (invoice: Invoice) => void
  onSendEmail?: (invoice: Invoice) => void
  onDelete?: (id: string) => void
  pageSize?: number
  selectedIds?: Set<string>
  onSelectionChange?: (ids: Set<string>) => void
  onBulkChangeStatus?: () => void
  onBulkExport?: () => void
  onBulkDelete?: () => void
  canDelete?: boolean
}

const NON_OVERDUE_STATUSES = ["paid", "cancelled", "refunded", "draft"]

function isOverdue(dueDateStr: string | null, statusName?: string | null): boolean {
  if (!dueDateStr) return false
  if (statusName && NON_OVERDUE_STATUSES.includes(statusName.toLowerCase())) return false
  return new Date(dueDateStr) < new Date()
}

function isDueSoon(dueDateStr: string | null, statusName?: string | null): boolean {
  if (!dueDateStr) return false
  if (statusName && NON_OVERDUE_STATUSES.includes(statusName.toLowerCase())) return false
  const dueDate = new Date(dueDateStr)
  const today = new Date()
  const soon = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  return dueDate >= today && dueDate <= soon
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
    minimumFractionDigits: 2,
  }).format(amount)
}

function formatDate(dateString: string | null) {
  if (!dateString) return "—"
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

const PAGE_SIZE = 20

export function InvoiceGridView({
  invoices,
  onPreview,
  onDuplicate,
  onChangeStatus,
  onDownloadPdf,
  onPrint,
  onSendEmail,
  onDelete,
  pageSize = PAGE_SIZE,
  selectedIds: externalSelectedIds,
  onSelectionChange,
  onBulkChangeStatus,
  onBulkExport,
  onBulkDelete,
  canDelete = false,
}: InvoiceGridViewProps) {
  const router = useRouter()
  const [page, setPage] = React.useState(1)
  const [internalSelectedIds, setInternalSelectedIds] = React.useState<Set<string>>(new Set())

  const selectedIds = externalSelectedIds ?? internalSelectedIds
  const setSelectedIds = onSelectionChange ?? setInternalSelectedIds

  const toggleInvoice = (id: string) => {
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelectedIds(next)
  }

  const clearSelection = () => setSelectedIds(new Set())

  React.useEffect(() => { setPage(1) }, [invoices])

  const totalPages = Math.max(1, Math.ceil(invoices.length / pageSize))
  const paginatedInvoices = React.useMemo(() => {
    const start = (page - 1) * pageSize
    return invoices.slice(start, start + pageSize)
  }, [invoices, page, pageSize])

  return (
    <div className="space-y-4">
      {invoices.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="rounded-full bg-muted p-4 mb-4">
            <FileText className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-1">No invoices found</h3>
          <p className="text-sm text-muted-foreground">Try adjusting your filters.</p>
        </div>
      ) : (
        <>
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 pb-16">
            {paginatedInvoices.map((invoice) => {
              const statusName = invoice.status_name || invoice.status || "Unknown"
              const statusColor = invoice.status_color || "#6B7280"
              const overdue = isOverdue(invoice.due_date, invoice.status_name)
              const dueSoon = !overdue && isDueSoon(invoice.due_date, invoice.status_name)
              const initials = (invoice.client_name || "?")
                .split(" ")
                .map((n) => n[0])
                .join("")
                .toUpperCase()
                .slice(0, 2)

              return (
                <Card
                  key={invoice.id}
                  className={cn(
                    "group relative overflow-hidden transition-all hover:shadow-md cursor-pointer",
                    overdue && "border-destructive/40",
                    dueSoon && "border-amber-400/40",
                    selectedIds.has(invoice.id) && "border-primary ring-2 ring-primary/20 shadow-md"
                  )}
                  onClick={() => toggleInvoice(invoice.id)}
                >
                  <CardContent className="p-4 space-y-3">
                    {/* Header: Invoice # + Actions */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{invoice.invoice_number}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(invoice.created_at)}</p>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-7 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MoreHorizontal className="size-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenuItem onClick={() => onPreview?.(invoice.id)}>
                            <Eye className="mr-2 size-4" /> Preview
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href={`/invoices/${invoice.id}`}>
                              <FileText className="mr-2 size-4" /> View details
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href={`/invoices/${invoice.id}/edit`}>
                              <Pencil className="mr-2 size-4" /> Edit
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => onDuplicate?.(invoice)}>
                            <Copy className="mr-2 size-4" /> Duplicate
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => onChangeStatus?.(invoice)}>
                            <ArrowRightLeft className="mr-2 size-4" /> Change status
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => onDownloadPdf?.(invoice)}>
                            <Download className="mr-2 size-4" /> Download PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => onPrint?.(invoice)}>
                            <Printer className="mr-2 size-4" /> Print
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => onSendEmail?.(invoice)}>
                            <Send className="mr-2 size-4" /> Send by email
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => onDelete?.(invoice.id)}
                          >
                            <Trash2 className="mr-2 size-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>

                    {/* Client */}
                    <div className="flex items-center gap-2.5">
                      {invoice.client_thumbnail_path ? (
                        <img
                          src={invoice.client_thumbnail_path}
                          alt={invoice.client_name || ""}
                          className="size-8 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-medium shrink-0">
                          {initials}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{invoice.client_name || "No client"}</p>
                        {invoice.client_email && (
                          <p className="text-xs text-muted-foreground truncate">{invoice.client_email}</p>
                        )}
                      </div>
                    </div>

                    {/* Amount + Status */}
                    <div className="flex items-center justify-between pt-2 border-t">
                      <p className="text-base font-bold tabular-nums">
                        {formatCurrency(invoice.total_amount, invoice.currency_code)}
                      </p>
                      <Badge
                        variant="secondary"
                        className="text-[11px] px-2 py-0.5 capitalize gap-1.5"
                      >
                        <span
                          className="size-2 rounded-full shrink-0"
                          style={{ backgroundColor: statusColor }}
                        />
                        {statusName}
                      </Badge>
                    </div>

                    {/* Due date + See details */}
                    <div className="flex items-center justify-between">
                      {invoice.due_date ? (
                        <div className="text-xs text-muted-foreground flex items-center gap-1">
                          {overdue ? (
                            <>
                              <AlertTriangle className="size-3 text-destructive" />
                              <span className="text-destructive font-medium">Overdue · {formatDate(invoice.due_date)}</span>
                            </>
                          ) : dueSoon ? (
                            <>
                              <Clock className="size-3 text-amber-500" />
                              <span className="text-amber-600 dark:text-amber-400 font-medium">Due soon · {formatDate(invoice.due_date)}</span>
                            </>
                          ) : (
                            <span>Due {formatDate(invoice.due_date)}</span>
                          )}
                        </div>
                      ) : (
                        <div />
                      )}
                      <button
                        type="button"
                        className="inline-flex items-center gap-0.5 text-xs text-primary font-medium hover:underline"
                        onClick={(e) => { e.stopPropagation(); onPreview?.(invoice.id) }}
                      >
                        See details
                        <ChevronRight className="size-3" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {/* Sticky footer bar */}
          {invoices.length > 0 && (
            <div className="fixed bottom-0 right-0 z-40 flex items-center justify-between px-6 py-3 border-t bg-background/95 backdrop-blur-sm shadow-[0_-2px_10px_rgba(0,0,0,0.05)]" style={{ left: 'var(--sidebar-width, 16rem)' }}>
              <div className="flex items-center gap-3">
                <p className="text-xs text-muted-foreground">
                  {invoices.length} invoice{invoices.length !== 1 ? "s" : ""}
                  {totalPages > 1 && <> · Page {page} of {totalPages}</>}
                </p>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="icon" className="size-7" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}>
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
                    <Button variant="outline" size="icon" className="size-7" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
                      <ChevronRight className="size-3.5" />
                    </Button>
                  </div>
                )}
              </div>

              {/* Right: selection + bulk actions */}
              <div className="flex items-center gap-3">
                {selectedIds.size > 0 && (
                  <>
                    <div className="flex items-center gap-1.5">
                      <FileText className="size-3.5 text-muted-foreground" />
                      <span className="text-sm font-medium">{selectedIds.size} selected</span>
                    </div>
                    <Button variant="ghost" size="sm" onClick={clearSelection} className="h-7 gap-1 text-xs">
                      Clear
                    </Button>
                    {onBulkChangeStatus && (
                      <Button size="sm" variant="outline" onClick={onBulkChangeStatus} className="gap-1.5">
                        <ArrowRightLeft className="size-3.5" />
                        Change Status
                      </Button>
                    )}
                    {onBulkExport && (
                      <Button size="sm" variant="outline" onClick={onBulkExport} className="gap-1.5">
                        <Download className="size-3.5" />
                        Export
                      </Button>
                    )}
                    {onBulkDelete && canDelete && (
                      <Button size="sm" variant="outline" className="gap-1.5 text-destructive hover:text-destructive" onClick={onBulkDelete}>
                        <Trash2 className="size-3.5" />
                        Delete
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
