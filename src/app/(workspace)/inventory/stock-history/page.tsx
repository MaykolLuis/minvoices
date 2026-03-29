"use client"

import * as React from "react"
import { format } from "date-fns"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination"
import {
  Package,
  Search,
  Loader2,
  FileText,
  MapPin,
  User,
  Clock,
  ArrowDownToLine,
  ChevronFirstIcon,
  ChevronLastIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  RotateCcw,
  X,
  CheckIcon,
  ChevronDownIcon,
  CalendarIcon,
} from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { UserInspectDialog, type InspectUserData } from "@/components/users/user-inspect-dialog"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"
import { ReceiptPreviewDrawer } from "@/components/ui/receipt-preview-drawer"
import { cn } from "@/lib/utils"
import {
  type StockEvent,
  type StockActor,
  EVENT_CONFIG,
  formatRelativeTime,
  formatDateTime,
} from "@/components/products/product-details/product-stock-history"

interface TrackedProduct {
  id: string
  name: string
  sku: string | null
  stock_on_hand: number
  image_path: string | null
  thumbnail_path: string | null
  type: string
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

export default function StockHistoryPage() {
  const { user } = useCurrentUser()

  // Product search
  const [searchQuery, setSearchQuery] = React.useState("")
  const [searchResults, setSearchResults] = React.useState<TrackedProduct[]>([])
  const [searchLoading, setSearchLoading] = React.useState(false)
  const [showResults, setShowResults] = React.useState(false)
  const searchRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  // Selected product
  const [selectedProduct, setSelectedProduct] = React.useState<TrackedProduct | null>(null)

  // Stock history
  const [events, setEvents] = React.useState<StockEvent[]>([])
  const [loading, setLoading] = React.useState(false)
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

  // Inspect user dialog
  const [inspectUser, setInspectUser] = React.useState<InspectUserData | null>(null)
  const [inspectUserOpen, setInspectUserOpen] = React.useState(false)

  // Search products
  const searchTimerRef = React.useRef<NodeJS.Timeout | null>(null)

  const searchProducts = React.useCallback(async (query: string) => {
    if (query.trim().length < 1) {
      setSearchResults([])
      setShowResults(false)
      return
    }
    setSearchLoading(true)
    try {
      const res = await fetch(`/api/products?search=${encodeURIComponent(query)}&trackInventoryOnly=true&limit=10`)
      if (res.ok) {
        const data = await res.json()
        setSearchResults(data.products || [])
        setShowResults(true)
      }
    } catch {
      /* ignore */
    } finally {
      setSearchLoading(false)
    }
  }, [])

  const handleSearchChange = (value: string) => {
    setSearchQuery(value)
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current)
    searchTimerRef.current = setTimeout(() => searchProducts(value), 300)
  }

  const selectProduct = (product: TrackedProduct) => {
    setSelectedProduct(product)
    setSearchQuery("")
    setShowResults(false)
    setPage(1)
    setTypeFilter("all")
    setActorFilter("all")
    setDateFrom(undefined)
    setDateTo(undefined)
  }

  const clearProduct = () => {
    setSelectedProduct(null)
    setEvents([])
    setTotal(0)
    setActors([])
    setPage(1)
    setTypeFilter("all")
    setActorFilter("all")
    setDateFrom(undefined)
    setDateTo(undefined)
    setTimeout(() => inputRef.current?.focus(), 100)
  }

  // Close search results on outside click
  React.useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowResults(false)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  // Fetch stock history for selected product
  const fetchHistory = React.useCallback(async () => {
    if (!selectedProduct) return
    setLoading(true)
    try {
      const params = new URLSearchParams({
        limit: "25",
        page: String(page),
      })
      if (typeFilter !== "all") params.set("type", typeFilter)
      if (actorFilter !== "all") params.set("actorId", actorFilter)
      if (dateFrom) params.set("dateFrom", format(dateFrom, "yyyy-MM-dd"))
      if (dateTo) params.set("dateTo", format(dateTo, "yyyy-MM-dd"))

      const res = await fetch(`/api/products/${selectedProduct.id}/stock-history?${params}`)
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
  }, [selectedProduct, page, typeFilter, actorFilter, dateFrom, dateTo])

  React.useEffect(() => {
    if (selectedProduct) fetchHistory()
  }, [selectedProduct, fetchHistory])

  React.useEffect(() => {
    setPage(1)
  }, [typeFilter, actorFilter, dateFrom, dateTo])

  const hasFilters = typeFilter !== "all" || actorFilter !== "all" || !!dateFrom || !!dateTo
  const activeFilterCount = [typeFilter !== "all", actorFilter !== "all", !!dateFrom, !!dateTo].filter(Boolean).length

  const clearFilters = () => {
    setTypeFilter("all")
    setActorFilter("all")
    setDateFrom(undefined)
    setDateTo(undefined)
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Inventory", href: "/inventory/stock" }, { label: "Stock History" }]} />

      <section className="space-y-6 p-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold text-foreground">Stock History</h1>
          <p className="text-sm text-muted-foreground">
            Search for a product by name or SKU to view its stock movement history.
          </p>
        </div>

        {/* Product Search */}
        <div className="space-y-4">
          <div className="relative" ref={searchRef}>
            {selectedProduct ? (
              <div className="flex items-center gap-3 rounded-lg border bg-muted/30 px-4 py-3">
                <Package className="size-5 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{selectedProduct.name}</p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {selectedProduct.sku && <span className="font-mono">SKU: {selectedProduct.sku}</span>}
                    <span>Stock: {selectedProduct.stock_on_hand}</span>
                  </div>
                </div>
                <Button variant="ghost" size="icon" className="shrink-0 h-8 w-8" onClick={clearProduct}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <>
                <div className="relative">
                  <Input
                    ref={inputRef}
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    onFocus={() => { if (searchResults.length > 0) setShowResults(true) }}
                    placeholder="Search by product name or SKU..."
                    className="pl-10 h-11"
                  />
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    {searchLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                    ) : (
                      <Search className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                </div>
                {showResults && searchResults.length > 0 && (
                  <div className="absolute z-50 w-full mt-1 rounded-lg border bg-popover shadow-lg max-h-80 overflow-y-auto">
                    {searchResults.map((product) => (
                      <button
                        key={product.id}
                        className="flex items-center gap-3 w-full px-4 py-3 text-left hover:bg-accent transition-colors"
                        onClick={() => selectProduct(product)}
                      >
                        <Package className="size-4 text-muted-foreground shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{product.name}</p>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground">
                            {product.sku && <span className="font-mono">SKU: {product.sku}</span>}
                            <span>Stock: {product.stock_on_hand}</span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {showResults && searchQuery.trim().length > 0 && searchResults.length === 0 && !searchLoading && (
                  <div className="absolute z-50 w-full mt-1 rounded-lg border bg-popover shadow-lg p-6 text-center">
                    <p className="text-sm text-muted-foreground">No tracked products found matching &ldquo;{searchQuery}&rdquo;</p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Filters (only when a product is selected) */}
          {selectedProduct && (
            <div className="flex flex-wrap items-center gap-2">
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

              <PageActorCombobox actors={actors} value={actorFilter} onValueChange={setActorFilter} />

              <PageDatePicker value={dateFrom} onValueChange={setDateFrom} placeholder="From date" />
              <PageDatePicker value={dateTo} onValueChange={setDateTo} placeholder="To date" />

              {hasFilters && (
                <Button variant="outline" size="sm" className="h-9" onClick={clearFilters}>
                  <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                  Clear
                  {activeFilterCount > 1 && (
                    <Badge variant="secondary" className="ml-1.5 h-4 px-1 text-[10px]">{activeFilterCount}</Badge>
                  )}
                </Button>
              )}
              <div className="ml-auto text-sm text-muted-foreground">
                {total} movement{total !== 1 ? "s" : ""}
              </div>
            </div>
          )}
        </div>

        {/* Content */}
        {!selectedProduct ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25 mb-4">
              <Search className="size-8 text-muted-foreground/50" />
            </div>
            <h3 className="text-lg font-semibold mb-1">Search for a product</h3>
            <p className="text-sm text-muted-foreground max-w-md">
              Enter a product name or SKU above to view its stock movement history.
            </p>
          </div>
        ) : loading ? (
          <PageLoader message="Loading stock history..." />
        ) : events.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="rounded-full bg-muted p-4 mb-4">
              <Package className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-1">No stock movements</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              {hasFilters
                ? "No movements match the selected filters."
                : "No stock movements have been recorded for this product yet."}
            </p>
            {hasFilters && (
              <Button variant="outline" size="sm" className="mt-3" onClick={clearFilters}>
                Clear all filters
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Table */}
            <div className="overflow-hidden rounded-md border bg-background">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[50px]">Type</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="w-[160px]">Location</TableHead>
                    <TableHead className="w-[180px]">By</TableHead>
                    <TableHead className="w-[140px]">Date</TableHead>
                    <TableHead className="w-[90px] text-right">Qty</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {events.map((event) => {
                    const config = EVENT_CONFIG[event.reason] || EVENT_CONFIG.adjustment
                    const Icon = config.icon
                    const isPositive = event.quantity_delta > 0

                    return (
                      <TableRow key={event.id}>
                        <TableCell>
                          <div className={cn("rounded-md p-1.5 w-fit", config.bgColor)}>
                            <Icon className={cn("h-3.5 w-3.5", config.color)} />
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium">
                                {event.reason === "invoice_sent" ? "Sold via invoice" :
                                 event.reason === "invoice_cancelled" ? "Restocked — invoice cancelled" :
                                 event.reason === "invoice_refunded" ? "Restocked — invoice refunded" :
                                 event.reason === "invoice_deleted" ? "Restocked — invoice deleted" :
                                 event.reason === "receive" && event.source?.type === "receipt" ? "Received via shipment" :
                                 event.reason === "receive" ? "Manually received" :
                                 event.reason === "transfer" ? "Transferred between locations" :
                                 event.reason === "adjustment" ? (event.quantity_delta > 0 ? "Stock adjusted (+)" : "Stock adjusted (−)") :
                                 event.label}
                              </span>
                              {event.source?.type === "invoice" && event.source.id && (
                                <button
                                  onClick={() => setPreviewInvoiceId(event.source!.id)}
                                  className="text-xs text-primary hover:underline flex items-center gap-0.5 cursor-pointer"
                                >
                                  <FileText className="h-3 w-3" />
                                  {event.source.label}
                                </button>
                              )}
                              {event.source?.type === "receipt" && event.source.id && (
                                <button
                                  onClick={() => setPreviewReceiptId(event.source!.id)}
                                  className="text-xs text-primary hover:underline flex items-center gap-0.5 cursor-pointer"
                                >
                                  <ArrowDownToLine className="h-3 w-3" />
                                  {event.source.label}
                                </button>
                              )}
                            </div>
                            {event.notes && (
                              <p className="text-xs text-muted-foreground italic truncate max-w-[300px]">{event.notes}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {event.reason === "transfer" && event.location_from && event.location_to ? (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span className="truncate">{event.location_from.name} → {event.location_to.name}</span>
                            </div>
                          ) : event.location_from ? (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span className="truncate">{event.location_from.name}</span>
                            </div>
                          ) : event.location_to ? (
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <MapPin className="h-3 w-3 shrink-0" />
                              <span className="truncate">{event.location_to.name}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {event.actor ? (
                            <button
                              type="button"
                              className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
                              onClick={() => { setInspectUser({ name: event.actor!.name, email: event.actor!.email, image: event.actor!.image, userId: event.actor!.id }); setInspectUserOpen(true) }}
                            >
                              <Avatar className="size-6">
                                {event.actor.image && (
                                  <AvatarImage src={event.actor.image} alt={event.actor.name} />
                                )}
                                <AvatarFallback className="text-[10px] font-medium bg-primary/10 text-primary">
                                  {getInitials(event.actor.name)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0 text-left">
                                <p className="text-xs font-medium truncate leading-tight">{event.actor.name}</p>
                                {event.actor.email && (
                                  <p className="text-[10px] text-muted-foreground truncate leading-tight">{event.actor.email}</p>
                                )}
                              </div>
                            </button>
                          ) : (
                            <span className="text-xs text-muted-foreground">System</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="text-xs text-muted-foreground" title={formatDateTime(event.occurred_at)}>
                            {formatRelativeTime(event.occurred_at)}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant="outline"
                            className={cn(
                              "font-mono text-xs font-semibold tabular-nums px-2",
                              isPositive
                                ? "text-green-700 dark:text-green-400 border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/30"
                                : "text-red-700 dark:text-red-400 border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/30"
                            )}
                          >
                            {isPositive ? "+" : ""}{event.quantity_delta}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between gap-8">
                <div className="flex items-center gap-3">
                  <span className="text-sm text-muted-foreground whitespace-nowrap">
                    Page {page} of {totalPages} · {total} total
                  </span>
                </div>
                <div>
                  <Pagination>
                    <PaginationContent>
                      <PaginationItem>
                        <Button size="icon" variant="outline" disabled={page === 1} onClick={() => setPage(1)}>
                          <ChevronFirstIcon size={16} />
                        </Button>
                      </PaginationItem>
                      <PaginationItem>
                        <Button size="icon" variant="outline" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                          <ChevronLeftIcon size={16} />
                        </Button>
                      </PaginationItem>
                      <PaginationItem>
                        <Button size="icon" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                          <ChevronRightIcon size={16} />
                        </Button>
                      </PaginationItem>
                      <PaginationItem>
                        <Button size="icon" variant="outline" disabled={page >= totalPages} onClick={() => setPage(totalPages)}>
                          <ChevronLastIcon size={16} />
                        </Button>
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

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

      <UserInspectDialog open={inspectUserOpen} onOpenChange={setInspectUserOpen} user={inspectUser} />
    </div>
  )
}

function PageActorCombobox({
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

function PageDatePicker({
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
