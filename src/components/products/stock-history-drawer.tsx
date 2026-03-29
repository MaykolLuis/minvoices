"use client"

import * as React from "react"
import { format } from "date-fns"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"
import { PageLoader } from "@/components/ui/page-loader"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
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
import {
  FileText,
  Loader2,
  ChevronLeft,
  ChevronRight,
  User,
  MapPin,
  Clock,
  Package,
  XIcon,
  CheckIcon,
  ChevronDownIcon,
  CalendarIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  type StockEvent,
  type StockActor,
  EVENT_CONFIG,
  formatRelativeTime,
  formatDateTime,
} from "@/components/products/product-details/product-stock-history"

interface StockHistoryDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  productId: string | null
  productName?: string
}

export function StockHistoryDrawer({
  open,
  onOpenChange,
  productId,
  productName,
}: StockHistoryDrawerProps) {
  const [events, setEvents] = React.useState<StockEvent[]>([])
  const [loading, setLoading] = React.useState(true)
  const [typeFilter, setTypeFilter] = React.useState("all")
  const [actorFilter, setActorFilter] = React.useState("all")
  const [dateFrom, setDateFrom] = React.useState<Date | undefined>(undefined)
  const [dateTo, setDateTo] = React.useState<Date | undefined>(undefined)
  const [actors, setActors] = React.useState<StockActor[]>([])
  const [page, setPage] = React.useState(1)
  const [previewInvoiceId, setPreviewInvoiceId] = React.useState<string | null>(null)
  const [totalPages, setTotalPages] = React.useState(1)
  const [total, setTotal] = React.useState(0)

  const fetchHistory = React.useCallback(async () => {
    if (!productId) return
    setLoading(true)
    try {
      const params = new URLSearchParams({
        limit: "20",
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
    if (open && productId) {
      fetchHistory()
    } else {
      setEvents([])
      setTotal(0)
      setPage(1)
      setTypeFilter("all")
      setActorFilter("all")
      setDateFrom(undefined)
      setDateTo(undefined)
      setActors([])
    }
  }, [open, productId, fetchHistory])

  React.useEffect(() => {
    setPage(1)
  }, [typeFilter, actorFilter, dateFrom, dateTo])

  const hasFilters = typeFilter !== "all" || actorFilter !== "all" || !!dateFrom || !!dateTo

  const clearFilters = () => {
    setTypeFilter("all")
    setActorFilter("all")
    setDateFrom(undefined)
    setDateTo(undefined)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <Package className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <SheetTitle className="text-lg font-semibold">Stock History</SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                {productName ? (
                  <>{productName} · {total} movement{total !== 1 ? "s" : ""}</>
                ) : (
                  <>{total} movement{total !== 1 ? "s" : ""} recorded</>
                )}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {/* Filters */}
        <div className="px-6 py-3 border-b space-y-2">
          <div className="flex items-center gap-2">
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[130px] h-9">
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

            <ActorCombobox
              actors={actors}
              value={actorFilter}
              onValueChange={setActorFilter}
            />

            {hasFilters && (
              <Button variant="ghost" size="sm" className="h-9 ml-auto" onClick={clearFilters}>
                <XIcon className="mr-1.5 h-3.5 w-3.5" />
                Clear
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <DatePickerCompact
              value={dateFrom}
              onValueChange={setDateFrom}
              placeholder="From date"
            />

            <DatePickerCompact
              value={dateTo}
              onValueChange={setDateTo}
              placeholder="To date"
            />
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-6">
            {loading ? (
              <PageLoader message="Loading stock history..." />
            ) : events.length === 0 ? (
              <div className="text-center py-8 border-2 border-dashed border-muted rounded-xl">
                <Package className="size-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  {hasFilters ? "No movements match the selected filters" : "No stock movements yet"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {hasFilters ? "Try adjusting your filters" : "Stock movements will appear here"}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {events.map((event) => (
                  <DrawerEventRow key={event.id} event={event} onViewInvoice={setPreviewInvoiceId} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {total > 0 && (
              <>
                <span>
                  {(page - 1) * 20 + 1}-{Math.min(page * 20, total)} of {total}
                </span>
                {totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <Button variant="outline" size="icon" className="h-8 w-8" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="icon" className="h-8 w-8" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                      <ChevronRight className="h-4 w-4" />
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

function ActorCombobox({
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
          className={cn("w-[150px] justify-between font-normal h-9", !value && "text-muted-foreground")}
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

function DatePickerCompact({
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
          className={cn("w-[140px] justify-start font-normal h-9", !value && "text-muted-foreground")}
        >
          <CalendarIcon className="mr-2 h-3.5 w-3.5" />
          {value ? format(value, "MM/dd/yyyy") : <span className="text-xs">{placeholder}</span>}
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

function DrawerEventRow({ event, onViewInvoice }: { event: StockEvent; onViewInvoice?: (id: string | null) => void }) {
  const config = EVENT_CONFIG[event.reason] || EVENT_CONFIG.adjustment
  const Icon = config.icon
  const isPositive = event.quantity_delta > 0

  return (
    <div className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors">
      <div className={cn("rounded-md p-1.5 shrink-0 mt-0.5", config.bgColor)}>
        <Icon className={cn("h-3.5 w-3.5", config.color)} />
      </div>
      <div className="flex-1 min-w-0 space-y-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-sm font-medium">{event.label}</span>
          {event.source?.type === "invoice" && event.source.id && (
            <button
              onClick={() => onViewInvoice?.(event.source!.id)}
              className="text-xs text-primary hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              <FileText className="h-3 w-3" />
              {event.source.label}
            </button>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground flex-wrap">
          {event.reason === "transfer" && event.location_from && event.location_to ? (
            <span className="flex items-center gap-0.5">
              <MapPin className="h-2.5 w-2.5" />
              {event.location_from.name} → {event.location_to.name}
            </span>
          ) : (
            <>
              {event.location_from && (
                <span className="flex items-center gap-0.5">
                  <MapPin className="h-2.5 w-2.5" />
                  {event.location_from.name}
                </span>
              )}
              {event.location_to && (
                <span className="flex items-center gap-0.5">
                  <MapPin className="h-2.5 w-2.5" />
                  {event.location_to.name}
                </span>
              )}
            </>
          )}
          {event.actor && (
            <span className="flex items-center gap-0.5">
              <User className="h-2.5 w-2.5" />
              {event.actor.name}
            </span>
          )}
          <span className="flex items-center gap-0.5" title={formatDateTime(event.occurred_at)}>
            <Clock className="h-2.5 w-2.5" />
            {formatRelativeTime(event.occurred_at)}
          </span>
        </div>
        {event.notes && (
          <p className="text-[11px] text-muted-foreground italic truncate">{event.notes}</p>
        )}
      </div>
      <Badge
        variant="outline"
        className={cn(
          "font-mono text-xs font-semibold tabular-nums px-2 shrink-0",
          isPositive
            ? "text-green-700 dark:text-green-400 border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/30"
            : "text-red-700 dark:text-red-400 border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30"
        )}
      >
        {isPositive ? "+" : ""}{event.quantity_delta}
      </Badge>
    </div>
  )
}
