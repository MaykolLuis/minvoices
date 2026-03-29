"use client"

import * as React from "react"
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
import { QRCodeSVG } from "qrcode.react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/ui/status-badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import {
  Plus, MoreHorizontal, Pencil, Trash2, MapPin, Loader2, QrCode, Package, Search, Eye, Download, FileText, Info,
  ChevronUpIcon, ChevronDownIcon, ChevronFirstIcon, ChevronLastIcon, ChevronLeftIcon, ChevronRightIcon,
  ListFilterIcon, CircleXIcon, Columns3Icon, FilterIcon, RotateCcwIcon, ToggleLeft, ToggleRight,
  CircleAlertIcon, Power, PowerOff, Warehouse,
  Archive,
  ArchiveX,
  ArchiveRestore,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { LocationDetailSheet } from "@/components/inventory/location-detail-sheet"
import { LocationExportDialog } from "@/components/inventory/location-export-dialog"
import { fetchLocationExportData, exportLocationCsv } from "@/lib/location-export"

interface StorageLocation {
  id: string
  business_id: string
  name: string
  code: string | null
  parent_id: string | null
  is_active: number
  created_at: string
  updated_at: string
}

interface InventoryCount {
  location_id: string
  product_count: number
  total_quantity: number
}

const multiColumnFilterFn: FilterFn<StorageLocation> = (row, _columnId, filterValue) => {
  const content = `${row.original.name} ${row.original.code || ""}`.toLowerCase()
  return content.includes((filterValue ?? "").toLowerCase().trim())
}

const statusFilterFn: FilterFn<StorageLocation> = (row, _columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true
  const status = row.original.is_active ? "active" : "archived"
  return filterValue.includes(status)
}

export default function LocationsPage() {
  const tableId = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const { user } = useCurrentUser()

  const [locations, setLocations] = React.useState<StorageLocation[]>([])
  const [inventoryCounts, setInventoryCounts] = React.useState<InventoryCount[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  const prefs = useTablePreferences({ pageKey: "ws_inventory_locations", defaultPageSize: 10 })

  // TanStack state
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState({})
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 10 })

  React.useEffect(() => {
    if (prefs.loaded) {
      setPagination(prev => ({ ...prev, pageSize: prefs.pageSize }))
      setColumnVisibility(prefs.columnVisibility)
    }
  }, [prefs.loaded, prefs.pageSize, prefs.columnVisibility])

  // Dialog state
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingLocation, setEditingLocation] = React.useState<StorageLocation | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<StorageLocation | null>(null)
  const [toggleTarget, setToggleTarget] = React.useState<StorageLocation | null>(null)
  const [qrTarget, setQrTarget] = React.useState<StorageLocation | null>(null)
  const [qrProducts, setQrProducts] = React.useState<{ product_name: string; quantity: number }[]>([])
  const [qrLoading, setQrLoading] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)
  const [formName, setFormName] = React.useState("")
  const [formCode, setFormCode] = React.useState("")
  // Lookup dialog state
  const [lookupOpen, setLookupOpen] = React.useState(false)
  const [lookupCode, setLookupCode] = React.useState("")
  const [lookupResult, setLookupResult] = React.useState<{ location: StorageLocation; products: { product_name: string; quantity: number }[] } | null>(null)
  const [lookupLoading, setLookupLoading] = React.useState(false)
  const [lookupError, setLookupError] = React.useState("")

  // Detail sheet state
  const [detailTarget, setDetailTarget] = React.useState<StorageLocation | null>(null)
  const [exporting, setExporting] = React.useState<string | null>(null)
  const [exportTarget, setExportTarget] = React.useState<StorageLocation | null>(null)

  const canManage = user?.role === "owner" || user?.role === "admin"

  const handleExportCsv = React.useCallback(async (loc: StorageLocation) => {
    setExporting(loc.id + "-csv")
    try {
      const data = await fetchLocationExportData(loc.id)
      exportLocationCsv(data)
      toast.success(`Exported ${data.products.length} products to CSV`)
    } catch { toast.error("Failed to export CSV") }
    setExporting(null)
  }, [])

  const getCountsForLocation = React.useCallback((locationId: string) => {
    return inventoryCounts.find(c => c.location_id === locationId) || { product_count: 0, total_quantity: 0 }
  }, [inventoryCounts])

  const fetchLocations = React.useCallback(async () => {
    try {
      const res = await fetch("/api/storage-locations?includeInactive=true")
      if (res.ok) {
        const data = await res.json()
        setLocations(data.locations || [])
        setInventoryCounts(data.inventoryCounts || [])
      }
    } catch { /* ignore */ } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => { fetchLocations() }, [fetchLocations])

  const openCreate = () => {
    setEditingLocation(null); setFormName(""); setFormCode(""); setDialogOpen(true)
  }

  const openEdit = (loc: StorageLocation) => {
    setEditingLocation(loc); setFormName(loc.name); setFormCode(loc.code || ""); setDialogOpen(true)
  }

  const handleSave = async () => {
    if (!formName.trim()) { toast.error("Name is required"); return }
    setIsSaving(true)
    try {
      if (editingLocation) {
        const res = await fetch(`/api/storage-locations/${editingLocation.id}`, {
          method: "PUT", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: formName.trim(), code: formCode.trim() || null }),
        })
        if (!res.ok) { const d = await res.json(); toast.error(d.error || "Failed to update"); setIsSaving(false); return }
        toast.success("Location updated")
      } else {
        const res = await fetch("/api/storage-locations", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: formName.trim(), code: formCode.trim() || null }),
        })
        if (!res.ok) { const d = await res.json(); toast.error(d.error || "Failed to create"); setIsSaving(false); return }
        toast.success("Location created")
      }
      setDialogOpen(false); fetchLocations()
    } catch { toast.error("Something went wrong") }
    setIsSaving(false)
  }

  const confirmToggle = async () => {
    if (!toggleTarget) return
    setIsSaving(true)
    try {
      const res = await fetch(`/api/storage-locations/${toggleTarget.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !toggleTarget.is_active }),
      })
      if (res.ok) {
        toast.success(toggleTarget.is_active ? "Location archived" : "Location restored")
        fetchLocations()
      } else {
        const d = await res.json(); toast.error(d.error || "Failed")
      }
    } catch { toast.error("Something went wrong") }
    setIsSaving(false)
    setToggleTarget(null)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setIsSaving(true)
    try {
      const res = await fetch(`/api/storage-locations/${deleteTarget.id}`, { method: "DELETE" })
      if (res.ok) { toast.success("Location deleted"); fetchLocations() }
      else { const d = await res.json(); toast.error(d.error || "Cannot delete location with stock") }
    } catch { toast.error("Something went wrong") }
    setIsSaving(false)
    setDeleteTarget(null)
  }

  // Fetch products for QR target location
  const fetchQrProducts = React.useCallback(async (locationId: string) => {
    setQrLoading(true)
    try {
      const res = await fetch("/api/inventory-stock")
      if (res.ok) {
        const data = await res.json()
        const balances = (data.balances || []).filter(
          (b: any) => b.location_id === locationId && b.quantity > 0
        )
        setQrProducts(
          balances.map((b: any) => ({ product_name: b.product_name || "Unknown", quantity: b.quantity }))
        )
      }
    } catch { /* ignore */ }
    setQrLoading(false)
  }, [])

  const openQrDialog = React.useCallback((loc: StorageLocation) => {
    setQrTarget(loc)
    fetchQrProducts(loc.id)
  }, [fetchQrProducts])

  // Lookup handler — find location by code and show its inventory
  const handleLookup = React.useCallback(async (rawCode: string) => {
    const code = rawCode.replace(/^LOC:/i, "").trim()
    if (!code) { setLookupError("Enter a location code"); return }
    setLookupLoading(true)
    setLookupError("")
    setLookupResult(null)
    try {
      // Find location by code (case-insensitive match)
      const loc = locations.find(l => l.code?.toLowerCase() === code.toLowerCase() || l.name.toLowerCase() === code.toLowerCase())
      if (!loc) { setLookupError(`No location found with code "${code}"`); setLookupLoading(false); return }
      // Fetch inventory for this location
      const res = await fetch("/api/inventory-stock")
      if (res.ok) {
        const data = await res.json()
        const balances = (data.balances || []).filter((b: any) => b.location_id === loc.id && b.quantity > 0)
        setLookupResult({
          location: loc,
          products: balances.map((b: any) => ({ product_name: b.product_name || "Unknown", quantity: b.quantity })),
        })
      } else {
        setLookupError("Failed to fetch inventory data")
      }
    } catch { setLookupError("Something went wrong") }
    setLookupLoading(false)
  }, [locations])

  // QR code encodes the location code — used as a physical label on shelves/bins
  // Scan with phone to see the code, then use the in-app "Lookup" to view live inventory
  const getQrValue = (loc: StorageLocation) => {
    return `LOC:${loc.code || loc.name}`
  }

  // Columns
  const columns = React.useMemo<ColumnDef<StorageLocation>[]>(() => [
    {
      id: "select", enableHiding: false, enableSorting: false, size: 38,
      header: ({ table }) => <Checkbox aria-label="Select all" checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")} onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)} />,
      cell: ({ row }) => <Checkbox aria-label="Select row" checked={row.getIsSelected()} onCheckedChange={(v) => row.toggleSelected(!!v)} />,
    },
    {
      accessorKey: "name", header: "Name", filterFn: multiColumnFilterFn, enableHiding: false, size: 200,
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <MapPin className="size-4 text-muted-foreground shrink-0" />
          <span className="font-medium">{row.original.name}</span>
        </div>
      ),
    },
    {
      accessorKey: "code", header: "Code", size: 100,
      cell: ({ row }) => row.original.code
        ? <Badge variant="outline" className="font-mono text-xs">{row.original.code}</Badge>
        : <span className="text-muted-foreground">—</span>,
    },
    {
      id: "products",
      header: () => (
        <div className="flex items-center gap-1">
          Products
          <Tooltip>
            <TooltipTrigger asChild>
              <Info className="size-3.5 text-muted-foreground cursor-help" />
            </TooltipTrigger>
            <TooltipContent side="bottom" className="max-w-[240px] text-left">
              <p>Count of unique active physical products with tracked inventory at this location (quantity ≠ 0).</p>
            </TooltipContent>
          </Tooltip>
        </div>
      ),
      size: 100,
      cell: ({ row }) => {
        const counts = getCountsForLocation(row.original.id)
        return (
          <div className="flex items-center gap-1.5">
            <Package className="size-3.5 text-muted-foreground" />
            <span className="text-sm tabular-nums">{counts.product_count}</span>
          </div>
        )
      },
    },
    {
      id: "totalQty",
      header: "Total Qty",
      size: 100,
      cell: ({ row }) => {
        const counts = getCountsForLocation(row.original.id)
        return <span className="text-sm font-semibold tabular-nums">{counts.total_quantity}</span>
      },
    },
    {
      id: "status",
      accessorFn: (row) => row.is_active ? "active" : "archived",
      header: "Status", filterFn: statusFilterFn, size: 100,
      cell: ({ row }) => <StatusBadge status={row.original.is_active ? "active" : "inactive"} />,
    },
    {
      accessorKey: "created_at", header: "Created", size: 100,
      cell: ({ row }) => <span className="text-muted-foreground text-sm">{new Date(row.original.created_at).toLocaleDateString()}</span>,
    },
    ...(canManage ? [{
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false, size: 60,
      cell: ({ row }: { row: any }) => {
        const loc = row.original as StorageLocation
        const counts = getCountsForLocation(loc.id)
        const isEmpty = counts.total_quantity === 0
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8"><MoreHorizontal className="size-4" /><span className="sr-only">Actions</span></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setDetailTarget(loc)}><Eye className="mr-2 size-4" />View Details</DropdownMenuItem>
              <DropdownMenuItem onClick={() => openEdit(loc)}><Pencil className="mr-2 size-4" />Edit</DropdownMenuItem>
              {loc.code && (
                <DropdownMenuItem onClick={() => openQrDialog(loc)}><QrCode className="mr-2 size-4" />QR Code</DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-xs">Export</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => handleExportCsv(loc)} disabled={!!exporting}>
                <Download className="mr-2 size-4" />{exporting === loc.id + "-csv" ? "Exporting..." : "Export CSV"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setExportTarget(loc)}>
                <FileText className="mr-2 size-4" />Export PDF
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setToggleTarget(loc)}>
                {loc.is_active ? <><Archive className="mr-2 size-4" />Archive</> : <><ArchiveRestore className="mr-2 size-4" />Restore</>}
              </DropdownMenuItem>
              {(isEmpty || !loc.is_active) && (
                <DropdownMenuItem variant="destructive" onClick={() => setDeleteTarget(loc)}><Trash2 className="mr-2 size-4" />Delete</DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    } as ColumnDef<StorageLocation>] : []),
  ], [canManage, getCountsForLocation])

  const table = useReactTable({
    data: locations, columns,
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

  const searchValue = (table.getColumn("name")?.getFilterValue() as string) ?? ""
  const selectedStatuses = (table.getColumn("status")?.getFilterValue() as string[]) ?? []
  const uniqueStatuses = React.useMemo(() => ["active", "archived"], [])
  const hasActiveFilters = columnFilters.length > 0
  const activeCount = locations.filter(l => l.is_active).length

  const handleStatusChange = (checked: boolean, value: string) => {
    const current = (table.getColumn("status")?.getFilterValue() as string[]) ?? []
    const next = checked ? [...current, value] : current.filter(item => item !== value)
    table.getColumn("status")?.setFilterValue(next.length ? next : undefined)
  }

  const handleClearFilters = () => {
    setColumnFilters([])
    table.getColumn("name")?.setFilterValue("")
    table.getColumn("status")?.setFilterValue(undefined)
    if (inputRef.current) { inputRef.current.value = ""; inputRef.current.focus() }
  }

  // Bulk actions
  const selectedRows = table.getSelectedRowModel().rows
  const archivedSelected = selectedRows.filter(r => !r.original.is_active)
  const activeSelected = selectedRows.filter(r => r.original.is_active)
  const deletableSelected = selectedRows.filter(r => !r.original.is_active)

  const handleBulkRestore = async () => {
    setIsSaving(true)
    for (const row of archivedSelected) {
      await fetch(`/api/storage-locations/${row.original.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: true }),
      })
    }
    await fetchLocations()
    table.resetRowSelection()
    toast.success(`${archivedSelected.length} location${archivedSelected.length > 1 ? "s" : ""} restored`)
    setIsSaving(false)
  }

  const handleBulkArchive = async () => {
    setIsSaving(true)
    for (const row of activeSelected) {
      await fetch(`/api/storage-locations/${row.original.id}`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: false }),
      })
    }
    await fetchLocations()
    table.resetRowSelection()
    toast.success(`${activeSelected.length} location${activeSelected.length > 1 ? "s" : ""} archived`)
    setIsSaving(false)
  }

  const handleBulkDelete = async () => {
    setIsSaving(true)
    let deleted = 0
    for (const row of deletableSelected) {
      const res = await fetch(`/api/storage-locations/${row.original.id}`, { method: "DELETE" })
      if (res.ok) deleted++
    }
    await fetchLocations()
    table.resetRowSelection()
    toast.success(`${deleted} location${deleted > 1 ? "s" : ""} deleted`)
    setIsSaving(false)
  }

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Inventory", href: "/inventory/stock" }, { label: "Locations" }]} />
        <PageLoader message="Loading locations..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Inventory", href: "/inventory/stock" }, { label: "Locations" }]} />

      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Storage Locations</h1>
            <p className="text-sm text-muted-foreground">
              Manage where your inventory is stored. {activeCount} active location{activeCount !== 1 ? "s" : ""}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => { setLookupOpen(true); setLookupCode(""); setLookupResult(null); setLookupError("") }}>
              <Search className="mr-2 size-4" />Lookup
            </Button>
            {canManage && (
              <Button onClick={openCreate}>
                <Plus className="mr-2 size-4" />Add Location
              </Button>
            )}
          </div>
        </div>

        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Input ref={inputRef} value={searchValue} onChange={(e) => table.getColumn("name")?.setFilterValue(e.target.value)} placeholder="Filter by code or name..." className={cn("peer min-w-60 ps-9", Boolean(searchValue) && "pe-9")} />
                <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50"><ListFilterIcon aria-hidden="true" size={16} /></div>
                {Boolean(searchValue) && (
                  <button aria-label="Clear filter" className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => { table.getColumn("name")?.setFilterValue(""); inputRef.current?.focus() }} type="button"><CircleXIcon aria-hidden="true" size={16} /></button>
                )}
              </div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline"><FilterIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />Status{selectedStatuses.length > 0 && <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">{selectedStatuses.length}</span>}</Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto min-w-36 p-3">
                  <div className="space-y-3">
                    <div className="font-medium text-muted-foreground text-xs">Filters</div>
                    <div className="space-y-3">
                      {uniqueStatuses.map((value, i) => (
                        <div className="flex items-center gap-2" key={value}>
                          <Checkbox checked={selectedStatuses.includes(value)} id={`${tableId}-status-${i}`} onCheckedChange={(checked: boolean) => handleStatusChange(checked, value)} />
                          <Label className="flex grow justify-between gap-2 font-normal capitalize" htmlFor={`${tableId}-status-${i}`}>{value}<span className="ms-2 text-muted-foreground text-xs">{locations.filter(l => (l.is_active ? "active" : "archived") === value).length}</span></Label>
                        </div>
                      ))}
                    </div>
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
              <Button variant="outline" onClick={handleClearFilters} disabled={!hasActiveFilters}>
                <RotateCcwIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />Clear Filters
              </Button>
              <Button variant="outline" onClick={() => table.resetRowSelection()} disabled={selectedRows.length === 0}>
                <CircleXIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />Clear Selection
              </Button>
            </div>

            {/* Bulk actions */}
            <div className="flex items-center gap-3">
              {selectedRows.length > 0 && (
                <>
                  {archivedSelected.length > 0 && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" disabled={isSaving}><ArchiveRestore aria-hidden="true" className="-ms-1 opacity-60" size={16} />Restore<span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">{archivedSelected.length}</span></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                          <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50">
                            <ArchiveRestore className="text-emerald-600 opacity-80" size={16} />
                          </div>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Restore locations?</AlertDialogTitle>
                            <AlertDialogDescription>This will restore {archivedSelected.length} location{archivedSelected.length > 1 ? "s" : ""}.</AlertDialogDescription>
                          </AlertDialogHeader>
                        </div>
                        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleBulkRestore} className="px-4 bg-emerald-600 hover:bg-emerald-700">Restore</AlertDialogAction></AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                  {activeSelected.length > 0 && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" disabled={isSaving}><Archive aria-hidden="true" className="-ms-1 opacity-60" size={16} />Archive<span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">{activeSelected.length}</span></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                          <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-amber-200 bg-amber-50">
                            <Archive className="text-amber-600 opacity-80" size={16} />
                          </div>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Archive locations?</AlertDialogTitle>
                            <AlertDialogDescription>This will archive {activeSelected.length} location{activeSelected.length > 1 ? "s" : ""}. Archived locations cannot receive new stock.</AlertDialogDescription>
                          </AlertDialogHeader>
                        </div>
                        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleBulkArchive} className="px-4 bg-amber-600 hover:bg-amber-700">Archive</AlertDialogAction></AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                  {deletableSelected.length > 0 && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" disabled={isSaving}><Trash2 aria-hidden="true" className="-ms-1 opacity-60" size={16} />Delete<span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">{deletableSelected.length}</span></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                          <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10">
                            <CircleAlertIcon className="text-destructive opacity-80" size={16} />
                          </div>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete locations?</AlertDialogTitle>
                            <AlertDialogDescription>This will permanently delete {deletableSelected.length} archived location{deletableSelected.length > 1 ? "s" : ""}. Locations with stock cannot be deleted.</AlertDialogDescription>
                          </AlertDialogHeader>
                        </div>
                        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleBulkDelete} className="px-4 bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction></AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </>
              )}
            </div>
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
                    <TableRow data-state={row.getIsSelected() && "selected"} key={row.id} className={cn(!row.original.is_active && "opacity-60")}>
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
                          <Warehouse className="size-8 text-muted-foreground/50" />
                        </div>
                        <div className="space-y-1">
                          <p className="font-medium text-foreground">{searchValue ? "No locations match your search" : "No storage locations"}</p>
                          <p className="text-sm text-muted-foreground">{searchValue ? "Try adjusting your search terms." : "Add your first location to get started."}</p>
                        </div>
                        {!searchValue && canManage && (
                          <Button onClick={openCreate}><Plus className="mr-2 size-4" />Add Location</Button>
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
                  {[5, 10, 25, 50].map(size => <SelectItem key={size} value={size.toString()}>{size}</SelectItem>)}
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

        {/* Create/Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{editingLocation ? "Edit Location" : "New Location"}</DialogTitle>
              <DialogDescription>{editingLocation ? "Update the storage location details." : "Add a new storage location for your inventory."}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label htmlFor="loc-name">Name *</Label>
                <Input id="loc-name" placeholder="e.g. Main Warehouse" value={formName} onChange={e => setFormName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="loc-code">Code (optional)</Label>
                <Input id="loc-code" placeholder="e.g. WH-01" value={formCode} onChange={e => setFormCode(e.target.value)} />
                <p className="text-xs text-muted-foreground">Used for QR code generation. Short alphanumeric codes work best.</p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={isSaving}>Cancel</Button>
              <Button onClick={handleSave} disabled={isSaving || !formName.trim()}>
                {isSaving && <Loader2 className="mr-2 size-4 animate-spin" />}
                {editingLocation ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Archive/Restore Toggle Dialog */}
        <AlertDialog open={!!toggleTarget} onOpenChange={open => !open && setToggleTarget(null)}>
          <AlertDialogContent>
            <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
              <div aria-hidden="true" className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-full border",
                toggleTarget?.is_active
                  ? "border-amber-200 bg-amber-50"
                  : "border-emerald-200 bg-emerald-50"
              )}>
                {toggleTarget?.is_active
                  ? <PowerOff className="text-amber-600 opacity-80" size={16} />
                  : <Power className="text-emerald-600 opacity-80" size={16} />
                }
              </div>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {toggleTarget?.is_active ? "Archive" : "Restore"} Location
                </AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to {toggleTarget?.is_active ? "archive" : "restore"} &quot;{toggleTarget?.name}&quot;?
                  {toggleTarget?.is_active
                    ? " Archived locations will not be available for new stock operations."
                    : " This location will become available for stock operations again."}
                </AlertDialogDescription>
              </AlertDialogHeader>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmToggle}
                disabled={isSaving}
                className={toggleTarget?.is_active ? "px-4 bg-amber-600 hover:bg-amber-700" : "px-4 bg-emerald-600 hover:bg-emerald-700"}
              >
                {isSaving ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{toggleTarget?.is_active ? "Archiving..." : "Restoring..."}</>
                ) : (
                  toggleTarget?.is_active ? "Archive" : "Restore"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Delete Confirmation */}
        <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
          <AlertDialogContent>
            <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
              <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10">
                <CircleAlertIcon className="text-destructive opacity-80" size={16} />
              </div>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete location?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete &quot;{deleteTarget?.name}&quot;. Locations with stock cannot be deleted.
                </AlertDialogDescription>
              </AlertDialogHeader>
            </div>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} disabled={isSaving} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {isSaving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting...</> : "Delete"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* QR Code Dialog */}
        <Dialog open={!!qrTarget} onOpenChange={open => !open && setQrTarget(null)}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <QrCode className="size-5" />
                Location QR Code
              </DialogTitle>
              <DialogDescription>
                Print and attach this label to your shelf or bin. Use the &quot;Lookup&quot; feature to view live inventory by code.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col items-center gap-4 py-4">
              {qrTarget && (
                <div className="qr-code-dialog bg-white p-4 rounded-lg border">
                  <QRCodeSVG
                    value={getQrValue(qrTarget)}
                    size={200}
                    level="M"
                    includeMargin={false}
                  />
                </div>
              )}
              {qrTarget && (
                <div className="w-full space-y-3">
                  <div className="text-center space-y-2">
                    <div className="flex items-center justify-center gap-2">
                      <MapPin className="size-4 text-muted-foreground" />
                      <span className="font-medium">{qrTarget.name}</span>
                    </div>
                    {qrTarget.code && (
                      <Badge variant="outline" className="font-mono">{qrTarget.code}</Badge>
                    )}
                  </div>
                  {/* Products in this location */}
                  <div className="rounded-lg border">
                    <div className="px-3 py-2 border-b bg-muted/50">
                      <p className="text-xs font-medium text-muted-foreground">Products in this location</p>
                    </div>
                    {qrLoading ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="size-4 animate-spin text-muted-foreground" />
                      </div>
                    ) : qrProducts.length === 0 ? (
                      <div className="px-3 py-3 text-xs text-muted-foreground text-center">No products</div>
                    ) : (
                      <div className="divide-y max-h-48 overflow-y-auto">
                        {qrProducts.map((p, i) => (
                          <div key={i} className="flex items-center justify-between px-3 py-2 text-sm">
                            <span className="truncate mr-2">{p.product_name}</span>
                            <span className="font-medium tabular-nums shrink-0">{p.quantity}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {qrProducts.length > 0 && (
                      <div className="px-3 py-2 border-t bg-muted/30 flex items-center justify-between text-xs text-muted-foreground">
                        <span>{qrProducts.length} product{qrProducts.length !== 1 ? "s" : ""}</span>
                        <span className="font-medium text-foreground">{qrProducts.reduce((s, p) => s + p.quantity, 0)} total units</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setQrTarget(null)}>Close</Button>
              <Button onClick={() => {
                if (!qrTarget) return
                const svg = document.querySelector(".qr-code-dialog svg") as SVGElement
                if (svg) {
                  const svgData = new XMLSerializer().serializeToString(svg)
                  const canvas = document.createElement("canvas")
                  canvas.width = 400; canvas.height = 400
                  const ctx = canvas.getContext("2d")
                  const img = new Image()
                  img.onload = () => {
                    ctx?.fillRect(0, 0, 400, 400)
                    ctx!.fillStyle = "white"
                    ctx?.fillRect(0, 0, 400, 400)
                    ctx?.drawImage(img, 0, 0, 400, 400)
                    const a = document.createElement("a")
                    a.download = `location-${qrTarget.code || qrTarget.name}.png`
                    a.href = canvas.toDataURL("image/png")
                    a.click()
                  }
                  img.src = "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svgData)))
                }
              }}>
                Download PNG
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Lookup Location Dialog */}
        <Dialog open={lookupOpen} onOpenChange={setLookupOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Search className="size-5" />
                Lookup Location
              </DialogTitle>
              <DialogDescription>
                Enter a location code to view its current inventory. You can type the code from a QR label or scan it with a barcode reader.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <form onSubmit={(e) => { e.preventDefault(); handleLookup(lookupCode) }} className="flex gap-2">
                <Input
                  placeholder="e.g. MAIN, REG-B..."
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value)}
                  autoFocus
                  className="font-mono"
                />
                <Button type="submit" disabled={lookupLoading || !lookupCode.trim()}>
                  {lookupLoading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
                </Button>
              </form>

              {lookupError && (
                <p className="text-sm text-destructive">{lookupError}</p>
              )}

              {lookupResult && (
                <div className="space-y-3 animate-in fade-in-0 slide-in-from-bottom-2 duration-200">
                  <div className="flex items-center gap-2">
                    <MapPin className="size-4 text-muted-foreground" />
                    <span className="font-medium">{lookupResult.location.name}</span>
                    {lookupResult.location.code && (
                      <Badge variant="outline" className="font-mono text-xs">{lookupResult.location.code}</Badge>
                    )}
                    {!lookupResult.location.is_active && (
                      <Badge variant="secondary" className="text-xs">Archived</Badge>
                    )}
                  </div>

                  <div className="rounded-lg border">
                    <div className="px-3 py-2 border-b bg-muted/50">
                      <p className="text-xs font-medium text-muted-foreground">Products in this location</p>
                    </div>
                    {lookupResult.products.length === 0 ? (
                      <div className="px-3 py-4 text-sm text-muted-foreground text-center">No products at this location</div>
                    ) : (
                      <div className="divide-y max-h-64 overflow-y-auto">
                        {lookupResult.products.map((p, i) => (
                          <div key={i} className="flex items-center justify-between px-3 py-2.5 text-sm">
                            <div className="flex items-center gap-2 truncate mr-2">
                              <Package className="size-3.5 text-muted-foreground shrink-0" />
                              <span className="truncate">{p.product_name}</span>
                            </div>
                            <span className="font-semibold tabular-nums shrink-0">{p.quantity}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {lookupResult.products.length > 0 && (
                      <div className="px-3 py-2 border-t bg-muted/30 flex items-center justify-between text-xs text-muted-foreground">
                        <span>{lookupResult.products.length} product{lookupResult.products.length !== 1 ? "s" : ""}</span>
                        <span className="font-medium text-foreground">{lookupResult.products.reduce((s, p) => s + p.quantity, 0)} total units</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setLookupOpen(false)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </section>

      {/* ─── Location Detail Sheet ─── */}
      <LocationDetailSheet
        open={!!detailTarget}
        onOpenChange={(open) => !open && setDetailTarget(null)}
        locationId={detailTarget?.id || null}
        locationName={detailTarget?.name}
      />

      {/* ─── Export Configurator Dialog ─── */}
      <LocationExportDialog
        open={!!exportTarget}
        onOpenChange={(open) => !open && setExportTarget(null)}
        locationId={exportTarget?.id || null}
        locationName={exportTarget?.name}
      />
    </div>
  )
}
