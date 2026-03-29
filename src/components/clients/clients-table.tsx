"use client"

import { useRouter } from "next/navigation"
import { useId, useMemo, useRef, useState, useCallback, useEffect } from "react"

import {
  type ColumnDef,
  type ColumnFiltersState,
  type FilterFn,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type PaginationState,
  type Row,
  type RowSelectionState,
  type SortingState,
  useReactTable,
  type VisibilityState,
} from "@tanstack/react-table"
import {
  ArchiveXIcon,
  Ban,
  Building2,
  ChevronDownIcon,
  ChevronFirstIcon,
  ChevronLastIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CircleAlertIcon,
  CircleCheck,
  CircleXIcon,
  Columns3Icon,
  EllipsisIcon,
  EyeIcon,
  FileTextIcon,
  ListFilterIcon,
  PlusIcon,
  SettingsIcon,
  StarIcon,
  StarOffIcon,
  TrashIcon,
  UserIcon,
  RotateCcwIcon,
  Users2,
  UserCog2,
  Layers,
  Tag,
  ImageIcon,
} from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import { StatusBadge } from "@/components/ui/status-badge"
import { TierBadge } from "@/components/ui/tier-badge"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { ClientEditDrawer } from "@/components/clients/client-edit-drawer"
import { DeleteClientDialog } from "@/components/clients/delete-client-dialog"
import { ArchiveClientDialog } from "@/components/clients/archive-client-dialog"
import { ClientDetailsDrawer } from "@/components/clients/client-details-drawer"
import { ClientPurchaseHistoryDrawer } from "@/components/clients/client-purchase-history-drawer"
import { RecentPurchases } from "@/components/clients/recent-purchases"
import { ClientInviteDialog } from "@/components/clients/client-invite-dialog"
import { AddClientDialog } from "@/components/clients/add-client-dialog"
import { ClientAddDrawer } from "@/components/clients/client-add-drawer"
import { FavoriteClientDialog } from "@/components/clients/favorite-client-dialog"
import { ClientTagsDialog } from "@/components/clients/client-tags-dialog"
import { BulkClientTagsDialog } from "@/components/clients/bulk-client-tags-dialog"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { ClientStatusDialog } from "@/components/clients/client-status-dialog"
import { BlockClientDialog } from "@/components/clients/block-client-dialog"
import { InactiveClientDialog } from "@/components/clients/inactive-client-dialog"
import { ChangeClientTierDialog } from "@/components/clients/change-client-tier-dialog"
import { ChangeProfileImageDialog } from "@/components/clients/change-profile-image-dialog"

type Client = {
  id: string
  name: string
  company_name: string | null
  email: string | null
  phone: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string | null
  identification_number: string | null
  vat_number: string | null
  notes: string | null
  is_favorite: number
  status: "active" | "inactive" | "blocked" | "archived"
  created_at: string
  updated_at: string
  archived_at: string | null
  inactive_at: string | null
  blocked_at: string | null
  business_id: string
  tier_id?: string | null
  tier_name?: string | null
  tier_discount_percentage?: number | null
  image_path?: string | null
  thumbnail_path?: string | null
}

type TableClient = {
  id: string
  name: string
  email: string | null
  location: string
  tags: Array<{ name: string; color: string }>
  vat_number: string | null
  is_favorite: boolean
  status: "active" | "inactive" | "blocked" | "archived"
  tier_name: string | null
  tier_discount_percentage: number | null
  thumbnail_path: string | null
}

type ClientsTableProps = {
  clients: Client[]
  userRole: string
  showStatusFilter?: boolean
  onRefresh?: () => void
  currentBusinessId?: string
  hideEmptyStateAction?: boolean
}

const multiColumnFilterFn: FilterFn<TableClient> = (row, _columnId, filterValue) => {
  const content = `${row.original.name} ${row.original.email || ""}`.toLowerCase()
  const query = (filterValue ?? "").toLowerCase().trim()
  return content.includes(query)
}

export function ClientsTable({
  clients,
  userRole,
  showStatusFilter = true,
  onRefresh,
  currentBusinessId,
  hideEmptyStateAction = false,
}: ClientsTableProps) {
  const id = useId()
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)

  const mappedClients = useMemo<TableClient[]>(
    () =>
      clients.map((client) => ({
        id: client.id,
        name: client.name,
        email: client.email,
        location: client.country ? `${client.country}${client.city ? `, ${client.city}` : ""}` : "—",
        tags: (client as typeof client & { tags?: Array<{ name: string; color: string }> }).tags ?? [],
        vat_number: client.vat_number,
        is_favorite: client.is_favorite === 1,
        status: client.status,
        tier_name: client.tier_name || null,
        tier_discount_percentage: client.tier_discount_percentage ?? null,
        thumbnail_path: client.thumbnail_path || null,
      })),
    [clients],
  )

  // Preferences sync
  const prefs = useTablePreferences({ pageKey: "ws_clients", defaultPageSize: 10 })

  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 })

  useEffect(() => {
    if (prefs.loaded) {
      setPagination(prev => ({ ...prev, pageSize: prefs.pageSize }))
      setColumnVisibility(prefs.columnVisibility)
    }
  }, [prefs.loaded, prefs.pageSize, prefs.columnVisibility])
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState(false)
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [isManageTagsOpen, setIsManageTagsOpen] = useState(false)
  const [selectedClient, setSelectedClient] = useState<TableClient | null>(null)
  const [isBulkTagsOpen, setIsBulkTagsOpen] = useState(false)
  const [bulkSelectedClients, setBulkSelectedClients] = useState<Array<{ id: string; name: string; email?: string | null }>>([])
  const [tiers, setTiers] = useState<Array<{ id: string; name: string; discount_percentage: number | null }>>([])

  const canManageClients = userRole === "owner" || userRole === "admin"

  // Fetch tiers for filter
  useEffect(() => {
    const fetchTiers = async () => {
      try {
        const response = await fetch("/api/client-tiers")
        if (response.ok) {
          const data = await response.json()
          setTiers(data.tiers || [])
        }
      } catch (err) {
        console.error("Failed to fetch tiers:", err)
      }
    }
    fetchTiers()
  }, [])

  const tierOptions = useMemo(() => {
    const uniqueTiers = new Map<string, string>()
    clients.forEach((client) => {
      if (client.tier_name) {
        uniqueTiers.set(client.tier_name, client.tier_name)
      }
    })
    return Array.from(uniqueTiers.values()).sort((a, b) => a.localeCompare(b))
  }, [clients])

  const tagOptions = useMemo(() => {
    const uniqueTags = new Map<string, { name: string; color: string }>()
    clients.forEach((client) => {
      const clientTags = (client as typeof client & { tags?: Array<{ name: string; color: string }> }).tags
      clientTags?.forEach((tag: { name: string; color: string }) => {
        uniqueTags.set(tag.name, tag)
      })
    })
    return Array.from(uniqueTags.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [clients])

  const tagFilterFn: FilterFn<TableClient> = (row, _columnId, filterValue) => {
    if (!filterValue || filterValue.length === 0) return true
    const clientTags = row.original.tags.map(t => t.name)
    return filterValue.some((tag: string) => clientTags.includes(tag))
  }

  const handleSuccess = useCallback(() => {
    if (onRefresh) {
      onRefresh()
    } else {
      router.refresh()
    }
  }, [onRefresh, router])

  const columns = useMemo<ColumnDef<TableClient>[]>(
    () => [
      {
        id: "select",
        enableHiding: false,
        enableSorting: false,
        size: 38,
        header: ({ table }) => (
          <Checkbox
            aria-label="Select all"
            checked={
              table.getIsAllPageRowsSelected() ||
              (table.getIsSomePageRowsSelected() && table.getRowModel().rows.length > 0)
            }
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            aria-label="Select row"
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(!!value)}
          />
        ),
      },
      {
        accessorKey: "name",
        header: "Name",
        cell: ({ row }) => {
          const name = row.getValue("name") as string
          const email = row.original.email
          const isFavorite = row.original.is_favorite
          const thumbnailPath = row.original.thumbnail_path
          const initials = name
            .split(" ")
            .map((n) => n[0])
            .join("")
            .toUpperCase()
            .slice(0, 2)
          return (
            <div className="flex items-center gap-3">
              {thumbnailPath ? (
                <img
                  src={thumbnailPath}
                  alt={name}
                  className="size-8 rounded-full object-cover"
                />
              ) : (
                <div className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-medium">
                  {initials}
                </div>
              )}
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-medium text-foreground">{name}</span>
                  {isFavorite && (
                    <StarIcon className="size-3.5 fill-amber-400 text-amber-400" />
                  )}
                </div>
                {email && (
                  <div className="text-xs text-muted-foreground">{email}</div>
                )}
              </div>
            </div>
          )
        },
        filterFn: multiColumnFilterFn,
        enableHiding: false,
        size: 280,
      },
      {
        accessorKey: "location",
        header: "Location",
        size: 180,
      },
      {
        accessorKey: "tags",
        header: "Tags",
        size: 180,
        filterFn: tagFilterFn,
        cell: ({ row }) => {
          const tags = row.getValue("tags") as Array<{ name: string; color: string }>
          if (!tags?.length) return <span className="text-muted-foreground">—</span>
          
          const visibleTags = tags.slice(0, 2)
          const remainingTags = tags.slice(2)
          
          return (
            <div className="flex flex-wrap gap-1 items-center">
              {visibleTags.map((tag) => (
                <Badge 
                  key={tag.name} 
                  variant="outline" 
                  className="text-xs border-0"
                  style={{ 
                    backgroundColor: `${tag.color}20`,
                    color: tag.color,
                  }}
                >
                  {tag.name}
                </Badge>
              ))}
              {remainingTags.length > 0 && (
                <Popover>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <PopoverTrigger asChild>
                        <button className="text-xs text-muted-foreground hover:text-foreground transition-colors font-medium">
                          +{remainingTags.length}
                        </button>
                      </PopoverTrigger>
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      Click to see all tags
                    </TooltipContent>
                  </Tooltip>
                  <PopoverContent className="w-auto p-2" align="start">
                    <div className="flex flex-wrap gap-1 max-w-[250px]">
                      {remainingTags.map((tag) => (
                        <Badge 
                          key={tag.name} 
                          variant="outline" 
                          className="text-xs border-0"
                          style={{ 
                            backgroundColor: `${tag.color}20`,
                            color: tag.color,
                          }}
                        >
                          {tag.name}
                        </Badge>
                      ))}
                    </div>
                  </PopoverContent>
                </Popover>
              )}
            </div>
          )
        },
      },
      {
        accessorKey: "tier_name",
        header: "Pricing Tier",
        size: 120,
        filterFn: (row, _columnId, filterValue) => {
          if (!filterValue) return true
          if (filterValue === "__none__") return !row.original.tier_name
          return row.getValue("tier_name") === filterValue
        },
        cell: ({ row }) => {
          const tierName = row.getValue("tier_name") as string | null
          const tierDiscount = row.original.tier_discount_percentage
          if (!tierName) return <span className="text-muted-foreground">—</span>
          return <TierBadge tierName={tierName} discountPercentage={tierDiscount} />
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        size: 100,
        cell: ({ row }) => {
          const status = row.getValue("status") as "active" | "inactive" | "blocked" | "archived"
          return <StatusBadge status={status} />
        },
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        size: 60,
        cell: ({ row }) => (
          <RowActions
            row={row}
            clients={clients}
            canManageClients={canManageClients}
            onRefresh={onRefresh}
            currentBusinessId={currentBusinessId}
          />
        ),
      },
    ],
    [clients, canManageClients, onRefresh, currentBusinessId],
  )

  const table = useReactTable({
    data: mappedClients,
    columns,
    state: { sorting, columnFilters, columnVisibility, rowSelection, pagination },
    enableSortingRemoval: false,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === 'function' ? updater(columnVisibility) : updater
      setColumnVisibility(next)
      prefs.onColumnVisibilityChange(next)
    },
    onRowSelectionChange: setRowSelection,
    onPaginationChange: (updater) => {
      const next = typeof updater === 'function' ? updater(pagination) : updater
      setPagination(next)
      if (next.pageSize !== pagination.pageSize) prefs.onPageSizeChange(next.pageSize)
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const searchValue = (table.getColumn("name")?.getFilterValue() as string) ?? ""
  const hasActiveFilters = columnFilters.length > 0 || selectedTags.length > 0

  const handleClearFilters = () => {
    setColumnFilters([])
    setSelectedTags([])
    table.getColumn("name")?.setFilterValue("")
    table.getColumn("status")?.setFilterValue("")
    table.getColumn("tier_name")?.setFilterValue("")
    table.getColumn("tags")?.setFilterValue(undefined)
    if (inputRef.current) {
      inputRef.current.value = ""
      inputRef.current.focus()
    }
  }

  const handleClearSelection = () => {
    table.resetRowSelection()
  }

  // Get selected rows that can be deleted
  const getDeleteableRows = () => {
    const selectedRows = table.getSelectedRowModel().rows
    return selectedRows
  }

  const deleteableRows = getDeleteableRows()

  const handleDeleteRows = async () => {
    const rowsToDelete = deleteableRows
    if (rowsToDelete.length === 0) return

    let deleted = 0
    for (const row of rowsToDelete) {
      try {
        const res = await fetch(`/api/clients/${row.original.id}`, { method: "DELETE" })
        if (res.ok) deleted++
      } catch (error) {
        console.error("Failed to delete client:", error)
      }
    }
    if (deleted > 0) toast.success(`${deleted} client${deleted > 1 ? "s" : ""} deleted`)
    table.resetRowSelection()
    router.refresh()
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Input
              ref={inputRef}
              value={searchValue}
              onChange={(event) => table.getColumn("name")?.setFilterValue(event.target.value)}
              placeholder="Filter by name or email..."
              className={cn(
                "peer min-w-60 ps-9",
                Boolean(table.getColumn("name")?.getFilterValue()) && "pe-9",
              )}
            />
            <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50">
              <ListFilterIcon aria-hidden="true" size={16} />
            </div>
            {Boolean(table.getColumn("name")?.getFilterValue()) && (
              <button
                aria-label="Clear filter"
                className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => {
                  table.getColumn("name")?.setFilterValue("")
                  if (inputRef.current) {
                    inputRef.current.focus()
                  }
                }}
                type="button"
              >
                <CircleXIcon aria-hidden="true" size={16} />
              </button>
            )}
          </div>

          {showStatusFilter && (
            <Select
              value={(table.getColumn("status")?.getFilterValue() as string) ?? "all"}
              onValueChange={(value) => table.getColumn("status")?.setFilterValue(value === "all" ? "" : value)}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
                <SelectItem value="blocked">Blocked</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
          )}

          <SearchableSelect
            options={[
              { value: "all", label: "All Tiers" },
              { value: "__none__", label: "No Tier" },
              ...tiers.map((tier) => ({
                value: tier.name, 
                label: tier.name,
                labelComponent: tier.discount_percentage ? (
                  <span className="flex items-center gap-2">
                    <span>{tier.name}</span>
                    <span className="text-muted-foreground text-xs">
                      ({tier.discount_percentage}%)
                    </span>
                  </span>
                ) : undefined
              }))
            ]}
            value={(table.getColumn("tier_name")?.getFilterValue() as string) ?? "all"}
            onValueChange={(value) =>
              table.getColumn("tier_name")?.setFilterValue(value === "all" ? "" : value)
            }
            placeholder="All Tiers"
            searchPlaceholder="Search tiers..."
            emptyMessage="No tiers found."
            className="w-[200px]"
          />

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">
                <Tag aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                Tags
                {selectedTags.length > 0 && (
                  <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                    {selectedTags.length}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto min-w-48 p-3">
              <div className="space-y-3">
                <div className="font-medium text-muted-foreground text-xs">Filter by Tags</div>
                <div className="space-y-2">
                  {tagOptions.map((tag) => (
                    <div className="flex items-center gap-2" key={tag.name}>
                      <Checkbox
                        checked={selectedTags.includes(tag.name)}
                        id={`tag-${tag.name}`}
                        onCheckedChange={(checked: boolean) => {
                          const newTags = checked
                            ? [...selectedTags, tag.name]
                            : selectedTags.filter((t) => t !== tag.name)
                          setSelectedTags(newTags)
                          table.getColumn("tags")?.setFilterValue(newTags.length > 0 ? newTags : undefined)
                        }}
                      />
                      <Label className="flex grow items-center gap-2 font-normal" htmlFor={`tag-${tag.name}`}>
                        <div className="size-3 rounded-full" style={{ backgroundColor: tag.color }} />
                        {tag.name}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            </PopoverContent>
          </Popover>

          <Button
            variant="outline"
            onClick={handleClearFilters}
            disabled={!hasActiveFilters}
          >
            <RotateCcwIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
            Clear Filters
          </Button>

          <Button
            variant="outline"
            onClick={handleClearSelection}
            disabled={table.getSelectedRowModel().rows.length === 0}
          >
            <CircleXIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
            Clear Selection
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">
                <Columns3Icon
                  aria-hidden="true"
                  className="-ms-1 opacity-60"
                  size={16}
                />
                View
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <Label className="px-2 py-1.5 text-xs font-medium text-muted-foreground">Toggle columns</Label>
              {table
                .getAllColumns()
                .filter((column) => column.getCanHide())
                .map((column) => {
                  return (
                    <DropdownMenuCheckboxItem
                      checked={column.getIsVisible()}
                      className="capitalize"
                      key={column.id}
                      onCheckedChange={(value) => column.toggleVisibility(!!value)}
                      onSelect={(event) => event.preventDefault()}
                    >
                      {column.id}
                    </DropdownMenuCheckboxItem>
                  )
                })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="flex items-center gap-3">
          {table.getSelectedRowModel().rows.length > 0 && canManageClients && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  const selectedRows = table.getSelectedRowModel().rows
                  if (selectedRows.length > 0) {
                    const clients = selectedRows.map(row => ({ 
                      id: row.original.id, 
                      name: row.original.name,
                      email: row.original.email 
                    }))
                    setBulkSelectedClients(clients)
                    setIsBulkTagsOpen(true)
                  }
                }}
              >
                <Tag aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                Manage Tags
                <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                  {table.getSelectedRowModel().rows.length}
                </span>
              </Button>
              <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline">
                  <TrashIcon
                    aria-hidden="true"
                    className="-ms-1 opacity-60"
                    size={16}
                  />
                  Delete
                  <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                    {deleteableRows.length}
                  </span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                  <div
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10"
                  >
                    <CircleAlertIcon className="text-destructive opacity-80" size={16} />
                  </div>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Are you absolutely sure?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      This action cannot be undone. This will permanently delete{" "}
                      {deleteableRows.length}{" "}
                      {deleteableRows.length === 1 ? "client" : "clients"}.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                </div>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteRows} className="px-4 bg-destructive hover:bg-destructive/90">
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            </>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-md border bg-background">
        <Table className="table-fixed">
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow className="hover:bg-transparent" key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead
                      className="h-11"
                      key={header.id}
                      style={{ width: `${header.getSize()}px` }}
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <div
                          className={cn(
                            header.column.getCanSort() &&
                              "flex h-full cursor-pointer select-none items-center justify-between gap-2",
                          )}
                          onClick={header.column.getToggleSortingHandler()}
                          onKeyDown={(e) => {
                            if (
                              header.column.getCanSort() &&
                              (e.key === "Enter" || e.key === " ")
                            ) {
                              e.preventDefault()
                              header.column.getToggleSortingHandler()?.(e)
                            }
                          }}
                          tabIndex={header.column.getCanSort() ? 0 : undefined}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                          {{
                            asc: (
                              <ChevronUpIcon
                                aria-hidden="true"
                                className="shrink-0 opacity-60"
                                size={16}
                              />
                            ),
                            desc: (
                              <ChevronDownIcon
                                aria-hidden="true"
                                className="shrink-0 opacity-60"
                                size={16}
                              />
                            ),
                          }[header.column.getIsSorted() as string] ?? null}
                        </div>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )
                      )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  data-state={row.getIsSelected() && "selected"}
                  key={row.id}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell className="last:py-0" key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  className="h-48 text-center"
                  colSpan={columns.length}
                >
                  {searchValue ? (
                    <div className="flex flex-col items-center justify-center gap-4">
                      <div className="flex size-16 items-center justify-center rounded-full bg-muted">
                        <Users2 className="size-8 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">No clients match your search</p>
                        <p className="text-sm text-muted-foreground">Try adjusting your search terms.</p>
                      </div>
                      <Button variant="outline" onClick={() => table.getColumn("name")?.setFilterValue("")}>
                        Clear Search
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-4">
                      <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                        <Users2 className="size-8 text-muted-foreground/50" />
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-lg font-semibold text-foreground">No clients found</h3>
                        <p className="text-sm text-muted-foreground max-w-sm">
                          Get started by adding your first client. You can import existing clients or create new ones manually.
                        </p>
                      </div>
                      {canManageClients && !hideEmptyStateAction && (
                        <Button onClick={() => setIsAddDrawerOpen(true)} className="mt-2">
                          <PlusIcon className="mr-2 h-4 w-4" />
                          Add Client
                        </Button>
                      )}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between gap-8">
        <div className="flex items-center gap-3">
          <Label className="max-sm:sr-only" htmlFor={id}>
            Rows per page
          </Label>
          <Select
            onValueChange={(value) => {
              table.setPageSize(Number(value))
            }}
            value={table.getState().pagination.pageSize.toString()}
          >
            <SelectTrigger className="w-fit whitespace-nowrap" id={id}>
              <SelectValue placeholder="Select number of results" />
            </SelectTrigger>
            <SelectContent className="[&_*[role=option]>span]:start-auto [&_*[role=option]>span]:end-2 [&_*[role=option]]:ps-2 [&_*[role=option]]:pe-8">
              {[5, 10, 25, 50].map((pageSize) => (
                <SelectItem key={pageSize} value={pageSize.toString()}>
                  {pageSize}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex grow justify-end whitespace-nowrap text-muted-foreground text-sm">
          <p
            aria-live="polite"
            className="whitespace-nowrap text-muted-foreground text-sm"
          >
            <span className="text-foreground">
              {table.getState().pagination.pageIndex *
                table.getState().pagination.pageSize +
                1}
              -
              {Math.min(
                Math.max(
                  table.getState().pagination.pageIndex *
                    table.getState().pagination.pageSize +
                    table.getState().pagination.pageSize,
                  0,
                ),
                table.getRowCount(),
              )}
            </span>{" "}
            of{" "}
            <span className="text-foreground">
              {table.getRowCount().toString()}
            </span>
          </p>
        </div>

        <div>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <Button
                  aria-label="Go to first page"
                  className="disabled:pointer-events-none disabled:opacity-50"
                  disabled={!table.getCanPreviousPage()}
                  onClick={() => table.firstPage()}
                  size="icon"
                  variant="outline"
                >
                  <ChevronFirstIcon aria-hidden="true" size={16} />
                </Button>
              </PaginationItem>
              <PaginationItem>
                <Button
                  aria-label="Go to previous page"
                  className="disabled:pointer-events-none disabled:opacity-50"
                  disabled={!table.getCanPreviousPage()}
                  onClick={() => table.previousPage()}
                  size="icon"
                  variant="outline"
                >
                  <ChevronLeftIcon aria-hidden="true" size={16} />
                </Button>
              </PaginationItem>
              <PaginationItem>
                <Button
                  aria-label="Go to next page"
                  className="disabled:pointer-events-none disabled:opacity-50"
                  disabled={!table.getCanNextPage()}
                  onClick={() => table.nextPage()}
                  size="icon"
                  variant="outline"
                >
                  <ChevronRightIcon aria-hidden="true" size={16} />
                </Button>
              </PaginationItem>
              <PaginationItem>
                <Button
                  aria-label="Go to last page"
                  className="disabled:pointer-events-none disabled:opacity-50"
                  disabled={!table.getCanNextPage()}
                  onClick={() => table.lastPage()}
                  size="icon"
                  variant="outline"
                >
                  <ChevronLastIcon aria-hidden="true" size={16} />
                </Button>
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </div>

      {canManageClients && (
        <AddClientDialog
          open={isAddDialogOpen}
          onOpenChange={setIsAddDialogOpen}
          onSuccess={handleSuccess}
        />
      )}

      {canManageClients && (
        <ClientAddDrawer
          open={isAddDrawerOpen}
          onOpenChange={setIsAddDrawerOpen}
          onSuccess={handleSuccess}
        />
      )}

      <ClientTagsDialog
        open={isManageTagsOpen}
        onOpenChange={setIsManageTagsOpen}
        client={selectedClient ? { id: selectedClient.id, name: selectedClient.name } : null}
        onSuccess={handleSuccess}
      />

      <BulkClientTagsDialog
        open={isBulkTagsOpen}
        onOpenChange={setIsBulkTagsOpen}
        clients={bulkSelectedClients}
        onSuccess={handleSuccess}
      />
    </div>
  )
}

function RowActions({
  row,
  clients,
  canManageClients,
  onRefresh,
  currentBusinessId,
}: {
  row: Row<TableClient>
  clients: Client[]
  canManageClients: boolean
  onRefresh?: () => void
  currentBusinessId?: string
}) {
  const client = clients.find((c) => c.id === row.original.id)

  const [isViewDrawerOpen, setIsViewDrawerOpen] = useState(false)
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false)
  const [isPurchaseHistoryDrawerOpen, setIsPurchaseHistoryDrawerOpen] = useState(false)
  const [isFavoriteDialogOpen, setIsFavoriteDialogOpen] = useState(false)
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState(false)
  const [isBlockDialogOpen, setIsBlockDialogOpen] = useState(false)
  const [isInactiveDialogOpen, setIsInactiveDialogOpen] = useState(false)
  const [isChangeTierDialogOpen, setIsChangeTierDialogOpen] = useState(false)
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false)
  const [isManageTagsDialogOpen, setIsManageTagsDialogOpen] = useState(false)
  const [isChangeProfileImageDialogOpen, setIsChangeProfileImageDialogOpen] = useState(false)

  const handleSuccess = () => {
    onRefresh?.()
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <div className="flex justify-end">
            <Button aria-label="Row actions" variant="ghost" size="icon">
              <EllipsisIcon className="h-4 w-4" />
            </Button>
          </div>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => setIsViewDrawerOpen(true)}>
              <EyeIcon className="mr-2 h-4 w-4" />
              View client
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setIsPurchaseHistoryDrawerOpen(true)}>
              <FileTextIcon className="mr-2 h-4 w-4" />
              Purchase history
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => setIsFavoriteDialogOpen(true)}
              disabled={client?.status === "blocked"}
            >
              {client?.is_favorite ? (
                <StarOffIcon className="mr-2 h-4 w-4 " />
              ) : (
                <StarIcon className="mr-2 h-4 w-4 fill-amber-400 text-amber-400" />
              )}
              {client?.is_favorite ? "Remove favorite" : "Add favorite"}
              {client?.status === "blocked" && (
                <span className="ml-2 text-xs text-muted-foreground">(blocked)</span>
              )}
            </DropdownMenuItem>
          </DropdownMenuGroup>
          
          {canManageClients && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => setIsEditDrawerOpen(true)}>
                  <UserIcon className="mr-2 h-4 w-4" />
                  Edit client
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsChangeProfileImageDialogOpen(true)}>
                  <ImageIcon className="mr-2 h-4 w-4" />
                  Change profile image
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsChangeTierDialogOpen(true)}>
                  <Layers className="mr-2 h-4 w-4" />
                  Change pricing tier
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsStatusDialogOpen(true)}>
                  <UserCog2 className="mr-2 h-4 w-4" />
                  Manage status
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsManageTagsDialogOpen(true)}>
                  <Tag className="mr-2 h-4 w-4" />
                  Manage tags
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setIsInviteDialogOpen(true)}>
                  <Building2 className="mr-2 h-4 w-4" />
                  Invite to other business
                </DropdownMenuItem>
              </DropdownMenuGroup>
            </>
          )}
          {canManageClients && (
            <>
              <DropdownMenuSeparator />
              {/* Status-specific actions */}
              {client?.status === "blocked" ? (
                // Only show Unblock for blocked clients
                <DropdownMenuItem onClick={() => setIsBlockDialogOpen(true)}>
                  <CircleCheck className="mr-2 h-4 w-4" />
                  Unblock client
                </DropdownMenuItem>
              ) : client?.status === "archived" ? (
                // Show Activate and Block for archived clients
                <>
                  <DropdownMenuItem onClick={() => setIsInactiveDialogOpen(true)}>
                    <CircleCheck className="mr-2 h-4 w-4" />
                    Activate
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsBlockDialogOpen(true)}>
                    <CircleXIcon className="mr-2 h-4 w-4" />
                    Block client
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsArchiveDialogOpen(true)}>
                    <RotateCcwIcon className="mr-2 h-4 w-4" />
                    Restore client
                  </DropdownMenuItem>
                </>
              ) : client?.status === "inactive" ? (
                // Show Activate, Block, and Archive for inactive clients
                <>
                  <DropdownMenuItem onClick={() => setIsInactiveDialogOpen(true)}>
                    <CircleCheck className="mr-2 h-4 w-4" />
                    Activate
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsBlockDialogOpen(true)}>
                    <CircleXIcon className="mr-2 h-4 w-4" />
                    Block client
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsArchiveDialogOpen(true)}>
                    <ArchiveXIcon className="mr-2 h-4 w-4" />
                    Archive client
                  </DropdownMenuItem>
                </>
              ) : (
                // Show Mark inactive, Block, and Archive for active clients
                <>
                  <DropdownMenuItem onClick={() => setIsInactiveDialogOpen(true)}>
                    <Ban className="mr-2 h-4 w-4" />
                    Mark inactive
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsBlockDialogOpen(true)}>
                    <CircleXIcon className="mr-2 h-4 w-4" />
                    Block client
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsArchiveDialogOpen(true)}>
                    <ArchiveXIcon className="mr-2 h-4 w-4" />
                    Archive client
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setIsDeleteDialogOpen(true)}
              >
                <TrashIcon className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ClientDetailsDrawer
        open={isViewDrawerOpen}
        onOpenChange={setIsViewDrawerOpen}
        client={client || null}
        onEditClick={() => setIsEditDrawerOpen(true)}
        canEdit={canManageClients}
      />

      <ClientEditDrawer
        open={isEditDrawerOpen}
        onOpenChange={setIsEditDrawerOpen}
        client={client || null}
        onSuccess={handleSuccess}
      />

      <ArchiveClientDialog
        open={isArchiveDialogOpen}
        onOpenChange={setIsArchiveDialogOpen}
        client={client ? { id: client.id, name: client.name, company_name: client.company_name, status: client.status } : null}
        onSuccess={handleSuccess}
      />

      <DeleteClientDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        client={client ? { id: client.id, name: client.name, company_name: client.company_name } : null}
        onSuccess={handleSuccess}
      />

      <ClientPurchaseHistoryDrawer
        open={isPurchaseHistoryDrawerOpen}
        onOpenChange={setIsPurchaseHistoryDrawerOpen}
        client={client ? { id: client.id, name: client.name } : null}
      />

      <FavoriteClientDialog
        open={isFavoriteDialogOpen}
        onOpenChange={setIsFavoriteDialogOpen}
        client={client ? { id: client.id, name: client.name, company_name: client.company_name } : null}
        isFavorite={client?.is_favorite === 1}
        onSuccess={handleSuccess}
      />

      <ClientStatusDialog
        open={isStatusDialogOpen}
        onOpenChange={setIsStatusDialogOpen}
        client={client ? { id: client.id, name: client.name, company_name: client.company_name, status: client.status } : null}
        onSuccess={handleSuccess}
      />

      <BlockClientDialog
        open={isBlockDialogOpen}
        onOpenChange={setIsBlockDialogOpen}
        client={client ? { id: client.id, name: client.name, company_name: client.company_name, status: client.status } : null}
        onSuccess={handleSuccess}
      />

      <InactiveClientDialog
        open={isInactiveDialogOpen}
        onOpenChange={setIsInactiveDialogOpen}
        client={client ? { id: client.id, name: client.name, company_name: client.company_name, status: client.status } : null}
        onSuccess={handleSuccess}
      />

      <ChangeClientTierDialog
        open={isChangeTierDialogOpen}
        onOpenChange={setIsChangeTierDialogOpen}
        client={client ? { 
          id: client.id, 
          name: client.name, 
          tier_id: client.tier_id,
          tier_name: client.tier_name
        } : null}
        onSuccess={handleSuccess}
      />

      <ClientInviteDialog
        open={isInviteDialogOpen}
        onOpenChange={setIsInviteDialogOpen}
        clientId={client?.id || ""}
        clientName={client?.name || ""}
        currentUserRole={canManageClients ? "admin" : "employee"}
        currentBusinessId={currentBusinessId}
        onSuccess={handleSuccess}
      />

      <ClientTagsDialog
        open={isManageTagsDialogOpen}
        onOpenChange={setIsManageTagsDialogOpen}
        client={client ? { id: client.id, name: client.name } : null}
        onSuccess={handleSuccess}
      />

      <ChangeProfileImageDialog
        open={isChangeProfileImageDialogOpen}
        onOpenChange={setIsChangeProfileImageDialogOpen}
        client={client ? { 
          id: client.id, 
          name: client.name,
          image_path: client.image_path,
          thumbnail_path: client.thumbnail_path
        } : null}
        onSuccess={handleSuccess}
      />
    </>
  )
}
