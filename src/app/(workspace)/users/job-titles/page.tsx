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
  Plus, 
  MoreHorizontal, 
  Pencil, 
  Trash2, 
  ChevronFirstIcon, 
  ChevronLastIcon, 
  ChevronLeftIcon, 
  ChevronRightIcon, 
  ChevronUpIcon,
  ChevronDownIcon,
  Briefcase, 
  Archive, 
  ArchiveRestore, 
  ListFilterIcon, 
  FileText,
  CircleXIcon,
  Columns3Icon,
  FilterIcon,
  Users,
  CircleAlertIcon,
  RotateCcwIcon,
  Sparkles,
} from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination"
import { Textarea } from "@/components/ui/textarea"
import { StatusBadge } from "@/components/ui/status-badge"
import { Badge } from "@/components/ui/badge"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { AssignedUsersSheet } from "@/components/users/assigned-users-sheet"
import { cn } from "@/lib/utils"
import { useTablePreferences } from "@/hooks/use-table-preferences"

// Helper component for input with icon
const InputWithIcon = ({ icon: Icon, ...props }: React.ComponentProps<typeof Input> & { icon: any }) => (
  <div className="relative">
    <Icon className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground" />
    <Input {...props} className="pl-10" />
  </div>
)

// Helper component for textarea with icon
const TextareaWithIcon = ({ icon: Icon, ...props }: React.ComponentProps<typeof Textarea> & { icon: any }) => (
  <div className="relative">
    <Icon className="absolute left-3 top-3 transform -translate-y-1/2 size-4 text-muted-foreground" />
    <Textarea {...props} className="pl-10" />
  </div>
)

interface JobTitle {
  id: string
  name: string
  description: string | null
  created_at: string
  archived_at: string | null
  userCount: number
}

// Filter function for multi-column search
const multiColumnFilterFn: FilterFn<JobTitle> = (row, _columnId, filterValue) => {
  const content = `${row.original.name} ${row.original.description ?? ""}`.toLowerCase()
  const query = (filterValue ?? "").toLowerCase().trim()
  return content.includes(query)
}

// Filter function for status
const statusFilterFn: FilterFn<JobTitle> = (row, columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true
  const status = row.original.archived_at ? "archived" : "active"
  return filterValue.includes(status)
}

export default function JobTitlesPage() {
  const id = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  
  const [jobTitles, setJobTitles] = React.useState<JobTitle[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  
  // Preferences sync
  const prefs = useTablePreferences({ pageKey: "ws_job_titles", defaultPageSize: 10 })

  // TanStack Table state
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
  
  // Dialog states
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false)
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = React.useState(false)
  const [isUsersSheetOpen, setIsUsersSheetOpen] = React.useState(false)
  const [selectedJobTitle, setSelectedJobTitle] = React.useState<JobTitle | null>(null)
  const [usersWithJobTitle, setUsersWithJobTitle] = React.useState<string[]>([])
  const [isSaving, setIsSaving] = React.useState(false)
  
  // Form state
  const [formData, setFormData] = React.useState({ name: "", description: "" })

  // Fetch job titles
  const fetchJobTitles = React.useCallback(async () => {
    try {
      const response = await fetch("/api/job-titles?includeArchived=true")
      if (response.ok) {
        const data = await response.json()
        setJobTitles(data)
      }
    } catch (error) {
      console.error("Error fetching professions:", error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchJobTitles()
  }, [fetchJobTitles])

  // Seed default job titles
  const seedJobTitles = async () => {
    try {
      const response = await fetch("/api/job-titles/seed", { method: "POST" })
      if (response.ok) {
        await fetchJobTitles()
        toast.success("Default professions seeded")
      }
    } catch (error) {
      console.error("Error seeding job titles:", error)
    }
  }

  // Open users sheet
  const openUsersSheet = (jobTitle: JobTitle) => {
    setSelectedJobTitle(jobTitle)
    setIsUsersSheetOpen(true)
  }

  // TanStack Table columns definition
  const columns = React.useMemo<ColumnDef<JobTitle>[]>(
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
              (table.getIsSomePageRowsSelected() && "indeterminate")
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
        filterFn: multiColumnFilterFn,
        enableHiding: false,
        size: 200,
        cell: ({ row }) => (
          <span className="font-medium text-foreground">{row.getValue("name")}</span>
        ),
      },
      {
        accessorKey: "userCount",
        header: "Assigned To",
        size: 120,
        cell: ({ row }) => {
          const count = row.getValue("userCount") as number
          const jobTitle = row.original
          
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
                    onClick={() => openUsersSheet(jobTitle)}
                  >
                    {count}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Click to view users</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )
        },
      },
      {
        accessorKey: "description",
        header: "Description",
        size: 300,
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.getValue("description") || "—"}</span>
        ),
      },
      {
        id: "status",
        accessorFn: (row) => row.archived_at ? "archived" : "active",
        header: "Status",
        filterFn: statusFilterFn,
        size: 120,
        cell: ({ row }) => (
          <StatusBadge status={row.original.archived_at ? "archived" : "active"} />
        ),
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        size: 60,
        cell: ({ row }) => {
          const jobTitle = row.original
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8">
                  <MoreHorizontal className="size-4" />
                  <span className="sr-only">Actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => openUsersSheet(jobTitle)}>
                  <Users className="mr-2 size-4" />
                  Assigned Users
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openEditDialog(jobTitle)}>
                  <Pencil className="mr-2 size-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openArchiveDialog(jobTitle)}>
                  {jobTitle.archived_at ? (
                    <>
                      <ArchiveRestore className="mr-2 size-4" />
                      Restore
                    </>
                  ) : (
                    <>
                      <Archive className="mr-2 size-4" />
                      Archive
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => openDeleteDialog(jobTitle)}
                  variant="destructive"
                >
                  <Trash2 className="mr-2 size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
      },
    ],
    []
  )

  // TanStack Table instance
  const table = useReactTable({
    data: jobTitles,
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
  const selectedStatuses = (table.getColumn("status")?.getFilterValue() as string[]) ?? []
  const uniqueStatuses = React.useMemo(() => ["active", "archived"], [])
  const hasActiveFilters = columnFilters.length > 0

  const handleStatusChange = (checked: boolean, value: string) => {
    const current = (table.getColumn("status")?.getFilterValue() as string[]) ?? []
    const next = checked ? [...current, value] : current.filter((item) => item !== value)
    table.getColumn("status")?.setFilterValue(next.length ? next : undefined)
  }

  const handleClearFilters = () => {
    setColumnFilters([])
    table.getColumn("name")?.setFilterValue("")
    table.getColumn("status")?.setFilterValue(undefined)
    if (inputRef.current) {
      inputRef.current.value = ""
      inputRef.current.focus()
    }
  }

  const handleClearSelection = () => {
    table.resetRowSelection()
  }

  // Get selected rows for bulk actions
  const selectedRows = table.getSelectedRowModel().rows
  const activeSelectedRows = selectedRows.filter(row => !row.original.archived_at)
  const archivedSelectedRows = selectedRows.filter(row => row.original.archived_at)

  // Bulk archive handler
  const handleBulkArchive = async () => {
    if (activeSelectedRows.length === 0) return
    setIsSaving(true)
    try {
      for (const row of activeSelectedRows) {
        await fetch(`/api/job-titles/${row.original.id}`, { method: "DELETE" })
      }
      await fetchJobTitles()
      table.resetRowSelection()
      toast.success(`${activeSelectedRows.length} profession${activeSelectedRows.length > 1 ? "s" : ""} archived`)
    } catch (error) {
      console.error("Error archiving professions:", error)
      toast.error("Failed to archive professions")
    } finally {
      setIsSaving(false)
    }
  }

  // Bulk restore handler
  const handleBulkRestore = async () => {
    if (archivedSelectedRows.length === 0) return
    setIsSaving(true)
    try {
      for (const row of archivedSelectedRows) {
        await fetch(`/api/job-titles/${row.original.id}`, { method: "DELETE" })
      }
      await fetchJobTitles()
      table.resetRowSelection()
      toast.success(`${archivedSelectedRows.length} profession${archivedSelectedRows.length > 1 ? "s" : ""} restored`)
    } catch (error) {
      console.error("Error restoring professions:", error)
      toast.error("Failed to restore professions")
    } finally {
      setIsSaving(false)
    }
  }

  // Bulk delete handler
  const handleBulkDelete = async () => {
    if (selectedRows.length === 0) return
    setIsSaving(true)
    try {
      for (const row of selectedRows) {
        await fetch(`/api/job-titles/${row.original.id}?hard=true`, { method: "DELETE" })
      }
      await fetchJobTitles()
      table.resetRowSelection()
      toast.success(`${selectedRows.length} profession${selectedRows.length > 1 ? "s" : ""} deleted`)
    } catch (error) {
      console.error("Error deleting professions:", error)
      toast.error("Failed to delete professions")
    } finally {
      setIsSaving(false)
    }
  }

  const handleAdd = async () => {
    setIsSaving(true)
    try {
      const response = await fetch("/api/job-titles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: formData.name, description: formData.description }),
      })
      
      if (response.ok) {
        await fetchJobTitles()
        setFormData({ name: "", description: "" })
        setIsAddDialogOpen(false)
        toast.success("Profession created", { description: `"${formData.name}" has been added.` })
      } else {
        const error = await response.json()
        toast.error("Failed to create profession", { description: error.error })
      }
    } catch (error) {
      console.error("Error creating profession:", error)
      toast.error("Failed to create profession")
    } finally {
      setIsSaving(false)
    }
  }

  const handleEdit = async () => {
    if (!selectedJobTitle) return
    setIsSaving(true)
    try {
      const response = await fetch(`/api/job-titles/${selectedJobTitle.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: formData.name, description: formData.description }),
      })
      
      if (response.ok) {
        await fetchJobTitles()
        setFormData({ name: "", description: "" })
        setSelectedJobTitle(null)
        setIsEditDialogOpen(false)
        toast.success("Profession updated", { description: `"${formData.name}" has been updated.` })
      } else {
        const error = await response.json()
        toast.error("Failed to update profession", { description: error.error })
      }
    } catch (error) {
      console.error("Error updating profession:", error)
      toast.error("Failed to update profession")
    } finally {
      setIsSaving(false)
    }
  }

  const handleArchive = async () => {
    if (!selectedJobTitle) return
    setIsSaving(true)
    try {
      const response = await fetch(`/api/job-titles/${selectedJobTitle.id}`, {
        method: "DELETE",
      })
      
      const action = selectedJobTitle.archived_at ? "restored" : "archived"
      if (response.ok) {
        await fetchJobTitles()
        setIsArchiveDialogOpen(false)
        toast.success(`Profession ${action}`, { description: `"${selectedJobTitle.name}" has been ${action}.` })
        setSelectedJobTitle(null)
        setUsersWithJobTitle([])
      } else {
        const error = await response.json()
        toast.error(`Failed to ${selectedJobTitle.archived_at ? "restore" : "archive"} profession`, { description: error.error })
      }
    } catch (error) {
      console.error(`Error ${selectedJobTitle.archived_at ? "restoring" : "archiving"} profession:`, error)
      toast.error(`Failed to ${selectedJobTitle.archived_at ? "restore" : "archive"} profession`)
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedJobTitle) return
    setIsSaving(true)
    try {
      const response = await fetch(`/api/job-titles/${selectedJobTitle.id}?hard=true`, {
        method: "DELETE",
      })
      
      if (response.ok) {
        await fetchJobTitles()
        toast.success("Profession deleted", { description: `"${selectedJobTitle.name}" has been permanently deleted.` })
        setSelectedJobTitle(null)
        setIsDeleteDialogOpen(false)
      } else {
        const error = await response.json()
        toast.error("Failed to delete profession", { description: error.error })
      }
    } catch (error) {
      console.error("Error deleting profession:", error)
      toast.error("Failed to delete profession")
    } finally {
      setIsSaving(false)
    }
  }

  const openEditDialog = (jobTitle: JobTitle) => {
    setSelectedJobTitle(jobTitle)
    setFormData({ name: jobTitle.name, description: jobTitle.description || "" })
    setIsEditDialogOpen(true)
  }

  const openDeleteDialog = (jobTitle: JobTitle) => {
    setSelectedJobTitle(jobTitle)
    setIsDeleteDialogOpen(true)
  }

  const openArchiveDialog = async (jobTitle: JobTitle) => {
    setSelectedJobTitle(jobTitle)
    // Check if users are using this job title
    try {
      const response = await fetch(`/api/job-titles/${jobTitle.id}/users`)
      if (response.ok) {
        const data = await response.json()
        setUsersWithJobTitle(data.users || [])
      }
    } catch (error) {
      console.error("Error checking users for job title:", error)
    }
    setIsArchiveDialogOpen(true)
  }

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "User Management", href: "/users" },
            { label: "Professions" },
          ]}
        />
        <PageLoader message="Loading professions..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Workspace" },
          { label: "User Management", href: "/users" },
          { label: "Professions" },
        ]}
      />
      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Professions</h1>
            <p className="text-sm text-muted-foreground">
              Manage professions that can be assigned to users in your workspace.
            </p>
          </div>
          <Button onClick={() => setIsAddDialogOpen(true)}>
            <Plus className="mr-2 size-4" />
            Add Profession
          </Button>
        </div>

        <div className="space-y-4">
          {/* Filters and View Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* Search Input */}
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

              {/* Status Filter */}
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
                          <Label
                            className="flex grow justify-between gap-2 font-normal capitalize"
                            htmlFor={`${id}-status-${i}`}
                          >
                            {value}
                            <span className="ms-2 text-muted-foreground text-xs">
                              {jobTitles.filter((item) => (item.archived_at ? "archived" : "active") === value).length}
                            </span>
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              {/* Column Visibility */}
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

            {/* Bulk Actions */}
            <div className="flex items-center gap-3">
              {selectedRows.length > 0 && (
                <>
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
                            <AlertDialogTitle>Restore professions?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will restore {archivedSelectedRows.length} archived {archivedSelectedRows.length === 1 ? "profession" : "professions"}.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                        </div>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={handleBulkRestore} className="px-4 bg-emerald-600 hover:bg-emerald-700">
                            Restore
                          </AlertDialogAction>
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
                            <AlertDialogTitle>Archive professions?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will archive {activeSelectedRows.length} {activeSelectedRows.length === 1 ? "profession" : "professions"}. They can be restored later.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                        </div>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={handleBulkArchive} className="px-4 bg-amber-600 hover:bg-amber-700">
                            Archive
                          </AlertDialogAction>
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
                        <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10">
                          <CircleAlertIcon className="text-destructive opacity-80" size={16} />
                        </div>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete {selectedRows.length} {selectedRows.length === 1 ? "profession" : "professions"}.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                      </div>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleBulkDelete} className="px-4 bg-destructive hover:bg-destructive/90">
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </>
              )}
            </div>
          </div>

          {/* Table */}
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
                              if (header.column.getCanSort() && (e.key === "Enter" || e.key === " ")) {
                                e.preventDefault()
                                header.column.getToggleSortingHandler()?.(e)
                              }
                            }}
                            tabIndex={header.column.getCanSort() ? 0 : undefined}
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {{
                              asc: <ChevronUpIcon aria-hidden="true" className="shrink-0 opacity-60" size={16} />,
                              desc: <ChevronDownIcon aria-hidden="true" className="shrink-0 opacity-60" size={16} />,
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
                    <TableRow data-state={row.getIsSelected() && "selected"} key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell className="last:py-0" key={cell.id}>
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell className="h-48 text-center" colSpan={columns.length}>
                      {searchValue ? (
                        <div className="flex flex-col items-center justify-center gap-4">
                          <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                            <Briefcase className="size-8 text-muted-foreground/50" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-medium text-foreground">No professions match your search</p>
                            <p className="text-sm text-muted-foreground">Try adjusting your search terms.</p>
                          </div>
                          <Button variant="outline" onClick={() => {
                            table.getColumn("name")?.setFilterValue("")
                            inputRef.current?.focus()
                          }}>
                            Clear Search
                          </Button>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-4">
                          <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                            <Briefcase className="size-8 text-muted-foreground/50" />
                          </div>
                          <div className="space-y-1">
                            <p className="font-medium text-foreground">No professions found</p>
                            <p className="text-sm text-muted-foreground">Add your first profession to get started.</p>
                          </div>
                          <div className="flex gap-2">
                            <Button variant="outline" onClick={seedJobTitles}>
                              <Sparkles className="mr-2 size-4" />
                              Seed Defaults
                            </Button>
                            <Button onClick={() => setIsAddDialogOpen(true)}>
                              <Plus className="mr-2 size-4" />
                              Add Profession
                            </Button>
                          </div>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between gap-8">
            <div className="flex items-center gap-3">
              <Label className="max-sm:sr-only" htmlFor={id}>
                Rows per page
              </Label>
              <Select
                onValueChange={(value) => table.setPageSize(Number(value))}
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

      {/* Add Profession Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Profession</DialogTitle>
            <DialogDescription>
              Create a new profession that can be assigned to users.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name">Name *</Label>
              <InputWithIcon
                icon={Briefcase}
                id="name"
                placeholder="Enter profession name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description">Description (optional)</Label>
              <TextareaWithIcon
                icon={FileText}
                id="description"
                placeholder="Enter a brief description of this profession..."
                value={formData.description}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAdd} disabled={!formData.name.trim() || isSaving}>
              {isSaving ? "Adding..." : "Add Profession"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Profession Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Profession</DialogTitle>
            <DialogDescription>
              Update the profession details.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-name">Name *</Label>
              <InputWithIcon
                icon={Briefcase}
                id="edit-name"
                placeholder="Enter profession name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-description">Description (optional)</Label>
              <TextareaWithIcon
                icon={FileText}
                id="edit-description"
                placeholder="Enter a brief description of this profession..."
                value={formData.description}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleEdit} disabled={!formData.name.trim() || isSaving}>
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Archive/Restore Confirmation Dialog */}
      <AlertDialog open={isArchiveDialogOpen} onOpenChange={setIsArchiveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selectedJobTitle?.archived_at ? "Restore Profession" : "Archive Profession"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {selectedJobTitle?.archived_at ? (
                <>
                  Are you sure you want to restore "{selectedJobTitle?.name}"? 
                  This will make the profession available for assignment to users again.
                </>
              ) : (
                <>
                  Are you sure you want to archive "{selectedJobTitle?.name}"?
                  {usersWithJobTitle.length > 0 && (
                    <>
                      {" "}The following users currently have this profession:
                    </>
                  )}
                </>
              )}
            </AlertDialogDescription>
            {selectedJobTitle?.archived_at ? null : (
              usersWithJobTitle.length > 0 && (
                <div className="mt-2">
                  <ul className="list-disc list-inside text-sm">
                    {usersWithJobTitle.map((userName, index) => (
                      <li key={index}>{userName}</li>
                    ))}
                  </ul>
                  <p className="text-sm text-muted-foreground mt-2">
                    Archiving this profession will clear it from these users.
                  </p>
                </div>
              )
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleArchive}
              className={selectedJobTitle?.archived_at ? "w-auto px-4 bg-green-600 hover:bg-green-700" : "w-auto px-4 bg-orange-600 hover:bg-orange-700"}
              disabled={isSaving}
            >
              {isSaving 
                ? (selectedJobTitle?.archived_at ? "Restoring..." : "Archiving...")
                : (selectedJobTitle?.archived_at ? "Restore" : "Archive")
              }
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Profession</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{selectedJobTitle?.name}"? 
              Users with this profession will have their profession cleared.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDelete} 
              className="w-auto px-4 bg-destructive hover:bg-destructive/90"
              disabled={isSaving}
            >
              {isSaving ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Assigned Users Sheet */}
      <AssignedUsersSheet
        open={isUsersSheetOpen}
        onOpenChange={setIsUsersSheetOpen}
        jobTitleId={selectedJobTitle?.id || null}
        jobTitleName={selectedJobTitle?.name || null}
        onUserProfessionChanged={fetchJobTitles}
      />
    </div>
  )
}
