"use client"

import * as React from "react"
import {
  type ColumnDef,
  type SortingState,
  type PaginationState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { UserInspectDialog, type InspectUserData } from "@/components/users/user-inspect-dialog"
import { LocationFilterCombobox } from "@/components/ui/location-filter-combobox"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent,
  DropdownMenuTrigger, DropdownMenuItem, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import {
  ChevronFirstIcon, ChevronLastIcon, ChevronLeftIcon, ChevronRightIcon,
  Search, Loader2, Columns3Icon, Plus, ClipboardCheck, Download, Check, ChevronDown,
  MapPin, ArrowUpDown, CircleXIcon, MoreHorizontal, Eye, PackageSearch, RotateCcw, Lock,
} from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

// ─── Types ──────────────────────────────────────────────────────────

interface StockTakeRow {
  id: string
  location_id: string
  location_name: string
  status: string
  reference: string | null
  notes: string | null
  started_at: string
  posted_at: string | null
  created_by: string | null
  created_by_name: string | null
  created_by_email: string | null
  created_by_image: string | null
  items_total: number
  items_counted: number
  discrepancies_count: number
}

interface StorageLocation {
  id: string
  name: string
}

// ─── Breadcrumbs ────────────────────────────────────────────────────

const breadcrumbs = [
  { label: "Workspace" },
  { label: "Inventory", href: "/inventory/stock" },
  { label: "Stock Take" },
]

// ─── Page ───────────────────────────────────────────────────────────

export default function StockTakePage() {
  const { user } = useCurrentUser()
  const router = useRouter()
  const isAdmin = user?.role === "owner" || user?.role === "admin"
  const id = React.useId()

  // Inspect user dialog
  const [inspectUser, setInspectUser] = React.useState<InspectUserData | null>(null)
  const [inspectUserOpen, setInspectUserOpen] = React.useState(false)

  // Data
  const [rows, setRows] = React.useState<StockTakeRow[]>([])
  const [loading, setLoading] = React.useState(true)
  const [totalRows, setTotalRows] = React.useState(0)
  const [locations, setLocations] = React.useState<StorageLocation[]>([])

  // Filters
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<string>("all")
  const [locationFilter, setLocationFilter] = React.useState<string>("all")

  // Create dialog
  const [createOpen, setCreateOpen] = React.useState(false)
  const [createLocationOpen, setCreateLocationOpen] = React.useState(false)
  const [createLocationId, setCreateLocationId] = React.useState("")
  const [createReference, setCreateReference] = React.useState("")
  const [createNotes, setCreateNotes] = React.useState("")
  const [creating, setCreating] = React.useState(false)

  // Table
  const [sorting, setSorting] = React.useState<SortingState>([])

  const {
    loaded: prefsLoaded,
    pageSize,
    columnVisibility,
    onPageSizeChange,
    onColumnVisibilityChange,
  } = useTablePreferences({
    pageKey: "ws_stock_takes",
    defaultPageSize: 25,
    defaultColumnVisibility: {
      reference: true,
      location_name: true,
      status: true,
      progress: true,
      discrepancies_count: true,
      started_at: true,
      created_by_name: true,
    },
  })

  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize })
  React.useEffect(() => { setPagination(prev => ({ ...prev, pageSize })) }, [pageSize])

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

  // Fetch stock takes
  const fetchData = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (debouncedSearch) params.set("q", debouncedSearch)
      if (statusFilter && statusFilter !== "all") params.set("status", statusFilter)
      if (locationFilter && locationFilter !== "all") params.set("location_id", locationFilter)
      params.set("page", String(pagination.pageIndex + 1))
      params.set("limit", String(pagination.pageSize))

      const res = await fetch(`/api/stock-takes?${params}`)
      const data = await res.json()
      setRows(data.rows || [])
      setTotalRows(data.pagination?.total || 0)
    } catch {
      toast.error("Failed to load stock takes")
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, statusFilter, locationFilter, pagination.pageIndex, pagination.pageSize])

  React.useEffect(() => { if (prefsLoaded) fetchData() }, [fetchData, prefsLoaded])

  // Reset page on filter change
  React.useEffect(() => {
    setPagination(prev => ({ ...prev, pageIndex: 0 }))
  }, [debouncedSearch, statusFilter, locationFilter])

  // Create stock take
  const handleCreate = async () => {
    if (!createLocationId) {
      toast.error("Please select a location")
      return
    }
    setCreating(true)
    try {
      const res = await fetch("/api/stock-takes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location_id: createLocationId,
          reference: createReference || null,
          notes: createNotes || null,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        if (res.status === 409 && data.existing_id) {
          toast.error(data.error, {
            action: {
              label: "Open existing",
              onClick: () => router.push(`/inventory/stock-take/${data.existing_id}`),
            },
          })
        } else {
          toast.error(data.error || "Failed to create stock take")
        }
        return
      }
      toast.success("Stock take created")
      setCreateOpen(false)
      setCreateLocationId("")
      setCreateReference("")
      setCreateNotes("")
      router.push(`/inventory/stock-take/${data.id}`)
    } catch {
      toast.error("Failed to create stock take")
    } finally {
      setCreating(false)
    }
  }

  // Status badge
  const statusBadge = (status: string) => {
    const config: Record<string, { dot: string; text: string; label: string }> = {
      in_progress: { dot: "bg-blue-500", text: "text-blue-700 dark:text-blue-400", label: "In Progress" },
      posted: { dot: "bg-green-500", text: "text-green-700 dark:text-green-400", label: "Posted" },
      canceled: { dot: "bg-gray-400", text: "text-gray-500 dark:text-gray-400", label: "Canceled" },
    }
    const c = config[status] || { dot: "bg-gray-400", text: "text-muted-foreground", label: status }
    return (
      <Badge variant="outline" className="gap-1.5 font-medium">
        {status === "posted" ? (
          <Lock className="size-3 text-green-600 dark:text-green-400" />
        ) : (
          <span className={cn("size-1.5 rounded-full", c.dot)} />
        )}
        <span className={c.text}>{c.label}</span>
      </Badge>
    )
  }

  // Columns
  const columns = React.useMemo<ColumnDef<StockTakeRow>[]>(() => [
    {
      accessorKey: "started_at",
      header: ({ column }) => (
        <Button variant="ghost" size="sm" className="-ml-3 h-8" onClick={() => column.toggleSorting()}>
          Date
          <ArrowUpDown className="ml-1 size-3.5" />
        </Button>
      ),
      cell: ({ row }) => (
        <Link href={`/inventory/stock-take/${row.original.id}`} className="text-sm hover:underline">
          {format(new Date(row.original.started_at), "MMM d, yyyy HH:mm")}
        </Link>
      ),
    },
    {
      accessorKey: "reference",
      header: "Reference",
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{row.original.reference || "—"}</span>
      ),
    },
    {
      accessorKey: "location_name",
      header: "Location",
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <MapPin className="size-3.5 text-muted-foreground" />
          <span className="text-sm">{row.original.location_name}</span>
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => statusBadge(row.original.status),
    },
    {
      id: "progress",
      header: "Progress",
      cell: ({ row }) => {
        const { items_counted, items_total } = row.original
        const pct = items_total > 0 ? Math.round((items_counted / items_total) * 100) : 0
        return (
          <div className="flex items-center gap-2">
            <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={cn("h-full rounded-full", pct === 100 ? "bg-green-500" : "bg-blue-500")}
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">{items_counted}/{items_total}</span>
          </div>
        )
      },
    },
    {
      accessorKey: "discrepancies_count",
      header: () => <div className="text-right">Discrepancies</div>,
      cell: ({ row }) => (
        <div className="text-right">
          {row.original.discrepancies_count > 0 ? (
            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-400">
              {row.original.discrepancies_count}
            </Badge>
          ) : (
            <span className="text-sm text-muted-foreground">0</span>
          )}
        </div>
      ),
    },
    {
      accessorKey: "created_by_name",
      header: "Created by",
      cell: ({ row }) => {
        const r = row.original
        if (!r.created_by_name) return <span className="text-xs text-muted-foreground">—</span>
        const initials = r.created_by_name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)
        return (
          <button
            type="button"
            className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
            onClick={(e) => { e.stopPropagation(); setInspectUser({ name: r.created_by_name!, email: r.created_by_email, image: r.created_by_image, userId: r.created_by }); setInspectUserOpen(true) }}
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
    {
      id: "actions",
      header: () => <div className="text-right">Actions</div>,
      cell: ({ row }) => (
        <div className="text-right">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => router.push(`/inventory/stock-take/${row.original.id}`)}>
                <Eye className="mr-2 size-4" />
                View details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push(`/inventory/stock?location=${row.original.location_id}`)}>
                <PackageSearch className="mr-2 size-4" />
                Inspect stock
              </DropdownMenuItem>
              {isAdmin && row.original.status === "posted" && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={async () => {
                    const res = await fetch(`/api/stock-takes/${row.original.id}/recount`, { method: "POST" })
                    const d = await res.json()
                    if (!res.ok) {
                      if (d.existing_id) {
                        toast.error(d.error || "An active stock take already exists")
                        router.push(`/inventory/stock-take/${d.existing_id}`)
                      } else {
                        toast.error(d.error || "Failed to create recount")
                      }
                      return
                    }
                    toast.success("Recount stock take created")
                    router.push(`/inventory/stock-take/${d.new_stock_take_id}`)
                  }}>
                    <RotateCcw className="mr-2 size-4" />
                    Recount
                  </DropdownMenuItem>
                </>
              )}
              {isAdmin && row.original.status === "canceled" && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={async () => {
                    const res = await fetch(`/api/stock-takes/${row.original.id}/reopen`, { method: "POST" })
                    const d = await res.json()
                    if (!res.ok) { toast.error(d.error || "Failed to reopen"); return }
                    toast.success("Stock take reopened")
                    fetchData()
                  }}>
                    <RotateCcw className="mr-2 size-4" />
                    Reopen
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ], [])

  const pageCount = Math.ceil(totalRows / pagination.pageSize)

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, pagination, columnVisibility },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === "function" ? updater(columnVisibility) : updater
      onColumnVisibilityChange(next)
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    manualPagination: true,
    pageCount,
  })

  return (
    <div className="flex flex-col min-h-screen">
      <PageHeader breadcrumbs={breadcrumbs} />
      <section className="flex-1 p-4 md:p-6 space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Stock Take</h1>
            <p className="text-sm text-muted-foreground">
              Count and reconcile inventory at each location.
            </p>
          </div>
          {isAdmin && (
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 size-4" />
                  New Stock Take
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>New Stock Take</DialogTitle>
                  <DialogDescription>
                    Select a location to begin counting. The system will snapshot current expected quantities.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div className="space-y-2">
                    <Label>Location <span className="text-destructive">*</span></Label>
                    <Popover open={createLocationOpen} onOpenChange={setCreateLocationOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          role="combobox"
                          aria-expanded={createLocationOpen}
                          className="w-full justify-between font-normal"
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <MapPin className="size-3.5 shrink-0 opacity-60" />
                            {createLocationId
                              ? locations.find(l => l.id === createLocationId)?.name
                              : "Search and select a location..."}
                          </span>
                          <ChevronDown className="ml-1 size-3.5 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                        <Command>
                          <CommandInput placeholder="Search locations..." />
                          <CommandList>
                            <CommandEmpty>No location found.</CommandEmpty>
                            <CommandGroup>
                              {locations.map(l => (
                                <CommandItem
                                  key={l.id}
                                  value={l.name}
                                  onSelect={() => { setCreateLocationId(l.id); setCreateLocationOpen(false) }}
                                >
                                  <MapPin className="mr-2 size-3.5 opacity-60" />
                                  <span>{l.name}</span>
                                  {createLocationId === l.id && <Check className="ml-auto size-4" />}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div className="space-y-2">
                    <Label>Reference <span className="text-muted-foreground text-xs">(optional)</span></Label>
                    <Input
                      value={createReference}
                      onChange={e => setCreateReference(e.target.value)}
                      placeholder="e.g. Monthly count Jan 2026"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Notes <span className="text-muted-foreground text-xs">(optional)</span></Label>
                    <Textarea
                      value={createNotes}
                      onChange={e => setCreateNotes(e.target.value)}
                      placeholder="Any additional notes..."
                      rows={3}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
                  <Button onClick={handleCreate} disabled={creating || !createLocationId}>
                    {creating && <Loader2 className="mr-2 size-4 animate-spin" />}
                    Start Stock Take
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Search reference..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[150px] h-9">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="posted">Posted</SelectItem>
              <SelectItem value="canceled">Canceled</SelectItem>
            </SelectContent>
          </Select>
          <LocationFilterCombobox
            locations={locations}
            value={locationFilter}
            onValueChange={setLocationFilter}
          />
          {(search || statusFilter !== "all" || locationFilter !== "all") && (
            <Button variant="ghost" size="sm" className="h-9" onClick={() => { setSearch(""); setStatusFilter("all"); setLocationFilter("all") }}>
              <CircleXIcon className="mr-1 size-3.5" /> Clear
            </Button>
          )}
          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-9"
              onClick={() => {
                if (rows.length === 0) { toast.error("No data to export"); return }
                const headers = ["Date", "Reference", "Location", "Status", "Items Total", "Items Counted", "Discrepancies", "Created By", "Posted At"]
                const csvRows = rows.map(r => [
                  r.started_at ? format(new Date(r.started_at), "yyyy-MM-dd HH:mm") : "",
                  r.reference || "",
                  r.location_name || "",
                  r.status === "in_progress" ? "In Progress" : r.status === "posted" ? "Posted" : r.status === "canceled" ? "Canceled" : r.status,
                  String(r.items_total),
                  String(r.items_counted),
                  String(r.discrepancies_count),
                  r.created_by_name || "",
                  r.posted_at ? format(new Date(r.posted_at), "yyyy-MM-dd HH:mm") : "",
                ])
                const csv = [headers, ...csvRows].map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n")
                const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" })
                const url = URL.createObjectURL(blob)
                const a = document.createElement("a")
                a.href = url
                a.download = `stock-takes-${format(new Date(), "yyyy-MM-dd")}.csv`
                a.click()
                URL.revokeObjectURL(url)
                toast.success(`Exported ${rows.length} stock take${rows.length !== 1 ? "s" : ""}`)
              }}
              disabled={rows.length === 0}
            >
              <Download className="mr-1 size-3.5" /> Export CSV
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-9">
                  <Columns3Icon className="mr-1 size-3.5" /> View
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {table.getAllLeafColumns().map(col => (
                  <DropdownMenuCheckboxItem
                    key={col.id}
                    checked={col.getIsVisible()}
                    onCheckedChange={v => col.toggleVisibility(!!v)}
                  >
                    {typeof col.columnDef.header === "string" ? col.columnDef.header : col.id}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Table */}
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map(hg => (
                <TableRow key={hg.id}>
                  {hg.headers.map(h => (
                    <TableHead key={h.id}>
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
                    <PageLoader message="Loading stock takes..." />
                  </TableCell>
                </TableRow>
              ) : table.getRowModel().rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-32 text-center text-muted-foreground">
                    <div className="flex flex-col items-center gap-2">
                      <ClipboardCheck className="size-8 text-muted-foreground/50" />
                      <p>No stock takes found.</p>
                      {isAdmin && (
                        <Button size="sm" variant="outline" onClick={() => setCreateOpen(true)}>
                          <Plus className="mr-1 size-3.5" /> New Stock Take
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                table.getRowModel().rows.map(row => (
                  <TableRow
                    key={row.id}
                    className="hover:bg-muted/50"
                  >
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
        <div className="flex items-center justify-between gap-8">
          <div className="flex items-center gap-3">
            <Label className="max-sm:sr-only" htmlFor={id}>Rows per page</Label>
            <Select value={String(pagination.pageSize)} onValueChange={v => { const n = Number(v); setPagination(p => ({ ...p, pageSize: n, pageIndex: 0 })); onPageSizeChange(n) }}>
              <SelectTrigger className="w-fit whitespace-nowrap" id={id}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="[&_*[role=option]>span]:start-auto [&_*[role=option]>span]:end-2 [&_*[role=option]]:ps-2 [&_*[role=option]]:pe-8">
                {[5, 10, 25, 50].map(v => (
                  <SelectItem key={v} value={String(v)}>{v}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex grow justify-end whitespace-nowrap text-muted-foreground text-sm">
            <p aria-live="polite" className="whitespace-nowrap text-muted-foreground text-sm">
              <span className="text-foreground">
                {totalRows === 0 ? 0 : pagination.pageIndex * pagination.pageSize + 1}-{Math.min((pagination.pageIndex + 1) * pagination.pageSize, totalRows)}
              </span>{" "}
              of <span className="text-foreground">{totalRows}</span>
            </p>
          </div>
          <div>
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <Button aria-label="Go to first page" className="disabled:pointer-events-none disabled:opacity-50" disabled={pagination.pageIndex === 0} onClick={() => setPagination(p => ({ ...p, pageIndex: 0 }))} size="icon" variant="outline">
                    <ChevronFirstIcon aria-hidden="true" size={16} />
                  </Button>
                </PaginationItem>
                <PaginationItem>
                  <Button aria-label="Go to previous page" className="disabled:pointer-events-none disabled:opacity-50" disabled={pagination.pageIndex === 0} onClick={() => setPagination(p => ({ ...p, pageIndex: p.pageIndex - 1 }))} size="icon" variant="outline">
                    <ChevronLeftIcon aria-hidden="true" size={16} />
                  </Button>
                </PaginationItem>
                <PaginationItem>
                  <Button aria-label="Go to next page" className="disabled:pointer-events-none disabled:opacity-50" disabled={pagination.pageIndex >= pageCount - 1} onClick={() => setPagination(p => ({ ...p, pageIndex: p.pageIndex + 1 }))} size="icon" variant="outline">
                    <ChevronRightIcon aria-hidden="true" size={16} />
                  </Button>
                </PaginationItem>
                <PaginationItem>
                  <Button aria-label="Go to last page" className="disabled:pointer-events-none disabled:opacity-50" disabled={pagination.pageIndex >= pageCount - 1} onClick={() => setPagination(p => ({ ...p, pageIndex: pageCount - 1 }))} size="icon" variant="outline">
                    <ChevronLastIcon aria-hidden="true" size={16} />
                  </Button>
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </div>
      </section>

      <UserInspectDialog open={inspectUserOpen} onOpenChange={setInspectUserOpen} user={inspectUser} />
    </div>
  )
}
