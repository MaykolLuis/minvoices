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
import {
  Archive,
  ArchiveRestore,
  CircleAlertIcon,
  CircleXIcon,
  Columns3Icon,
  FilterIcon,
  RotateCcwIcon,
  ListFilterIcon,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  PowerOff,
  Tag,
  Trash2,
  Users,
  ChevronDownIcon,
  ChevronFirstIcon,
  ChevronLastIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  Sparkles,
} from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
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
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination"
import { Textarea } from "@/components/ui/textarea"
import { StatusBadge } from "@/components/ui/status-badge"
import { cn } from "@/lib/utils"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Badge } from "@/components/ui/badge"
import { ClientsWithTagSheet } from "@/components/clients/clients-with-tag-sheet"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface ClientTag {
  id: string
  name: string
  description: string | null
  color: string
  created_at: string
  archived_at: string | null
  clientCount: number
}

const multiColumnFilterFn: FilterFn<ClientTag> = (row, _columnId, filterValue) => {
  const content = `${row.original.name} ${row.original.description ?? ""}`.toLowerCase()
  const query = (filterValue ?? "").toLowerCase().trim()
  return content.includes(query)
}

const statusFilterFn: FilterFn<ClientTag> = (row, _columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true
  const status = row.original.archived_at ? "archived" : "active"
  return filterValue.includes(status)
}

export default function ClientTagsPage() {
  const id = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const { user } = useCurrentUser()

  const [tags, setTags] = React.useState<ClientTag[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  // Preferences sync
  const prefs = useTablePreferences({ pageKey: "ws_tags", defaultPageSize: 10 })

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

  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false)
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = React.useState(false)
  const [isClientsSheetOpen, setIsClientsSheetOpen] = React.useState(false)
  const [selectedTag, setSelectedTag] = React.useState<ClientTag | null>(null)
  const [isSaving, setIsSaving] = React.useState(false)

  const [formData, setFormData] = React.useState({ name: "", description: "", color: "#6b7280" })
  const [customColor, setCustomColor] = React.useState("#6b7280")

  const colorOptions = [
    { value: "#10b981", label: "Green" },
    { value: "#f59e0b", label: "Amber" },
    { value: "#ef4444", label: "Red" },
    { value: "#6b7280", label: "Gray" },
    { value: "#dc2626", label: "Dark Red" },
    { value: "#8b5cf6", label: "Purple" },
    { value: "#0891b2", label: "Cyan" },
    { value: "#ec4899", label: "Pink" },
    { value: "custom", label: "Custom Color" },
  ]

  const fetchTags = React.useCallback(async () => {
    try {
      const response = await fetch("/api/client-tags?includeArchived=true")
      if (response.ok) {
        const data = await response.json()
        setTags(data.tags || [])
      }
    } catch (error) {
      console.error("Error fetching client tags:", error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchTags()
  }, [fetchTags])

  // Seed default client tags
  const seedClientTags = async () => {
    try {
      const response = await fetch("/api/client-tags/seed", { method: "POST" })
      if (response.ok) {
        await fetchTags()
        window.dispatchEvent(new CustomEvent("client-tags-changed"))
        toast.success("Default tags seeded")
      }
    } catch (error) {
      console.error("Error seeding client tags:", error)
    }
  }

  const openClientsSheet = (tag: ClientTag) => {
    setSelectedTag(tag)
    setIsClientsSheetOpen(true)
  }

  const columns = React.useMemo<ColumnDef<ClientTag>[]>(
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
        header: "Tag",
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <div className="flex size-8 items-center justify-center rounded-full bg-muted">
              <Tag className="size-4 text-muted-foreground" />
            </div>
            <div>
              <div className="font-medium text-foreground">{row.original.name}</div>
              {row.original.description && (
                <div className="text-xs text-muted-foreground">{row.original.description}</div>
              )}
            </div>
          </div>
        ),
        filterFn: multiColumnFilterFn,
        size: 260,
      },
      {
        accessorKey: "color",
        header: "Color",
        size: 80,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <div
              className="size-4 rounded-full"
              style={{ backgroundColor: row.original.color }}
            />
          </div>
        ),
      },
      {
        accessorKey: "clientCount",
        header: "Clients",
        size: 90,
        cell: ({ row }) => {
          const count = row.original.clientCount
          const tag = row.original

          if (count === 0) {
            return (
              <Badge variant="outline" className="font-mono">
                {count}
              </Badge>
            )
          }

          return (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge
                    variant="secondary"
                    className="font-mono cursor-pointer hover:bg-secondary/80"
                    onClick={() => openClientsSheet(tag)}
                  >
                    {count}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Click to view clients</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )
        },
      },
      {
        id: "status",
        accessorFn: (row) => (row.archived_at ? "archived" : "active"),
        header: "Status",
        filterFn: statusFilterFn,
        size: 100,
        cell: ({ row }) => (
          <StatusBadge status={row.original.archived_at ? "archived" : "active"} />
        ),
      },
      {
        id: "actions",
        enableHiding: false,
        size: 70,
        cell: ({ row }) => (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem
                onClick={() => {
                  setSelectedTag(row.original)
                  setFormData({
                    name: row.original.name,
                    description: row.original.description ?? "",
                    color: row.original.color || "#6b7280",
                  })
                  setIsEditDialogOpen(true)
                }}
              >
                <Pencil className="mr-2 size-4" />
                Edit tag
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setSelectedTag(row.original)
                  setIsArchiveDialogOpen(true)
                }}
              >
                {row.original.archived_at ? (
                  <ArchiveRestore className="mr-2 size-4" />
                ) : (
                  <Archive className="mr-2 size-4" />
                )}
                {row.original.archived_at ? "Restore" : "Archive"}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setSelectedTag(row.original)
                  setIsDeleteDialogOpen(true)
                }}
               variant="destructive"
              >
                <Trash2 className="mr-2 size-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [],
  )

  const table = useReactTable({
    data: tags,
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
  const selectedStatuses = ((table.getColumn("status")?.getFilterValue() as string[]) ?? [])
  const hasActiveFilters = columnFilters.length > 0

  const uniqueStatuses = ["active", "archived"]

  const handleStatusChange = (checked: boolean, status: string) => {
    const current = new Set(selectedStatuses)
    if (checked) {
      current.add(status)
    } else {
      current.delete(status)
    }
    table.getColumn("status")?.setFilterValue(Array.from(current))
  }

  const handleClearFilters = () => {
    setColumnFilters([])
    table.getColumn("name")?.setFilterValue("")
    table.getColumn("status")?.setFilterValue([])
    if (inputRef.current) {
      inputRef.current.value = ""
      inputRef.current.focus()
    }
  }

  const handleClearSelection = () => {
    table.resetRowSelection()
  }

  const handleCreate = async () => {
    setIsSaving(true)
    try {
      const finalColor = formData.color === "custom" ? customColor : formData.color
      const response = await fetch("/api/client-tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          description: formData.description,
          color: finalColor,
        }),
      })
      if (response.ok) {
        await fetchTags()
        window.dispatchEvent(new CustomEvent("client-tags-changed"))
        toast.success("Tag created", { description: `"${formData.name}" has been added.` })
        setFormData({ name: "", description: "", color: "#6b7280" })
        setCustomColor("#6b7280")
        setIsAddDialogOpen(false)
      } else {
        const error = await response.json()
        toast.error("Failed to create tag", { description: error.error })
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleUpdate = async () => {
    if (!selectedTag) return
    setIsSaving(true)
    try {
      const finalColor = formData.color === "custom" ? customColor : formData.color
      const response = await fetch(`/api/client-tags/${selectedTag.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name,
          description: formData.description,
          color: finalColor,
        }),
      })
      if (response.ok) {
        await fetchTags()
        window.dispatchEvent(new CustomEvent("client-tags-changed"))
        toast.success("Tag updated", { description: `"${formData.name}" has been updated.` })
        setIsEditDialogOpen(false)
        setSelectedTag(null)
      } else {
        const error = await response.json()
        toast.error("Failed to update tag", { description: error.error })
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleArchive = async () => {
    if (!selectedTag) return
    setIsSaving(true)
    try {
      const response = await fetch(`/api/client-tags/${selectedTag.id}`, {
        method: "DELETE",
      })
      const action = selectedTag.archived_at ? "restored" : "archived"
      if (response.ok) {
        await fetchTags()
        window.dispatchEvent(new CustomEvent("client-tags-changed"))
        toast.success(`Tag ${action}`, { description: `"${selectedTag.name}" has been ${action}.` })
        setIsArchiveDialogOpen(false)
        setSelectedTag(null)
      } else {
        const error = await response.json()
        toast.error(`Failed to ${selectedTag.archived_at ? "restore" : "archive"} tag`, { description: error.error })
      }
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedTag) return
    setIsSaving(true)
    try {
      const response = await fetch(`/api/client-tags/${selectedTag.id}?hard=true`, {
        method: "DELETE",
      })
      if (response.ok) {
        await fetchTags()
        window.dispatchEvent(new CustomEvent("client-tags-changed"))
        toast.success("Tag deleted", { description: `"${selectedTag.name}" has been permanently deleted.` })
        setIsDeleteDialogOpen(false)
        setSelectedTag(null)
      } else {
        const error = await response.json()
        toast.error("Failed to delete tag", { description: error.error })
      }
    } finally {
      setIsSaving(false)
    }
  }

  // Get selected rows for bulk actions
  const selectedRows = table.getSelectedRowModel().rows
  const activeSelectedRows = selectedRows.filter(row => !row.original.archived_at)
  const archivedSelectedRows = selectedRows.filter(row => row.original.archived_at)

  // Bulk activate handler
  const handleBulkActivate = async () => {
    if (archivedSelectedRows.length === 0) return
    setIsSaving(true)
    try {
      const promises = archivedSelectedRows.map((row) =>
        fetch(`/api/client-tags/${row.original.id}`, { method: "DELETE" })
      )
      await Promise.all(promises)
      await fetchTags()
      window.dispatchEvent(new CustomEvent("client-tags-changed"))
      table.resetRowSelection()
      toast.success(`${archivedSelectedRows.length} tag${archivedSelectedRows.length > 1 ? "s" : ""} restored`)
    } catch (error) {
      console.error("Error activating tags:", error)
      toast.error("Failed to restore tags")
    } finally {
      setIsSaving(false)
    }
  }

  // Bulk deactivate handler
  const handleBulkDeactivate = async () => {
    if (activeSelectedRows.length === 0) return
    setIsSaving(true)
    try {
      const promises = activeSelectedRows.map((row) =>
        fetch(`/api/client-tags/${row.original.id}`, { method: "DELETE" })
      )
      await Promise.all(promises)
      await fetchTags()
      window.dispatchEvent(new CustomEvent("client-tags-changed"))
      table.resetRowSelection()
      toast.success(`${activeSelectedRows.length} tag${activeSelectedRows.length > 1 ? "s" : ""} archived`)
    } catch (error) {
      console.error("Error deactivating tags:", error)
      toast.error("Failed to archive tags")
    } finally {
      setIsSaving(false)
    }
  }

  // Bulk delete handler
  const handleBulkDelete = async () => {
    if (selectedRows.length === 0) return
    setIsSaving(true)
    try {
      const promises = selectedRows.map((row) =>
        fetch(`/api/client-tags/${row.original.id}?hard=true`, { method: "DELETE" })
      )
      await Promise.all(promises)
      await fetchTags()
      window.dispatchEvent(new CustomEvent("client-tags-changed"))
      table.resetRowSelection()
      toast.success(`${selectedRows.length} tag${selectedRows.length > 1 ? "s" : ""} deleted`)
    } catch (error) {
      console.error("Error deleting tags:", error)
      toast.error("Failed to delete tags")
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "Client Management", href: "/clients-management/clients" },
            { label: "Client Tags" },
          ]}
        />
        <PageLoader message="Loading client tags..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Workspace" },
          { label: "Client Management", href: "/clients-management/clients" },
          { label: "Client Tags" },
        ]}
      />
      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Client Tags</h1>
            <p className="text-sm text-muted-foreground">
              Manage client tags for quick grouping and filtering.
            </p>
          </div>
          <Button onClick={() => setIsAddDialogOpen(true)}>
            <Plus className="mr-2 size-4" />
            Add Tag
          </Button>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Input
                  ref={inputRef}
                  value={searchValue}
                  onChange={(event) => table.getColumn("name")?.setFilterValue(event.target.value)}
                  placeholder="Filter by name or description..."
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

              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    <FilterIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                    Status
                    {selectedStatuses.length > 0 && (
                      <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                        {selectedStatuses.length}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto min-w-36 p-3">
                  <div className="space-y-3">
                    <div className="font-medium text-muted-foreground text-xs">Filters</div>
                    <div className="space-y-3">
                      {uniqueStatuses.map((value, i) => (
                        <div className="flex items-center gap-2" key={value}>
                          <Checkbox
                            checked={selectedStatuses.includes(value)}
                            id={`${id}-status-${i}`}
                            onCheckedChange={(checked: boolean) => handleStatusChange(checked, value)}
                          />
                          <Label className="flex grow justify-between gap-2 font-normal capitalize" htmlFor={`${id}-status-${i}`}>
                            {value}
                            <span className="ms-2 text-muted-foreground text-xs">
                              {tags.filter((item) => (item.archived_at ? "archived" : "active") === value).length}
                            </span>
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline">
                    <Columns3Icon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                    View
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                  {table
                    .getAllColumns()
                    .filter((column) => column.getCanHide())
                    .map((column) => (
                      <DropdownMenuCheckboxItem
                        checked={column.getIsVisible()}
                        className="capitalize"
                        key={column.id}
                        onCheckedChange={(value) => column.toggleVisibility(!!value)}
                        onSelect={(event) => event.preventDefault()}
                      >
                        {column.id}
                      </DropdownMenuCheckboxItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>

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
            </div>

            {selectedRows.length > 0 && (
              <div className="flex items-center gap-3">
                {/* Bulk Restore Button */}
                {archivedSelectedRows.length > 0 && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" disabled={isSaving}>
                        <ArchiveRestore aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                        Restore
                        <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                          {archivedSelectedRows.length}
                        </span>
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                        <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50">
                          <ArchiveRestore className="text-emerald-600 opacity-80" size={16} />
                        </div>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Restore client tags?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will restore {archivedSelectedRows.length} {archivedSelectedRows.length === 1 ? "client tag" : "client tags"}.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                      </div>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleBulkActivate} className="px-4 bg-emerald-600 hover:bg-emerald-700">Restore</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}

                {/* Bulk Archive Button */}
                {activeSelectedRows.length > 0 && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" disabled={isSaving}>
                        <Archive aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                        Archive
                        <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                          {activeSelectedRows.length}
                        </span>
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                        <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-amber-200 bg-amber-50">
                          <Archive className="text-amber-600 opacity-80" size={16} />
                        </div>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Archive client tags?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will archive {activeSelectedRows.length} {activeSelectedRows.length === 1 ? "client tag" : "client tags"}.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                      </div>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleBulkDeactivate} className="px-4 bg-amber-600 hover:bg-amber-700">Archive</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}

                {/* Bulk Delete Button */}
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" disabled={isSaving}>
                      <Trash2 aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                      Delete
                      <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                        {selectedRows.length}
                      </span>
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                      <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-red-200 bg-red-50">
                        <Trash2 className="text-red-600 opacity-80" size={16} />
                      </div>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete client tags?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently delete {selectedRows.length} {selectedRows.length === 1 ? "client tag" : "client tags"}. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                    </div>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleBulkDelete} className="px-4 bg-red-600 hover:bg-red-700">Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            )}
          </div>

          <div className="overflow-hidden rounded-md border bg-background">
            <Table className="table-fixed">
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow className="hover:bg-transparent" key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead
                        className="h-11"
                        key={header.id}
                        style={{ width: `${header.getSize()}px` }}
                      >
                        {header.isPlaceholder ? null : header.column.getCanSort() ? (
                          <div
                            className={cn(
                              header.column.getCanSort() &&
                                "flex h-full cursor-pointer select-none items-center justify-between gap-2 hover:bg-accent rounded-md transition-colors -m-1 p-1",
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
                            {flexRender(header.column.columnDef.header, header.getContext())}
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
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows?.length ? (
                  table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id} data-state={row.getIsSelected() && "selected"}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id} className="last:py-0">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="h-48 text-center">
                      <div className="flex flex-col items-center justify-center gap-4">
                        <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                          <Tag className="size-8 text-muted-foreground/50" />
                        </div>
                        <div className="space-y-2">
                          <h3 className="text-lg font-semibold text-foreground">No tags found</h3>
                          <p className="text-sm text-muted-foreground max-w-sm">
                            Create a client tag to organize your clients faster.
                          </p>
                        </div>
                        <div className="flex gap-2 mt-2">
                          <Button variant="outline" onClick={seedClientTags}>
                            <Sparkles className="mr-2 size-4" />
                            Seed Defaults
                          </Button>
                          <Button onClick={() => setIsAddDialogOpen(true)}>
                            <Plus className="mr-2 size-4" />
                            Add Tag
                          </Button>
                        </div>
                      </div>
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
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm">
                    {pagination.pageSize} rows
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-28 p-1">
                  {[5, 10, 25, 50].map((pageSize) => (
                    <Button
                      key={pageSize}
                      variant={pageSize === pagination.pageSize ? "default" : "ghost"}
                      className="w-full justify-start"
                      onClick={() => table.setPageSize(pageSize)}
                    >
                      {pageSize}
                    </Button>
                  ))}
                </PopoverContent>
              </Popover>
            </div>
            <div className="flex grow justify-end whitespace-nowrap text-muted-foreground text-sm">
              <p aria-live="polite" className="whitespace-nowrap text-muted-foreground text-sm">
                <span className="text-foreground">
                  {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}-
                  {Math.min(
                    Math.max(
                      table.getState().pagination.pageIndex * table.getState().pagination.pageSize +
                        table.getState().pagination.pageSize,
                      0,
                    ),
                    table.getRowCount(),
                  )}
                </span>{" "}
                of <span className="text-foreground">{table.getRowCount().toString()}</span>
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
        </div>
      </section>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add Client Tag</DialogTitle>
            <DialogDescription>Create a new tag for organizing clients.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="tagName">Tag name</Label>
              <Input
                id="tagName"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. VIP"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tagDesc">Description</Label>
              <Textarea
                id="tagDesc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Optional description"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="color">Color</Label>
              <Select
                value={formData.color}
                onValueChange={(value) => setFormData({ ...formData, color: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a color" />
                </SelectTrigger>
                <SelectContent>
                  {colorOptions.map((color) => (
                    <SelectItem key={color.value} value={color.value}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-4 h-4 rounded-full border"
                          style={{ backgroundColor: color.value === "custom" ? customColor : color.value }}
                        />
                        <span>{color.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {formData.color === "custom" && (
                <div className="flex items-center gap-2 mt-2">
                  <Label htmlFor="custom-color" className="text-sm">Custom Color:</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="custom-color"
                      type="color"
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      className="w-12 h-8 p-1 border rounded cursor-pointer"
                    />
                    <Input
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      placeholder="#000000"
                      className="w-24 h-8 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={isSaving || !formData.name.trim()}>
              {isSaving ? "Saving..." : "Create Tag"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Edit Client Tag</DialogTitle>
            <DialogDescription>Update tag details.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="editTagName">Tag name</Label>
              <Input
                id="editTagName"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editTagDesc">Description</Label>
              <Textarea
                id="editTagDesc"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-color">Color</Label>
              <Select
                value={formData.color}
                onValueChange={(value) => setFormData({ ...formData, color: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a color" />
                </SelectTrigger>
                <SelectContent>
                  {colorOptions.map((color) => (
                    <SelectItem key={color.value} value={color.value}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-4 h-4 rounded-full border"
                          style={{ backgroundColor: color.value === "custom" ? customColor : color.value }}
                        />
                        <span>{color.label}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {formData.color === "custom" && (
                <div className="flex items-center gap-2 mt-2">
                  <Label htmlFor="edit-custom-color" className="text-sm">Custom Color:</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="edit-custom-color"
                      type="color"
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      className="w-12 h-8 p-1 border rounded cursor-pointer"
                    />
                    <Input
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      placeholder="#000000"
                      className="w-24 h-8 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdate} disabled={isSaving || !formData.name.trim()}>
              {isSaving ? "Saving..." : "Update Tag"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isArchiveDialogOpen} onOpenChange={setIsArchiveDialogOpen}>
        <AlertDialogContent>
          <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
            <div
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-full border",
                selectedTag?.archived_at
                  ? "border-emerald-200 bg-emerald-50"
                  : "border-amber-200 bg-amber-50"
              )}
            >
              {selectedTag?.archived_at ? (
                <ArchiveRestore className="text-emerald-600 opacity-80" size={16} />
              ) : (
                <Archive className="text-amber-600 opacity-80" size={16} />
              )}
            </div>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {selectedTag?.archived_at ? "Restore tag?" : "Archive tag?"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {selectedTag?.archived_at
                  ? "This will restore the selected client tag."
                  : "This will archive the selected client tag."}
              </AlertDialogDescription>
            </AlertDialogHeader>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleArchive}
              className={cn(
                "px-4",
                selectedTag?.archived_at
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-amber-600 hover:bg-amber-700"
              )}
            >
              {selectedTag?.archived_at ? "Restore" : "Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10">
              <CircleAlertIcon className="text-destructive opacity-80" size={16} />
            </div>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete client tag?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete the tag.
              </AlertDialogDescription>
            </AlertDialogHeader>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="px-4 bg-destructive hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ClientsWithTagSheet
        open={isClientsSheetOpen}
        onOpenChange={setIsClientsSheetOpen}
        tagId={selectedTag?.id || null}
        tagName={selectedTag?.name || null}
        onClientTagChanged={fetchTags}
      />
    </div>
  )
}
