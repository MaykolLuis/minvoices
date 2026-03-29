"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import {
  type ColumnDef,
  type ColumnFiltersState,
  type FilterFn,
  type SortingState,
  type PaginationState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { UserInspectDialog, type InspectUserData } from "@/components/users/user-inspect-dialog"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import {
  ArrowDownToLine, ArrowUpFromLine, ArrowRightLeft, FileText, SlidersHorizontal,
  ChevronUpIcon, ChevronDownIcon, ChevronFirstIcon, ChevronLastIcon, ChevronLeftIcon, ChevronRightIcon,
  ListFilterIcon, CircleXIcon, Columns3Icon, FilterIcon, RotateCcwIcon, ClipboardList, CalendarIcon, Archive,
  MapPin, StickyNote,
} from "lucide-react"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { LocationFilterCombobox } from "@/components/ui/location-filter-combobox"
import { Calendar } from "@/components/ui/calendar"
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"
import { InvoicePdfDialog } from "@/components/ui/invoice-pdf-dialog"
import { ShipmentDetailDrawer } from "@/components/inventory/shipment-detail-drawer"

interface Movement {
  id: string
  business_id: string
  product_id: string
  product_name: string | null
  product_sku: string | null
  invoice_id: string | null
  movement_type: "decrease" | "increase"
  quantity: number
  reason: string
  notes: string | null
  created_by: string | null
  created_by_name: string | null
  created_by_email: string | null
  created_by_image: string | null
  location_id_from: string | null
  location_id_to: string | null
  location_from_name: string | null
  location_to_name: string | null
  source_type: string | null
  source_id: string | null
  invoice_number: string | null
  receipt_number: string | null
  created_at: string
}

interface Location {
  id: string
  name: string
}

const SOURCE_TYPE_OPTIONS = [
  { value: "all", label: "All types" },
  { value: "receive", label: "Receive" },
  { value: "receipt", label: "Shipment" },
  { value: "manual", label: "Adjustment" },
  { value: "transfer", label: "Transfer" },
  { value: "invoice", label: "Invoice" },
]

function getMovementIcon(sourceType: string | null, movementType: string) {
  if (sourceType === "transfer") return <ArrowRightLeft className="size-3.5" />
  if (sourceType === "invoice") return <FileText className="size-3.5" />
  if (sourceType === "receipt") return <ArrowDownToLine className="size-3.5" />
  if (sourceType === "manual") return <SlidersHorizontal className="size-3.5" />
  if (movementType === "increase") return <ArrowDownToLine className="size-3.5" />
  return <ArrowUpFromLine className="size-3.5" />
}

function getMovementLabel(m: Movement): string {
  if (m.source_type === "transfer") return "Transfer"
  if (m.source_type === "invoice") return m.movement_type === "decrease" ? "Invoice deduction" : "Invoice restock"
  if (m.source_type === "receipt") return "Shipment received"
  if (m.source_type === "receive") return "Received"
  if (m.source_type === "manual") return m.movement_type === "increase" ? "Adjustment (+)" : "Adjustment (−)"
  const base = m.reason.split(":")[0].replace(/_/g, " ")
  return base.charAt(0).toUpperCase() + base.slice(1)
}

function getLocationLabel(m: Movement): string {
  if (m.source_type === "transfer") {
    if (m.location_from_name && m.location_to_name) return `${m.location_from_name} → ${m.location_to_name}`
    if (m.location_from_name) return `From: ${m.location_from_name}`
    if (m.location_to_name) return `To: ${m.location_to_name}`
  }
  return m.location_from_name || m.location_to_name || "—"
}

const multiColumnFilterFn: FilterFn<Movement> = (row, _columnId, filterValue) => {
  const content = `${row.original.product_name || ""} ${row.original.product_sku || ""}`.toLowerCase()
  return content.includes((filterValue ?? "").toLowerCase().trim())
}

const typeFilterFn: FilterFn<Movement> = (row, _columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true
  return filterValue.includes(row.original.source_type || "unknown")
}

export default function MovementsPage() {
  const tableId = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const { user } = useCurrentUser()

  const [movements, setMovements] = React.useState<Movement[]>([])
  const [locations, setLocations] = React.useState<Location[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  // Inspect user dialog
  const [inspectUser, setInspectUser] = React.useState<InspectUserData | null>(null)
  const [inspectUserOpen, setInspectUserOpen] = React.useState(false)

  // Invoice preview drawer
  const [previewInvoiceId, setPreviewInvoiceId] = React.useState<string | null>(null)
  const [pdfInvoiceId, setPdfInvoiceId] = React.useState<string | null>(null)
  const [pdfMode, setPdfMode] = React.useState<"pdf" | "print">("pdf")

  // Shipment detail drawer
  const [shipmentReceiptId, setShipmentReceiptId] = React.useState<string | null>(null)
  const [shipmentDrawerOpen, setShipmentDrawerOpen] = React.useState(false)

  // URL search params for deep-linking (e.g. from stock take detail)
  const searchParams = useSearchParams()
  const urlLocation = searchParams.get("location")
  const urlAfter = searchParams.get("after")

  // Server-side filters (date range, location - need re-fetch)
  const [filterLocationId, setFilterLocationId] = React.useState(urlLocation || "all")
  const [filterDateFrom, setFilterDateFrom] = React.useState<Date | undefined>(
    urlAfter ? new Date(urlAfter) : undefined
  )
  const [filterDateTo, setFilterDateTo] = React.useState<Date | undefined>(undefined)
  const [showArchived, setShowArchived] = React.useState(false)

  const prefs = useTablePreferences({ pageKey: "ws_inventory_movements", defaultPageSize: 25 })

  // TanStack state
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState({})
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 25 })

  React.useEffect(() => {
    if (prefs.loaded) {
      setPagination(prev => ({ ...prev, pageSize: prefs.pageSize }))
      setColumnVisibility(prefs.columnVisibility)
    }
  }, [prefs.loaded, prefs.pageSize, prefs.columnVisibility])

  const fetchLocations = React.useCallback(async () => {
    try {
      const res = await fetch("/api/storage-locations?includeInactive=true")
      if (res.ok) { const data = await res.json(); setLocations(data.locations || []) }
    } catch { /* ignore */ }
  }, [])

  const fetchMovements = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams({ limit: "500", offset: "0" })
      if (filterLocationId !== "all") params.set("locationId", filterLocationId)
      if (filterDateFrom) params.set("dateFrom", format(filterDateFrom, "yyyy-MM-dd"))
      if (filterDateTo) params.set("dateTo", format(filterDateTo, "yyyy-MM-dd"))
      if (showArchived) params.set("includeArchived", "true")

      const res = await fetch(`/api/inventory-movements?${params}`)
      if (res.ok) { const data = await res.json(); setMovements(data.movements || []) }
    } catch { /* ignore */ } finally {
      setIsLoading(false)
    }
  }, [filterLocationId, filterDateFrom, filterDateTo, showArchived])

  React.useEffect(() => { fetchLocations() }, [fetchLocations])
  React.useEffect(() => { fetchMovements() }, [fetchMovements])

  // Columns
  const columns = React.useMemo<ColumnDef<Movement>[]>(() => [
    {
      id: "icon", enableHiding: false, enableSorting: false, size: 44,
      header: () => null,
      cell: ({ row }) => (
        <div className={cn(
          "flex items-center justify-center size-7 rounded-full",
          row.original.movement_type === "increase"
            ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
            : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
        )}>
          {getMovementIcon(row.original.source_type, row.original.movement_type)}
        </div>
      ),
    },
    {
      accessorKey: "created_at", header: "Date", size: 150, enableHiding: false,
      cell: ({ row }) => (
        <span className="text-sm whitespace-nowrap">
          {new Date(row.original.created_at).toLocaleDateString()}
          <span className="text-muted-foreground ml-1.5 text-xs">
            {new Date(row.original.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </span>
      ),
    },
    {
      id: "product", accessorFn: (row) => row.product_name || "",
      header: "Product", filterFn: multiColumnFilterFn, size: 200,
      cell: ({ row }) => (
        <div>
          <p className="text-sm font-medium">{row.original.product_name || "Unknown"}</p>
          {row.original.product_sku && <p className="text-xs text-muted-foreground">{row.original.product_sku}</p>}
        </div>
      ),
    },
    {
      id: "type",
      accessorFn: (row) => row.source_type || "unknown",
      header: "Type", filterFn: typeFilterFn, size: 150,
      cell: ({ row }) => (
        <Badge variant="outline" className={cn("text-xs",
          row.original.movement_type === "increase"
            ? "border-green-200 text-green-700 dark:border-green-800 dark:text-green-400"
            : "border-red-200 text-red-700 dark:border-red-800 dark:text-red-400"
        )}>
          {getMovementLabel(row.original)}
        </Badge>
      ),
    },
    {
      id: "location", header: "Location", size: 160,
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <MapPin className="size-3.5 text-muted-foreground shrink-0" />
          <span className="text-sm text-muted-foreground">{getLocationLabel(row.original)}</span>
        </div>
      ),
    },
    {
      accessorKey: "quantity", header: "Qty", size: 80,
      cell: ({ row }) => (
        <span className={cn("font-semibold tabular-nums text-sm",
          row.original.movement_type === "increase" ? "text-green-600" : "text-red-600"
        )}>
          {row.original.movement_type === "increase" ? "+" : "−"}{row.original.quantity}
        </span>
      ),
    },
    {
      accessorKey: "reason", header: "Reason", size: 180,
      cell: ({ row }) => {
        const m = row.original
        const reasonLabel = m.reason.split(":")[0].replace(/_/g, " ")
        const isInvoiceMovement = m.source_type === "invoice" && m.invoice_id
        const isReceiptMovement = m.source_type === "receipt" && m.source_id
        return (
          <div className="flex items-center gap-1.5">
            <div className="text-sm text-muted-foreground max-w-[140px] truncate">
              {reasonLabel}
            </div>
            {isInvoiceMovement && m.invoice_number && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setPreviewInvoiceId(m.invoice_id) }}
                    className="inline-flex items-center gap-0.5 text-xs text-primary cursor-pointer hover:underline"
                  >
                    <FileText className="size-3 shrink-0" />
                    <span className="truncate max-w-[100px]">{m.invoice_number}</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs">
                  Invoice {m.invoice_number}
                </TooltipContent>
              </Tooltip>
            )}
            {isReceiptMovement && m.receipt_number && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setShipmentReceiptId(m.source_id); setShipmentDrawerOpen(true) }}
                    className="inline-flex items-center gap-0.5 text-xs text-primary cursor-pointer hover:underline"
                  >
                    <ArrowDownToLine className="size-3 shrink-0" />
                    <span className="truncate max-w-[100px]">{m.receipt_number}</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs">
                  Shipment {m.receipt_number}
                </TooltipContent>
              </Tooltip>
            )}
            {m.notes && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <StickyNote className="size-3.5 text-muted-foreground/60 shrink-0 cursor-help" />
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs text-xs">
                  {m.notes}
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        )
      },
    },
    {
      id: "created_by_name", accessorFn: (row) => row.created_by_name || "System",
      header: "By", size: 180,
      cell: ({ row }) => {
        const r = row.original
        if (!r.created_by_name) return <span className="text-xs text-muted-foreground">System</span>
        const initials = r.created_by_name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
        return (
          <button
            type="button"
            className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
            onClick={() => { setInspectUser({ name: r.created_by_name!, email: r.created_by_email, image: r.created_by_image, userId: r.created_by }); setInspectUserOpen(true) }}
          >
            <Avatar className="size-6">
              {r.created_by_image && <AvatarImage src={r.created_by_image} alt={r.created_by_name} />}
              <AvatarFallback className="text-[10px] font-medium bg-primary/10 text-primary">{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 text-left">
              <p className="text-xs font-medium truncate leading-tight">{r.created_by_name}</p>
              {r.created_by_email && <p className="text-[10px] text-muted-foreground truncate leading-tight">{r.created_by_email}</p>}
            </div>
          </button>
        )
      },
    },
  ], [])

  const table = useReactTable({
    data: movements, columns,
    state: { sorting, columnFilters, columnVisibility, rowSelection, pagination },
    enableSortingRemoval: false,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: (updater) => { const next = typeof updater === 'function' ? updater(columnVisibility) : updater; setColumnVisibility(next); prefs.onColumnVisibilityChange(next) },
    onRowSelectionChange: setRowSelection,
    onPaginationChange: (updater) => { const next = typeof updater === 'function' ? updater(pagination) : updater; setPagination(next); if (next.pageSize !== pagination.pageSize) prefs.onPageSizeChange(next.pageSize) },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const searchValue = (table.getColumn("product")?.getFilterValue() as string) ?? ""
  const selectedTypes = (table.getColumn("type")?.getFilterValue() as string[]) ?? []
  const uniqueTypes = React.useMemo(() => SOURCE_TYPE_OPTIONS.filter(o => o.value !== "all").map(o => o.value), [])
  const hasActiveFilters = columnFilters.length > 0 || filterLocationId !== "all" || !!filterDateFrom || !!filterDateTo

  const handleTypeChange = (checked: boolean, value: string) => {
    const current = (table.getColumn("type")?.getFilterValue() as string[]) ?? []
    const next = checked ? [...current, value] : current.filter(item => item !== value)
    table.getColumn("type")?.setFilterValue(next.length ? next : undefined)
  }

  const handleClearFilters = () => {
    setColumnFilters([])
    table.getColumn("product")?.setFilterValue("")
    table.getColumn("type")?.setFilterValue(undefined)
    setFilterLocationId("all")
    setFilterDateFrom(undefined)
    setFilterDateTo(undefined)
    if (inputRef.current) { inputRef.current.value = ""; inputRef.current.focus() }
  }

  if (isLoading && movements.length === 0) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Inventory", href: "/inventory/stock" }, { label: "Movements" }]} />
        <PageLoader message="Loading movements..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Inventory", href: "/inventory/stock" }, { label: "Movements" }]} />

      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Inventory Movements</h1>
            <p className="text-sm text-muted-foreground">
              Complete ledger of all stock changes. {movements.length} total movement{movements.length !== 1 ? "s" : ""}.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Input ref={inputRef} value={searchValue} onChange={(e) => table.getColumn("product")?.setFilterValue(e.target.value)} placeholder="Search by product..." className={cn("peer min-w-60 ps-9", Boolean(searchValue) && "pe-9")} />
              <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50"><ListFilterIcon aria-hidden="true" size={16} /></div>
              {Boolean(searchValue) && (
                <button aria-label="Clear filter" className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => { table.getColumn("product")?.setFilterValue(""); inputRef.current?.focus() }} type="button"><CircleXIcon aria-hidden="true" size={16} /></button>
              )}
            </div>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline"><FilterIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />Type{selectedTypes.length > 0 && <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">{selectedTypes.length}</span>}</Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-auto min-w-36 p-3">
                <div className="space-y-3">
                  <div className="font-medium text-muted-foreground text-xs">Movement Type</div>
                  <div className="space-y-3">
                    {uniqueTypes.map((value, i) => {
                      const label = SOURCE_TYPE_OPTIONS.find(o => o.value === value)?.label || value
                      const count = movements.filter(m => (m.source_type || "unknown") === value).length
                      return (
                        <div className="flex items-center gap-2" key={value}>
                          <Checkbox checked={selectedTypes.includes(value)} id={`${tableId}-type-${i}`} onCheckedChange={(checked: boolean) => handleTypeChange(checked, value)} />
                          <Label className="flex grow justify-between gap-2 font-normal" htmlFor={`${tableId}-type-${i}`}>{label}<span className="ms-2 text-muted-foreground text-xs">{count}</span></Label>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            {/* Server-side filters */}
            <LocationFilterCombobox
              locations={locations}
              value={filterLocationId}
              onValueChange={v => { setFilterLocationId(v); setPagination(p => ({ ...p, pageIndex: 0 })) }}
            />

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-[150px] justify-start text-left font-normal h-9 text-sm", !filterDateFrom && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 size-4" />
                  {filterDateFrom ? format(filterDateFrom, "MM/dd/yyyy") : "From date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={filterDateFrom} onSelect={d => { setFilterDateFrom(d); setPagination(p => ({ ...p, pageIndex: 0 })) }} defaultMonth={filterDateFrom} />
                <div className="flex items-center justify-between border-t px-3 py-2">
                  <Button variant="ghost" size="sm" onClick={() => setFilterDateFrom(undefined)}>Clear</Button>
                  <Button variant="ghost" size="sm" onClick={() => { setFilterDateFrom(new Date()); setPagination(p => ({ ...p, pageIndex: 0 })) }}>Today</Button>
                </div>
              </PopoverContent>
            </Popover>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-[150px] justify-start text-left font-normal h-9 text-sm", !filterDateTo && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 size-4" />
                  {filterDateTo ? format(filterDateTo, "MM/dd/yyyy") : "To date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={filterDateTo} onSelect={d => { setFilterDateTo(d); setPagination(p => ({ ...p, pageIndex: 0 })) }} defaultMonth={filterDateTo} />
                <div className="flex items-center justify-between border-t px-3 py-2">
                  <Button variant="ghost" size="sm" onClick={() => setFilterDateTo(undefined)}>Clear</Button>
                  <Button variant="ghost" size="sm" onClick={() => { setFilterDateTo(new Date()); setPagination(p => ({ ...p, pageIndex: 0 })) }}>Today</Button>
                </div>
              </PopoverContent>
            </Popover>

            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline"><Columns3Icon aria-hidden="true" className="-ms-1 opacity-60" size={16} />View</Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                {table.getAllColumns().filter(c => c.getCanHide()).map(column => (
                  <DropdownMenuCheckboxItem checked={column.getIsVisible()} className="capitalize" key={column.id} onCheckedChange={(v) => column.toggleVisibility(!!v)} onSelect={(e) => e.preventDefault()}>{column.id}</DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              variant={showArchived ? "default" : "outline"}
              onClick={() => { setShowArchived(!showArchived); setPagination(p => ({ ...p, pageIndex: 0 })) }}
              className={cn(showArchived && "bg-amber-500 hover:bg-amber-600 text-white")}
            >
              <Archive aria-hidden="true" className="-ms-1 opacity-60" size={16} />
              {showArchived ? "Showing archived" : "Show archived"}
            </Button>

            <Button variant="outline" onClick={handleClearFilters} disabled={!hasActiveFilters}>
              <RotateCcwIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />Clear Filters
            </Button>
          </div>

          {/* Table */}
          <div className="overflow-hidden rounded-md border bg-background">
            <Table className="table-fixed">
              <TableHeader>
                {table.getHeaderGroups().map(headerGroup => (
                  <TableRow className="hover:bg-transparent" key={headerGroup.id}>
                    {headerGroup.headers.map(header => (
                      <TableHead className="h-11" key={header.id} style={{ width: `${header.getSize()}px` }}>
                        {header.isPlaceholder ? null : header.column.getCanSort() ? (
                          <div className="flex h-full cursor-pointer select-none items-center justify-between gap-2 hover:bg-accent rounded-md transition-colors -m-1 p-1" onClick={header.column.getToggleSortingHandler()} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); header.column.getToggleSortingHandler()?.(e) } }} tabIndex={0}>
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {{ asc: <ChevronUpIcon className="shrink-0 opacity-60" size={16} />, desc: <ChevronDownIcon className="shrink-0 opacity-60" size={16} /> }[header.column.getIsSorted() as string] ?? null}
                          </div>
                        ) : flexRender(header.column.columnDef.header, header.getContext())}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map(row => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map(cell => (
                        <TableCell className="last:py-0" key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell className="h-48 text-center" colSpan={columns.length}>
                      <div className="flex flex-col items-center justify-center gap-4">
                        <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                          <ClipboardList className="size-8 text-muted-foreground/50" />
                        </div>
                        <div className="space-y-1">
                          <p className="font-medium text-foreground">{hasActiveFilters ? "No movements match your filters" : "No inventory movements yet"}</p>
                          <p className="text-sm text-muted-foreground">{hasActiveFilters ? "Try adjusting your filters." : "Stock movements will appear here as they happen."}</p>
                        </div>
                        {hasActiveFilters && (
                          <Button variant="outline" onClick={handleClearFilters}>Clear Filters</Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between gap-8">
            <div className="flex items-center gap-3">
              <Label className="max-sm:sr-only" htmlFor={tableId}>Rows per page</Label>
              <Select onValueChange={(v) => table.setPageSize(Number(v))} value={table.getState().pagination.pageSize.toString()}>
                <SelectTrigger className="w-fit whitespace-nowrap" id={tableId}><SelectValue placeholder="Select number of results" /></SelectTrigger>
                <SelectContent className="[&_*[role=option]>span]:start-auto [&_*[role=option]>span]:end-2 [&_*[role=option]]:ps-2 [&_*[role=option]]:pe-8">
                  {[10, 25, 50, 100].map(size => <SelectItem key={size} value={size.toString()}>{size}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex grow justify-end whitespace-nowrap text-muted-foreground text-sm">
              <p aria-live="polite">
                <span className="text-foreground">{table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}-{Math.min(table.getState().pagination.pageIndex * table.getState().pagination.pageSize + table.getState().pagination.pageSize, table.getRowCount())}</span> of <span className="text-foreground">{table.getRowCount()}</span>
              </p>
            </div>
            <div>
              <Pagination>
                <PaginationContent>
                  <PaginationItem><Button aria-label="Go to first page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanPreviousPage()} onClick={() => table.firstPage()} size="icon" variant="outline"><ChevronFirstIcon size={16} /></Button></PaginationItem>
                  <PaginationItem><Button aria-label="Go to previous page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()} size="icon" variant="outline"><ChevronLeftIcon size={16} /></Button></PaginationItem>
                  <PaginationItem><Button aria-label="Go to next page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()} size="icon" variant="outline"><ChevronRightIcon size={16} /></Button></PaginationItem>
                  <PaginationItem><Button aria-label="Go to last page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanNextPage()} onClick={() => table.lastPage()} size="icon" variant="outline"><ChevronLastIcon size={16} /></Button></PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          </div>
        </div>
      </section>

      <UserInspectDialog open={inspectUserOpen} onOpenChange={setInspectUserOpen} user={inspectUser} />

      <InvoicePreviewDrawer
        open={!!previewInvoiceId}
        onOpenChange={(open) => !open && setPreviewInvoiceId(null)}
        invoiceId={previewInvoiceId}
        onDownloadPdf={(id) => { setPdfInvoiceId(id); setPdfMode("pdf") }}
        onPrint={(id) => { setPdfInvoiceId(id); setPdfMode("print") }}
      />

      <InvoicePdfDialog
        open={!!pdfInvoiceId}
        onOpenChange={(open) => !open && setPdfInvoiceId(null)}
        invoiceId={pdfInvoiceId}
        mode={pdfMode}
      />

      <ShipmentDetailDrawer
        receiptId={shipmentReceiptId}
        open={shipmentDrawerOpen}
        onOpenChange={setShipmentDrawerOpen}
      />
    </div>
  )
}
