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
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { StatusBadge } from "@/components/ui/status-badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import { cn } from "@/lib/utils"
import { useTablePreferences } from "@/hooks/use-table-preferences"
import { 
  MoreHorizontal, 
  Pencil, 
  Trash2, 
  ChevronFirstIcon, 
  ChevronLastIcon, 
  ChevronLeftIcon, 
  ChevronRightIcon, 
  ChevronUpIcon, 
  ChevronDownIcon, 
  ListFilterIcon, 
  FolderTree, 
  CircleXIcon, 
  Columns3Icon, 
  FilterIcon, 
  ToggleLeft, 
  ToggleRight, 
  RotateCcwIcon,
  PlusIcon,
  Sparkles,
  ArrowUpDown,
  CircleAlertIcon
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

interface Category {
  id: string
  name: string
  description: string | null
  parent_id: string | null
  sort_order: number
  is_active: number
  created_at: string
}

// Filter functions
const multiColumnFilterFn: FilterFn<Category> = (row, _columnId, filterValue) => {
  const content = `${row.original.name} ${row.original.description || ""}`.toLowerCase()
  return content.includes((filterValue ?? "").toLowerCase().trim())
}

const statusFilterFn: FilterFn<Category> = (row, columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true
  const status = row.original.is_active ? "active" : "inactive"
  return filterValue.includes(status)
}

interface CategoriesTableProps {
  categories: Category[]
  userRole: string
  onAddCategory?: () => void
  onEditCategory?: (category: Category) => void
  onDeleteCategory?: (category: Category) => void
  onToggleCategory?: (category: Category) => void
  onChangeSortOrder?: (category: Category) => void
  onBulkToggle?: (categories: Category[]) => void
  onBulkDelete?: (categories: Category[]) => void
  onSeedCategories?: () => void
}

export function CategoriesTable({ 
  categories, 
  userRole, 
  onAddCategory, 
  onEditCategory, 
  onDeleteCategory, 
  onToggleCategory,
  onChangeSortOrder,
  onBulkToggle,
  onBulkDelete,
  onSeedCategories 
}: CategoriesTableProps) {
  const id = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  
  // Preferences sync
  const prefs = useTablePreferences({ pageKey: "ws_categories", defaultPageSize: 10 })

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

  const canManage = userRole === "owner" || userRole === "admin"

  // Get parent name helper
  const getParentName = (parentId: string | null) => {
    if (!parentId) return null
    const parent = categories.find(c => c.id === parentId)
    return parent?.name || null
  }

  const columns = React.useMemo<ColumnDef<Category>[]>(() => [
    {
      id: "select",
      enableHiding: false,
      enableSorting: false,
      size: 38,
      header: ({ table }) => (
        <Checkbox 
          aria-label="Select all" 
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")} 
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
      size: 180,
      cell: ({ row }) => <span className="font-medium text-foreground">{row.getValue("name")}</span>,
    },
    {
      accessorKey: "description",
      header: "Description",
      size: 250,
      cell: ({ row }) => {
        const desc = row.getValue("description") as string | null
        return desc ? (
          <span className="text-muted-foreground truncate max-w-[200px] block">{desc}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )
      },
    },
    {
      id: "parent",
      header: "Parent",
      size: 150,
      cell: ({ row }) => {
        const parentName = getParentName(row.original.parent_id)
        return parentName ? (
          <span className="text-foreground">{parentName}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )
      },
    },
    {
      accessorKey: "sort_order",
      header: "Order",
      size: 80,
      cell: ({ row }) => <span className="text-muted-foreground">{row.getValue("sort_order")}</span>,
    },
    {
      id: "status",
      accessorFn: (row) => row.is_active ? "active" : "inactive",
      header: "Status",
      filterFn: statusFilterFn,
      size: 120,
      cell: ({ row }) => <StatusBadge status={row.original.is_active ? "active" : "inactive"} />,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      size: 60,
      cell: ({ row }) => {
        const category = row.original
        return canManage ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8">
                <MoreHorizontal className="size-4" />
                <span className="sr-only">Actions</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEditCategory?.(category)}>
                <Pencil className="mr-2 size-4" />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onChangeSortOrder?.(category)}>
                <ArrowUpDown className="mr-2 size-4" />
                Change Order
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onToggleCategory?.(category)}>
                {category.is_active ? (
                  <><ToggleLeft className="mr-2 size-4" />Deactivate</>
                ) : (
                  <><ToggleRight className="mr-2 size-4" />Activate</>
                )}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onDeleteCategory?.(category)} variant="destructive">
                <Trash2 className="mr-2 size-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null
      },
    },
  ], [canManage, categories, onEditCategory, onDeleteCategory, onToggleCategory, onChangeSortOrder])

  const table = useReactTable({
    data: categories,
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
  const uniqueStatuses = React.useMemo(() => ["active", "inactive"], [])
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

  return (
    <div className="space-y-4">
      {/* Filters and View Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Input 
              ref={inputRef} 
              value={searchValue} 
              onChange={(event) => table.getColumn("name")?.setFilterValue(event.target.value)} 
              placeholder="Filter by name..." 
              className={cn("peer min-w-60 ps-9", Boolean(table.getColumn("name")?.getFilterValue()) && "pe-9")} 
            />
            <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50">
              <ListFilterIcon aria-hidden="true" size={16} />
            </div>
            {Boolean(table.getColumn("name")?.getFilterValue()) && (
              <button 
                aria-label="Clear filter" 
                className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" 
                onClick={() => { table.getColumn("name")?.setFilterValue(""); inputRef.current?.focus() }} 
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
                          {categories.filter((item) => (item.is_active ? "active" : "inactive") === value).length}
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
              {table.getAllColumns().filter((column) => column.getCanHide()).map((column) => (
                <DropdownMenuCheckboxItem 
                  checked={column.getIsVisible()} 
                  className="capitalize" 
                  key={column.id} 
                  onCheckedChange={(value) => column.toggleVisibility(!!value)} 
                  onSelect={(event) => event.preventDefault()}
                >
                  {column.id === "sort_order" ? "Order" : column.id}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="outline" onClick={handleClearFilters} disabled={!hasActiveFilters}>
            <RotateCcwIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
            Clear Filters
          </Button>

          <Button variant="outline" onClick={handleClearSelection} disabled={table.getSelectedRowModel().rows.length === 0}>
            <CircleXIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
            Clear Selection
          </Button>
        </div>

        {/* Bulk Actions */}
        {table.getSelectedRowModel().rows.length > 0 && canManage && (
          <div className="flex items-center gap-3">
            {/* Show Activate if all selected are inactive, otherwise show Deactivate */}
            {table.getSelectedRowModel().rows.every(r => !r.original.is_active) ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline">
                    <ToggleRight aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                    Activate
                    <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                      {table.getSelectedRowModel().rows.length}
                    </span>
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-emerald-500/10">
                      <ToggleRight className="text-emerald-600 opacity-80" size={16} />
                    </div>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Activate categories?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will activate {table.getSelectedRowModel().rows.length} selected category(ies). Activated categories will be available for product selections.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                  </div>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction className="px-4 bg-emerald-600 hover:bg-emerald-700" onClick={() => onBulkToggle?.(table.getSelectedRowModel().rows.map(r => r.original))}>
                      Activate
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline">
                    <ToggleLeft aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                    Deactivate
                    <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                      {table.getSelectedRowModel().rows.filter(r => r.original.is_active).length}
                    </span>
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-amber-500/10">
                      <ToggleLeft className="text-amber-600 opacity-80" size={16} />
                    </div>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Deactivate categories?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will deactivate {table.getSelectedRowModel().rows.filter(r => r.original.is_active).length} selected category(ies). Deactivated categories won't appear in product selections.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                  </div>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction className="px-4 bg-amber-600 hover:bg-amber-700" onClick={() => onBulkToggle?.(table.getSelectedRowModel().rows.filter(r => r.original.is_active).map(r => r.original))}>
                      Deactivate
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline">
                  <Trash2 aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                  Delete
                  <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                    {table.getSelectedRowModel().rows.length}
                  </span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                  <div aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10">
                    <CircleAlertIcon className="text-destructive opacity-80" size={16} />
                  </div>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete categories?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This action cannot be undone. This will permanently delete {table.getSelectedRowModel().rows.length} selected category(ies).
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                </div>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction className="px-4 bg-destructive hover:bg-destructive/90" onClick={() => onBulkDelete?.(table.getSelectedRowModel().rows.map(r => r.original))}>
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-md border bg-background">
        <Table className="table-fixed">
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow className="hover:bg-transparent" key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead className="h-11" key={header.id} style={{ width: `${header.getSize()}px` }}>
                    {header.isPlaceholder ? null : header.column.getCanSort() ? (
                      <div 
                        className={cn(header.column.getCanSort() && "flex h-full cursor-pointer select-none items-center justify-between gap-2")} 
                        onClick={header.column.getToggleSortingHandler()} 
                        onKeyDown={(e) => { if (header.column.getCanSort() && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); header.column.getToggleSortingHandler()?.(e) } }} 
                        tabIndex={header.column.getCanSort() ? 0 : undefined}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {{ 
                          asc: <ChevronUpIcon aria-hidden="true" className="shrink-0 opacity-60" size={16} />, 
                          desc: <ChevronDownIcon aria-hidden="true" className="shrink-0 opacity-60" size={16} /> 
                        }[header.column.getIsSorted() as string] ?? null}
                      </div>
                    ) : flexRender(header.column.columnDef.header, header.getContext())}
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
                <TableCell colSpan={columns.length} className="h-32 text-center">
                  {searchValue ? (
                    <div className="flex flex-col items-center justify-center gap-4">
                      <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                        <FolderTree className="size-8 text-muted-foreground/50" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">No categories match your search</p>
                        <p className="text-sm text-muted-foreground">Try adjusting your search terms.</p>
                      </div>
                      <Button variant="outline" onClick={() => table.getColumn("name")?.setFilterValue("")}>
                        Clear Search
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-4">
                      <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                        <FolderTree className="size-8 text-muted-foreground/50" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">No categories found</p>
                        <p className="text-sm text-muted-foreground">Add your first category to get started.</p>
                      </div>
                      <div className="flex gap-2">
                        {onSeedCategories && canManage && (
                          <Button variant="outline" onClick={onSeedCategories}>
                            <Sparkles className="mr-2 size-4" />
                            Seed Defaults
                          </Button>
                        )}
                        {onAddCategory && canManage && (
                          <Button onClick={onAddCategory}>
                            <PlusIcon className="mr-2 size-4" />
                            Add Category
                          </Button>
                        )}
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
          <Label className="max-sm:sr-only" htmlFor={id}>Rows per page</Label>
          <Select onValueChange={(value) => { table.setPageSize(Number(value)) }} value={table.getState().pagination.pageSize.toString()}>
            <SelectTrigger className="w-fit whitespace-nowrap" id={id}>
              <SelectValue placeholder="Select number of results" />
            </SelectTrigger>
            <SelectContent className="[&_*[role=option]>span]:start-auto [&_*[role=option]>span]:end-2 [&_*[role=option]]:ps-2 [&_*[role=option]]:pe-8">
              {[5, 10, 25, 50].map((pageSize) => (
                <SelectItem key={pageSize} value={pageSize.toString()}>{pageSize}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex grow justify-end whitespace-nowrap text-muted-foreground text-sm">
          <p aria-live="polite" className="whitespace-nowrap text-muted-foreground text-sm">
            <span className="text-foreground">
              {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}-
              {Math.min(Math.max(table.getState().pagination.pageIndex * table.getState().pagination.pageSize + table.getState().pagination.pageSize, 0), table.getRowCount())}
            </span>{" "}
            of <span className="text-foreground">{table.getRowCount().toString()}</span>
          </p>
        </div>
        <div>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <Button aria-label="Go to first page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanPreviousPage()} onClick={() => table.firstPage()} size="icon" variant="outline">
                  <ChevronFirstIcon aria-hidden="true" size={16} />
                </Button>
              </PaginationItem>
              <PaginationItem>
                <Button aria-label="Go to previous page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()} size="icon" variant="outline">
                  <ChevronLeftIcon aria-hidden="true" size={16} />
                </Button>
              </PaginationItem>
              <PaginationItem>
                <Button aria-label="Go to next page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()} size="icon" variant="outline">
                  <ChevronRightIcon aria-hidden="true" size={16} />
                </Button>
              </PaginationItem>
              <PaginationItem>
                <Button aria-label="Go to last page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanNextPage()} onClick={() => table.lastPage()} size="icon" variant="outline">
                  <ChevronLastIcon aria-hidden="true" size={16} />
                </Button>
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </div>
    </div>
  )
}
