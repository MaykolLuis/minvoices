"use client"

import * as React from "react"
import {
  type ColumnDef,
  type SortingState,
  type PaginationState,
  type VisibilityState,
  type RowSelectionState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import Link from "next/link"
import { format } from "date-fns"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import {
  ChevronFirstIcon, ChevronLastIcon, ChevronLeftIcon, ChevronRightIcon,
  Search, Loader2, ListFilterIcon, CircleXIcon, Columns3Icon, Download, Settings2,
  PackageCheck, ShoppingCart, ArrowUpDown, Settings,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { ReorderSettingsSheet } from "@/components/inventory/reorder-settings-sheet"
import { LocationFilterCombobox } from "@/components/ui/location-filter-combobox"

// ─── Types ──────────────────────────────────────────────────────────

interface SuggestionRow {
  product_id: string
  name: string
  sku: string | null
  unit_label: string
  stock_on_hand: number
  reorder_enabled: boolean
  reorder_point: number
  effective_reorder_point: number
  reorder_target: number
  low_stock_threshold: number | null
  reorder_quantity: number | null
  suggested_qty: number
  cost_price: number
  missing_cost: boolean
  misconfigured: boolean
}

interface Summary {
  products_scanned: number
  products_suggested: number
  total_units_suggested: number
  missing_cost_count: number
}

interface StorageLocation {
  id: string
  name: string
}

// ─── Page ───────────────────────────────────────────────────────────

const breadcrumbs = [
  { label: "Workspace" },
  { label: "Orders", href: "/inventory/suggested-orders" },
  { label: "Suggestions" },
]

export default function SuggestedOrdersPage() {
  const { user } = useCurrentUser()
  const role = (user as any)?.businesses?.[0]?.role || (user as any)?.role
  const canManage = role === "owner" || role === "admin"

  // Data state
  const [rows, setRows] = React.useState<SuggestionRow[]>([])
  const [summary, setSummary] = React.useState<Summary>({ products_scanned: 0, products_suggested: 0, total_units_suggested: 0, missing_cost_count: 0 })
  const [loading, setLoading] = React.useState(true)
  const [disabled, setDisabled] = React.useState(false)
  const [disabledMessage, setDisabledMessage] = React.useState("")
  const [totalRows, setTotalRows] = React.useState(0)

  // Locations for filter
  const [locations, setLocations] = React.useState<StorageLocation[]>([])

  // Filters
  const [search, setSearch] = React.useState("")
  const [onlySuggested, setOnlySuggested] = React.useState(false)
  const [locationFilter, setLocationFilter] = React.useState<string>("all")

  // Table state
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})

  // Preferences
  const {
    loaded: prefsLoaded,
    pageSize,
    columnVisibility,
    onPageSizeChange,
    onColumnVisibilityChange,
  } = useTablePreferences({
    pageKey: "ws_inventory_suggested_orders",
    defaultPageSize: 25,
    defaultColumnVisibility: {
      sku: true,
      stock_on_hand: true,
      reorder_point: true,
      reorder_target: true,
      suggested_qty: true,
      flags: true,
    },
  })

  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize })
  React.useEffect(() => { setPagination(prev => ({ ...prev, pageSize })) }, [pageSize])

  // Reorder settings sheet
  const [editTarget, setEditTarget] = React.useState<SuggestionRow | null>(null)

  // Debounced search
  const searchTimerRef = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  React.useEffect(() => {
    searchTimerRef.current = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(searchTimerRef.current)
  }, [search])

  // Fetch locations
  React.useEffect(() => {
    fetch("/api/storage-locations")
      .then(r => r.json())
      .then(d => setLocations(d.locations || []))
      .catch(() => {})
  }, [])

  // Fetch suggestions
  const fetchData = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (debouncedSearch) params.set("q", debouncedSearch)
      if (onlySuggested) params.set("only_suggested", "1")
      if (locationFilter && locationFilter !== "all") params.set("location_id", locationFilter)
      params.set("page", String(pagination.pageIndex + 1))
      params.set("limit", String(pagination.pageSize))

      const res = await fetch(`/api/inventory/suggestions?${params}`)
      const data = await res.json()

      if (data.disabled) {
        setDisabled(true)
        setDisabledMessage(data.message || "Reorder suggestions are disabled.")
        setRows([])
        setSummary({ products_scanned: 0, products_suggested: 0, total_units_suggested: 0, missing_cost_count: 0 })
        setTotalRows(0)
        return
      }

      setDisabled(false)
      setSummary(data.summary)
      setRows(data.rows || [])
      setTotalRows(data.pagination?.total || 0)
    } catch {
      toast.error("Failed to load suggestions")
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, onlySuggested, locationFilter, pagination.pageIndex, pagination.pageSize])

  React.useEffect(() => { if (prefsLoaded) fetchData() }, [fetchData, prefsLoaded])

  // Reset page on filter change
  React.useEffect(() => {
    setPagination(prev => ({ ...prev, pageIndex: 0 }))
  }, [debouncedSearch, onlySuggested, locationFilter])

  // CSV export
  const handleExportCsv = () => {
    const selectedIds = Object.keys(rowSelection)
    const exportRows = selectedIds.length > 0
      ? rows.filter((_, i) => rowSelection[i])
      : rows

    if (exportRows.length === 0) {
      toast.error("No rows to export")
      return
    }

    const csvRows = [
      "SKU,Product,Stock on Hand,Reorder Point,Target Level,Suggested Qty,Cost Price,Missing Cost",
      ...exportRows.map(r => [
        r.sku || "",
        `"${r.name.replace(/"/g, '""')}"`,
        r.stock_on_hand,
        r.reorder_point,
        r.reorder_target,
        r.suggested_qty,
        r.cost_price,
        r.missing_cost ? "Yes" : "No",
      ].join(",")),
    ]

    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `suggested-orders-${format(new Date(), "yyyy-MM-dd")}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Exported ${exportRows.length} rows to CSV`)
  }

  const clearFilters = () => {
    setSearch("")
    setOnlySuggested(false)
    setLocationFilter("all")
  }

  const hasFilters = search || onlySuggested || locationFilter !== "all"

  // ─── Columns ────────────────────────────────────────────────────

  const columns = React.useMemo<ColumnDef<SuggestionRow>[]>(() => [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(v) => row.toggleSelected(!!v)}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
      enableHiding: false,
      size: 40,
    },
    {
      accessorKey: "name",
      header: ({ column }) => (
        <Button variant="ghost" size="sm" className="-ml-3 h-8" onClick={() => column.toggleSorting()}>
          Product
          <ArrowUpDown className="ml-1 size-3.5" />
        </Button>
      ),
      cell: ({ row }) => {
        const r = row.original
        return (
          <div className="min-w-0">
            <p className="font-medium truncate">{r.name}</p>
            {r.sku && <p className="text-xs text-muted-foreground font-mono">{r.sku}</p>}
          </div>
        )
      },
      enableHiding: false,
    },
    {
      accessorKey: "stock_on_hand",
      header: ({ column }) => (
        <div className="text-right">
          <Button variant="ghost" size="sm" className="-mr-3 h-8" onClick={() => column.toggleSorting()}>
            Stock
            <ArrowUpDown className="ml-1 size-3.5" />
          </Button>
        </div>
      ),
      cell: ({ row }) => (
        <div className="text-right font-mono text-sm tabular-nums">
          {row.original.stock_on_hand}
          <span className="text-xs text-muted-foreground ml-1">{row.original.unit_label}</span>
        </div>
      ),
    },
    {
      accessorKey: "reorder_point",
      header: () => <div className="text-right">Reorder Point</div>,
      cell: ({ row }) => {
        const r = row.original
        if (!r.reorder_enabled) return <div className="text-right text-muted-foreground">—</div>
        const isFromThreshold = r.reorder_point === 0 && r.effective_reorder_point > 0
        return (
          <div className="text-right font-mono text-sm tabular-nums">
            {r.effective_reorder_point}
            {isFromThreshold && (
              <span className="text-[10px] text-muted-foreground ml-1" title="Inherited from low stock threshold">(threshold)</span>
            )}
          </div>
        )
      },
    },
    {
      accessorKey: "reorder_target",
      header: () => <div className="text-right">Target Level</div>,
      cell: ({ row }) => (
        <div className="text-right font-mono text-sm tabular-nums">
          {row.original.reorder_enabled ? row.original.reorder_target : <span className="text-muted-foreground">—</span>}
        </div>
      ),
    },
    {
      accessorKey: "suggested_qty",
      header: ({ column }) => (
        <div className="text-right">
          <Button variant="ghost" size="sm" className="-mr-3 h-8" onClick={() => column.toggleSorting()}>
            Suggested Qty
            <ArrowUpDown className="ml-1 size-3.5" />
          </Button>
        </div>
      ),
      cell: ({ row }) => {
        const qty = row.original.suggested_qty
        return (
          <div className="text-right">
            {qty > 0 ? (
              <Badge variant="default" className="bg-orange-500 hover:bg-orange-600 font-mono tabular-nums">
                +{qty}
              </Badge>
            ) : (
              <span className="text-sm text-muted-foreground font-mono">0</span>
            )}
          </div>
        )
      },
    },
    {
      id: "flags",
      header: () => <div className="text-center">Flags</div>,
      cell: ({ row }) => {
        const r = row.original
        return (
          <div className="flex items-center justify-center gap-1 flex-wrap">
            {!r.reorder_enabled && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0">Disabled</Badge>
            )}
            {r.misconfigured && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-amber-300 text-amber-600 dark:text-amber-400">
                Misconfigured
              </Badge>
            )}
            {r.missing_cost && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-red-300 text-red-600 dark:text-red-400">
                Missing cost
              </Badge>
            )}
          </div>
        )
      },
    },
    ...(canManage ? [{
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      size: 60,
      cell: ({ row }: { row: any }) => {
        const r = row.original as SuggestionRow
        return (
          <Button variant="ghost" size="icon" className="size-8" onClick={() => setEditTarget(r)}>
            <Settings2 className="size-4" />
            <span className="sr-only">Edit reorder settings</span>
          </Button>
        )
      },
    } as ColumnDef<SuggestionRow>] : []),
  ], [canManage])

  // ─── Table instance ─────────────────────────────────────────────

  const pageCount = Math.ceil(totalRows / pagination.pageSize)

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, columnVisibility, rowSelection, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === "function" ? updater(columnVisibility) : updater
      onColumnVisibilityChange(next)
    },
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualPagination: true,
    pageCount,
    enableRowSelection: true,
  })

  // ─── Disabled state ─────────────────────────────────────────────

  if (!loading && disabled) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={breadcrumbs} />
        <section className="space-y-6 p-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight">Suggested Orders</h1>
            <p className="text-muted-foreground">Reorder recommendations based on reorder point and target level.</p>
          </div>
          <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
            <div className="flex size-16 items-center justify-center rounded-full bg-muted">
              <ShoppingCart className="size-7 text-muted-foreground" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-semibold">Reorder suggestions are disabled</h3>
              <p className="text-sm text-muted-foreground max-w-md">
                {disabledMessage}
              </p>
            </div>
            {canManage && (
              <Button variant="outline" asChild>
                <Link href="/settings/preferences">
                  <Settings className="mr-2 size-4" />
                  Open Inventory Settings
                </Link>
              </Button>
            )}
          </div>
        </section>
      </div>
    )
  }

  // ─── Empty state (no products configured) ───────────────────────

  const noConfigured = !loading && summary.products_scanned > 0 && rows.every(r => !r.reorder_enabled)

  // ─── Render ─────────────────────────────────────────────────────

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={breadcrumbs} />

      <section className="space-y-6 p-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Suggested Orders</h1>
          <p className="text-muted-foreground">Reorder recommendations based on reorder point and target level.</p>
        </div>

      {/* Summary cards */}
      {!loading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Products Scanned</p>
            <p className="text-2xl font-bold">{summary.products_scanned}</p>
          </div>
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Need Reorder</p>
            <p className="text-2xl font-bold text-orange-600">{summary.products_suggested}</p>
          </div>
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Units to Order</p>
            <p className="text-2xl font-bold">{summary.total_units_suggested}</p>
          </div>
          <div className="rounded-lg border p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Missing Cost</p>
            <p className={cn("text-2xl font-bold", summary.missing_cost_count > 0 ? "text-red-500" : "")}>
              {summary.missing_cost_count}
            </p>
          </div>
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-9"
          />
        </div>

        <Button
          variant={onlySuggested ? "default" : "outline"}
          size="sm"
          className={cn("h-9", onlySuggested && "bg-amber-600 hover:bg-amber-700 text-white")}
          onClick={() => setOnlySuggested(!onlySuggested)}
        >
          <ListFilterIcon className="-ms-1 opacity-60" size={16} />
          Only suggested
        </Button>

        <LocationFilterCombobox
          locations={locations}
          value={locationFilter}
          onValueChange={setLocationFilter}
        />

        {/* Column visibility */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-9">
              <Columns3Icon className="mr-2 size-3.5" />
              View
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {table.getAllColumns().filter(c => c.getCanHide()).map(col => (
              <DropdownMenuCheckboxItem
                key={col.id}
                checked={col.getIsVisible()}
                onCheckedChange={(v) => col.toggleVisibility(!!v)}
                className="capitalize"
              >
                {col.id.replace(/_/g, " ")}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {hasFilters && (
          <Button variant="ghost" size="sm" className="h-9" onClick={clearFilters}>
            <CircleXIcon className="mr-2 size-3.5" />
            Clear
          </Button>
        )}

        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-9" onClick={handleExportCsv} disabled={rows.length === 0}>
            <Download className="mr-2 size-3.5" />
            Export CSV
            {Object.keys(rowSelection).length > 0 && (
              <Badge variant="secondary" className="ml-1.5 text-[10px] px-1.5 py-0">
                {Object.keys(rowSelection).length}
              </Badge>
            )}
          </Button>
        </div>
      </div>

      {/* Configure empty state */}
      {noConfigured && !onlySuggested && (
        <div className="rounded-lg border border-dashed p-8 text-center space-y-3">
          <div className="flex justify-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted">
              <PackageCheck className="size-5 text-muted-foreground" />
            </div>
          </div>
          <h3 className="text-sm font-semibold">No products configured for reorder</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Enable reorder suggestions on individual products by clicking the settings icon in the actions column.
            Set a reorder point and target level to start receiving suggestions.
          </p>
        </div>
      )}

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map(hg => (
              <TableRow key={hg.id}>
                {hg.headers.map(h => (
                  <TableHead key={h.id} style={{ width: h.getSize() !== 150 ? h.getSize() : undefined }}>
                    {h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-32 text-center">
                  <PageLoader message="Loading suggested orders..." />
                </TableCell>
              </TableRow>
            ) : table.getRowModel().rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-32 text-center text-muted-foreground">
                  {onlySuggested ? "No products need reordering right now." : "No products found."}
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map(row => (
                <TableRow key={row.id} data-state={row.getIsSelected() && "selected"}>
                  {row.getVisibleCells().map(cell => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between gap-4">
        <div className="text-xs text-muted-foreground">
          {Object.keys(rowSelection).length > 0
            ? `${Object.keys(rowSelection).length} of ${totalRows} selected`
            : `${totalRows} product${totalRows !== 1 ? "s" : ""}`}
        </div>

        <div className="flex items-center gap-2">
          <Select
            value={String(pagination.pageSize)}
            onValueChange={(v) => {
              const size = Number(v)
              onPageSizeChange(size)
              setPagination({ pageIndex: 0, pageSize: size })
            }}
          >
            <SelectTrigger className="h-8 w-[70px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[10, 25, 50, 100].map(s => (
                <SelectItem key={s} value={String(s)}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Pagination>
            <PaginationContent className="gap-1">
              <PaginationItem>
                <Button variant="outline" size="icon" className="size-8" disabled={pagination.pageIndex === 0} onClick={() => setPagination(p => ({ ...p, pageIndex: 0 }))}>
                  <ChevronFirstIcon className="size-4" />
                </Button>
              </PaginationItem>
              <PaginationItem>
                <Button variant="outline" size="icon" className="size-8" disabled={pagination.pageIndex === 0} onClick={() => setPagination(p => ({ ...p, pageIndex: p.pageIndex - 1 }))}>
                  <ChevronLeftIcon className="size-4" />
                </Button>
              </PaginationItem>
              <PaginationItem>
                <span className="text-xs text-muted-foreground px-2">
                  {pagination.pageIndex + 1} / {Math.max(1, pageCount)}
                </span>
              </PaginationItem>
              <PaginationItem>
                <Button variant="outline" size="icon" className="size-8" disabled={pagination.pageIndex >= pageCount - 1} onClick={() => setPagination(p => ({ ...p, pageIndex: p.pageIndex + 1 }))}>
                  <ChevronRightIcon className="size-4" />
                </Button>
              </PaginationItem>
              <PaginationItem>
                <Button variant="outline" size="icon" className="size-8" disabled={pagination.pageIndex >= pageCount - 1} onClick={() => setPagination(p => ({ ...p, pageIndex: pageCount - 1 }))}>
                  <ChevronLastIcon className="size-4" />
                </Button>
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </div>

      {/* Reorder Settings Sheet */}
      <ReorderSettingsSheet
        open={!!editTarget}
        onOpenChange={(open) => !open && setEditTarget(null)}
        productId={editTarget?.product_id || null}
        productName={editTarget?.name}
        productSku={editTarget?.sku}
        initialEnabled={editTarget?.reorder_enabled ?? false}
        initialPoint={editTarget?.reorder_point ?? 0}
        initialTarget={editTarget?.reorder_target ?? 0}
        lowStockThreshold={editTarget?.low_stock_threshold ?? null}
        reorderQuantity={editTarget?.reorder_quantity ?? null}
        onSaved={fetchData}
      />
      </section>
    </div>
  )
}
