"use client"

import * as React from "react"
import { format } from "date-fns"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"
import { ReceiptPreviewDrawer } from "@/components/ui/receipt-preview-drawer"
import { PageLoader } from "@/components/ui/page-loader"
import {
  Package,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  SlidersHorizontal,
  Undo2,
  Trash2,
  FileText,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronFirst,
  ChevronLast,
  User,
  MapPin,
  Clock,
  RotateCcw,
  CheckIcon,
  ChevronDownIcon,
  CalendarIcon,
} from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { Calendar } from "@/components/ui/calendar"
import { cn } from "@/lib/utils"

export interface StockEvent {
  id: string
  occurred_at: string
  reason: string
  label: string
  movement_type: "decrease" | "increase"
  quantity_delta: number
  location_from: { id: string; name: string } | null
  location_to: { id: string; name: string } | null
  actor: { id: string; name: string; email?: string; image?: string } | null
  source: { type: string; id: string | null; label: string } | null
  notes: string | null
}

export interface StockActor {
  id: string
  name: string
  email?: string
}

interface ProductStockHistoryProps {
  productId: string
}

export const EVENT_CONFIG: Record<string, { icon: React.ElementType; color: string; bgColor: string }> = {
  invoice_sent: { icon: ArrowUpFromLine, color: "text-red-600 dark:text-red-400", bgColor: "bg-red-100 dark:bg-red-900/30" },
  invoice_cancelled: { icon: Undo2, color: "text-blue-600 dark:text-blue-400", bgColor: "bg-blue-100 dark:bg-blue-900/30" },
  invoice_refunded: { icon: Undo2, color: "text-purple-600 dark:text-purple-400", bgColor: "bg-purple-100 dark:bg-purple-900/30" },
  invoice_deleted: { icon: Trash2, color: "text-gray-600 dark:text-gray-400", bgColor: "bg-gray-100 dark:bg-gray-900/30" },
  receive: { icon: ArrowDownToLine, color: "text-green-600 dark:text-green-400", bgColor: "bg-green-100 dark:bg-green-900/30" },
  adjustment: { icon: SlidersHorizontal, color: "text-amber-600 dark:text-amber-400", bgColor: "bg-amber-100 dark:bg-amber-900/30" },
  transfer: { icon: ArrowLeftRight, color: "text-indigo-600 dark:text-indigo-400", bgColor: "bg-indigo-100 dark:bg-indigo-900/30" },
}

export function formatRelativeTime(dateString: string): string {
  const now = new Date()
  const date = new Date(dateString)
  const diffMs = now.getTime() - date.getTime()
  const diffSec = Math.floor(diffMs / 1000)

  if (diffSec < 60) return "just now"
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  if (diffSec < 2592000) return `${Math.floor(diffSec / 86400)}d ago`
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

export function formatDateTime(dateString: string): string {
  return new Date(dateString).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function groupByDate(events: StockEvent[]): { date: string; label: string; events: StockEvent[] }[] {
  const groups: Map<string, StockEvent[]> = new Map()
  const today = new Date().toDateString()
  const yesterday = new Date(Date.now() - 86400000).toDateString()

  for (const event of events) {
    const dateKey = new Date(event.occurred_at).toDateString()
    if (!groups.has(dateKey)) groups.set(dateKey, [])
    groups.get(dateKey)!.push(event)
  }

  return Array.from(groups.entries()).map(([dateKey, evts]) => {
    let label: string
    if (dateKey === today) label = "Today"
    else if (dateKey === yesterday) label = "Yesterday"
    else label = new Date(dateKey).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })
    return { date: dateKey, label, events: evts }
  })
}

export function ProductStockHistory({ productId }: ProductStockHistoryProps) {
  const [events, setEvents] = React.useState<StockEvent[]>([])
  const [loading, setLoading] = React.useState(true)
  const [typeFilter, setTypeFilter] = React.useState("all")
  const [actorFilter, setActorFilter] = React.useState("all")
  const [dateFrom, setDateFrom] = React.useState<Date | undefined>(undefined)
  const [dateTo, setDateTo] = React.useState<Date | undefined>(undefined)
  const [actors, setActors] = React.useState<StockActor[]>([])
  const [page, setPage] = React.useState(1)
  const [totalPages, setTotalPages] = React.useState(1)
  const [total, setTotal] = React.useState(0)
  const [previewInvoiceId, setPreviewInvoiceId] = React.useState<string | null>(null)
  const [previewReceiptId, setPreviewReceiptId] = React.useState<string | null>(null)

  const fetchHistory = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        limit: "30",
        page: String(page),
      })
      if (typeFilter !== "all") params.set("type", typeFilter)
      if (actorFilter !== "all") params.set("actorId", actorFilter)
      if (dateFrom) params.set("dateFrom", format(dateFrom, "yyyy-MM-dd"))
      if (dateTo) params.set("dateTo", format(dateTo, "yyyy-MM-dd"))

      const res = await fetch(`/api/products/${productId}/stock-history?${params}`)
      if (res.ok) {
        const data = await res.json()
        setEvents(data.events || [])
        setTotalPages(data.totalPages || 1)
        setTotal(data.total || 0)
        if (data.actors) setActors(data.actors)
      }
    } catch (err) {
      console.error("Failed to fetch stock history:", err)
    } finally {
      setLoading(false)
    }
  }, [productId, page, typeFilter, actorFilter, dateFrom, dateTo])

  React.useEffect(() => {
    fetchHistory()
  }, [fetchHistory])

  React.useEffect(() => {
    setPage(1)
  }, [typeFilter, actorFilter, dateFrom, dateTo])

  const grouped = React.useMemo(() => groupByDate(events), [events])
  const hasFilters = typeFilter !== "all" || actorFilter !== "all" || !!dateFrom || !!dateTo
  const activeFilterCount = [typeFilter !== "all", actorFilter !== "all", !!dateFrom, !!dateTo].filter(Boolean).length

  const clearFilters = () => {
    setTypeFilter("all")
    setActorFilter("all")
    setDateFrom(undefined)
    setDateTo(undefined)
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-4 w-4 text-muted-foreground" />
              Stock History
            </CardTitle>
            <CardDescription>
              {total} movement{total !== 1 ? "s" : ""} recorded
            </CardDescription>
          </div>
        </div>
        {/* Filters row */}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[140px] h-9">
              <SelectValue placeholder="All types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All types</SelectItem>
              <SelectItem value="sales">Sales</SelectItem>
              <SelectItem value="received">Received</SelectItem>
              <SelectItem value="transfers">Transfers</SelectItem>
              <SelectItem value="adjustments">Adjustments</SelectItem>
            </SelectContent>
          </Select>

          <ActorComboboxInline actors={actors} value={actorFilter} onValueChange={setActorFilter} />

          <DatePickerInline value={dateFrom} onValueChange={setDateFrom} placeholder="From date" />
          <DatePickerInline value={dateTo} onValueChange={setDateTo} placeholder="To date" />

          {hasFilters && (
            <Button variant="outline" size="sm" className="h-9" onClick={clearFilters}>
              <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
              Clear
              {activeFilterCount > 1 && (
                <Badge variant="secondary" className="ml-1.5 h-4 px-1 text-[10px]">{activeFilterCount}</Badge>
              )}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <PageLoader message="Loading stock history..." />
        ) : events.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="rounded-full bg-muted p-4 mb-4">
              <Package className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-1">No stock movements</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              {hasFilters
                ? "No movements match the selected filters."
                : "Stock movements for this product will appear here."}
            </p>
            {hasFilters && (
              <Button variant="outline" size="sm" className="mt-3" onClick={clearFilters}>
                Clear all filters
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {grouped.map((group) => (
              <div key={group.date}>
                <div className="flex items-center gap-3 mb-3">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider whitespace-nowrap">
                    {group.label}
                  </h4>
                  <div className="h-px flex-1 bg-border" />
                </div>
                <div className="space-y-1">
                  {group.events.map((event) => (
                    <StockEventRow key={event.id} event={event} onViewInvoice={setPreviewInvoiceId} onViewReceipt={setPreviewReceiptId} />
                  ))}
                </div>
              </div>
            ))}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-3 border-t">
                <p className="text-xs text-muted-foreground">
                  Page {page} of {totalPages} · {total} total
                </p>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" className="h-8 w-8" disabled={page === 1} onClick={() => setPage(1)}>
                    <ChevronFirst className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-xs text-muted-foreground px-2 tabular-nums">
                    {page} / {totalPages}
                  </span>
                  <Button variant="outline" size="icon" className="h-8 w-8" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-8 w-8" disabled={page >= totalPages} onClick={() => setPage(totalPages)}>
                    <ChevronLast className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>

      <InvoicePreviewDrawer
        open={!!previewInvoiceId}
        onOpenChange={(open) => { if (!open) setPreviewInvoiceId(null) }}
        invoiceId={previewInvoiceId}
      />

      <ReceiptPreviewDrawer
        open={!!previewReceiptId}
        onOpenChange={(open) => { if (!open) setPreviewReceiptId(null) }}
        receiptId={previewReceiptId}
      />
    </Card>
  )
}

function StockEventRow({ event, onViewInvoice, onViewReceipt }: { event: StockEvent; onViewInvoice?: (id: string | null) => void; onViewReceipt?: (id: string | null) => void }) {
  const config = EVENT_CONFIG[event.reason] || EVENT_CONFIG.adjustment
  const Icon = config.icon
  const isPositive = event.quantity_delta > 0

  const friendlyLabel = event.reason === "invoice_sent" ? "Sold via invoice" :
    event.reason === "invoice_cancelled" ? "Restocked \u2014 invoice cancelled" :
    event.reason === "invoice_refunded" ? "Restocked \u2014 invoice refunded" :
    event.reason === "invoice_deleted" ? "Restocked \u2014 invoice deleted" :
    event.reason === "receive" && event.source?.type === "receipt" ? "Received via shipment" :
    event.reason === "receive" ? "Manually received" :
    event.reason === "transfer" ? "Transferred between locations" :
    event.reason === "adjustment" ? (event.quantity_delta > 0 ? "Stock adjusted (+)" : "Stock adjusted (\u2212)") :
    event.label

  return (
    <div className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors group">
      {/* Icon */}
      <div className={cn("rounded-lg p-2 shrink-0 mt-0.5", config.bgColor)}>
        <Icon className={cn("h-4 w-4", config.color)} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-medium">{friendlyLabel}</span>
          {event.source?.type === "invoice" && event.source.id && (
            <button
              onClick={() => onViewInvoice?.(event.source!.id)}
              className="text-xs text-primary hover:underline flex items-center gap-1 cursor-pointer"
            >
              <FileText className="h-3 w-3" />
              {event.source.label}
            </button>
          )}
          {event.source?.type === "receipt" && event.source.id && (
            <button
              onClick={() => onViewReceipt?.(event.source!.id)}
              className="text-xs text-primary hover:underline flex items-center gap-1 cursor-pointer"
            >
              <ArrowDownToLine className="h-3 w-3" />
              {event.source.label}
            </button>
          )}
          {event.notes && (
            <span className="text-xs text-muted-foreground italic truncate max-w-[200px]" title={event.notes}>
              — {event.notes}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
          {/* Location info */}
          {event.reason === "transfer" && event.location_from && event.location_to ? (
            <span className="flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {event.location_from.name} → {event.location_to.name}
            </span>
          ) : (
            <>
              {event.location_from && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {event.location_from.name}
                </span>
              )}
              {event.location_to && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {event.location_to.name}
                </span>
              )}
            </>
          )}

          {/* Actor */}
          {event.actor && (
            <span className="flex items-center gap-1">
              <User className="h-3 w-3" />
              {event.actor.name}
            </span>
          )}

          {/* Time */}
          <span className="flex items-center gap-1" title={formatDateTime(event.occurred_at)}>
            <Clock className="h-3 w-3" />
            {formatRelativeTime(event.occurred_at)}
          </span>
        </div>
      </div>

      {/* Quantity delta */}
      <div className="shrink-0 text-right">
        <Badge
          variant="outline"
          className={cn(
            "font-mono text-sm font-semibold tabular-nums px-2.5",
            isPositive
              ? "text-green-700 dark:text-green-400 border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/30"
              : "text-red-700 dark:text-red-400 border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30"
          )}
        >
          {isPositive ? "+" : ""}
          {event.quantity_delta}
        </Badge>
      </div>
    </div>
  )
}

function ActorComboboxInline({
  actors,
  value,
  onValueChange,
}: {
  actors: StockActor[]
  value: string
  onValueChange: (value: string) => void
}) {
  const [open, setOpen] = React.useState(false)
  const options = [{ value: "all", label: "All users" }, ...actors.map((a) => ({ value: a.id, label: a.name }))]
  const selected = options.find((o) => o.value === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("w-[160px] justify-between font-normal h-9", !value && "text-muted-foreground")}
        >
          <span className="truncate">{selected?.label || "All users"}</span>
          <ChevronDownIcon className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[200px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search users..." />
          <CommandList>
            <CommandEmpty>No user found.</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.label}
                  onSelect={() => {
                    onValueChange(option.value === value ? "all" : option.value)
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

function DatePickerInline({
  value,
  onValueChange,
  placeholder,
}: {
  value: Date | undefined
  onValueChange: (date: Date | undefined) => void
  placeholder: string
}) {
  const [open, setOpen] = React.useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn("w-[150px] justify-start font-normal h-9", !value && "text-muted-foreground")}
        >
          <CalendarIcon className="mr-2 h-3.5 w-3.5" />
          {value ? format(value, "MM/dd/yyyy") : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          onSelect={(date) => { onValueChange(date); setOpen(false) }}
          defaultMonth={value}
        />
        <div className="flex items-center justify-between border-t px-3 py-2">
          <Button variant="ghost" size="sm" onClick={() => { onValueChange(undefined); setOpen(false) }}>Clear</Button>
          <Button variant="ghost" size="sm" onClick={() => { onValueChange(new Date()); setOpen(false) }}>Today</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
