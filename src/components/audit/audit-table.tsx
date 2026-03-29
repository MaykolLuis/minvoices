"use client"

import { useId, useMemo, useRef, useState } from "react"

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
  type SortingState,
  useReactTable,
  type VisibilityState,
} from "@tanstack/react-table"
import {
  ChevronDownIcon,
  ChevronFirstIcon,
  ChevronLastIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CalendarIcon,
  CircleXIcon,
  Columns3Icon,
  EyeIcon,
  ListFilterIcon,
  TrashIcon,
  RotateCcwIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { RoleBadge } from "@/components/ui/role-badge"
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { format } from "date-fns"
import { ActionSelect } from "./action-select"
import { AuditLogDeleteDialog } from "./audit-log-delete-dialog"
import { ViewLogDialog } from "./view-log-dialog"

type AuditEntry = {
  id: string
  user_name: string
  user_email: string
  user_role: string
  action: string
  details?: string | null
  created_at: string
  ip_address?: string | null
  user_agent?: string | null
  user_profile_image?: string | null
  user_thumbnail?: string | null
}

type ActionOption = {
  value: string
  label: string
}

type AuditTableProps = {
  entries: AuditEntry[]
  actionOptions: ActionOption[]
  canDelete: boolean
  onDeleteLog?: (logId: string) => void
}

const multiColumnFilterFn: FilterFn<AuditEntry> = (row, _columnId, filterValue) => {
  const normalizedAction = row.original.action.replace(/_/g, " ")
  const content = `${row.original.user_name} ${row.original.user_email} ${row.original.user_role} ${row.original.action} ${normalizedAction} ${row.original.details ?? ""}`.toLowerCase()
  const query = (filterValue ?? "").toLowerCase().trim()
  return content.includes(query)
}

const ROLE_OPTIONS = [
  { value: "all", label: "All roles" },
  { value: "owner", label: "Owner" },
  { value: "admin", label: "Admin" },
  { value: "employee", label: "Employee" },
]

export function AuditTable({ entries, actionOptions, canDelete, onDeleteLog }: AuditTableProps) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  const [sorting, setSorting] = useState<SortingState>([{ id: "created_at", desc: true }])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 })
  const [actionFilter, setActionFilter] = useState<string>("all")
  const [roleFilter, setRoleFilter] = useState<string>("all")
  const [filterDateFrom, setFilterDateFrom] = useState<Date | undefined>(undefined)
  const [filterDateTo, setFilterDateTo] = useState<Date | undefined>(undefined)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [logToDelete, setLogToDelete] = useState<string | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [viewDialogOpen, setViewDialogOpen] = useState(false)
  const [logToView, setLogToView] = useState<AuditEntry | null>(null)

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  const handleDeleteClick = (logId: string) => {
    setLogToDelete(logId)
    setDeleteDialogOpen(true)
  }

  const handleViewClick = (log: AuditEntry) => {
    setLogToView(log)
    setViewDialogOpen(true)
  }

  const handleDeleteConfirm = async () => {
    if (!logToDelete) return
    setDeleteLoading(true)
    try {
      await onDeleteLog?.(logToDelete)
      setDeleteDialogOpen(false)
      setLogToDelete(null)
    } finally {
      setDeleteLoading(false)
    }
  }

  // Filter entries based on action and role filters
  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      const matchesAction = actionFilter === "all" || entry.action === actionFilter
      const matchesRole = roleFilter === "all" || entry.user_role === roleFilter
      const createdAt = new Date(entry.created_at)

      const matchesFrom = !filterDateFrom || createdAt >= new Date(
        filterDateFrom.getFullYear(),
        filterDateFrom.getMonth(),
        filterDateFrom.getDate(),
        0,
        0,
        0,
        0,
      )

      const matchesTo = !filterDateTo || createdAt <= new Date(
        filterDateTo.getFullYear(),
        filterDateTo.getMonth(),
        filterDateTo.getDate(),
        23,
        59,
        59,
        999,
      )

      return matchesAction && matchesRole && matchesFrom && matchesTo
    })
  }, [entries, actionFilter, roleFilter, filterDateFrom, filterDateTo])

  const actionLabels = useMemo(() => {
    return actionOptions.reduce((acc, action) => {
      acc[action.value] = action.label
      return acc
    }, {} as Record<string, string>)
  }, [actionOptions])

  const formatDate = (value: string) =>
    new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value))

  const actionLabelOverrides: Record<string, string> = {
    client_blocked: "Client blocked",
    client_inactivated: "Client inactivated",
    client_activated: "Client activated",
    client_status_changed: "Client status changed",
    client_tier_changed: "Client tier changed",
    client_favorited: "Client marked as favorite",
    client_unfavorited: "Client removed from favorites",
    client_invited_to_business: "Client invited to business",
    "client.copied_to_business": "Client invited to business",
  }

  const formatAction = (action: string) => {
    return (
      actionLabels[action] ??
      actionLabelOverrides[action] ??
      action.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())
    )
  }

  const formatDetails = (details: string | null | undefined, action: string): string => {
    if (!details) return "—"
    // If it doesn't look like JSON, return as-is
    if (!details.startsWith("{") && !details.startsWith("[")) return details
    try {
      const obj = JSON.parse(details)
      // Inventory receipt logs
      if (action === "inventory_receipt_created") {
        const parts = [`Shipment ${obj.receipt_number || ""} received at ${obj.location || ""}`]
        if (obj.items) parts.push(`${obj.items} product${obj.items !== 1 ? "s" : ""}, ${obj.total_quantity || 0} units`)
        if (obj.supplier) parts.push(`from ${obj.supplier}`)
        if (obj.reference) parts.push(`(ref: ${obj.reference})`)
        return parts.join(" — ")
      }
      if (action === "inventory_receipt_deleted") {
        return `Deleted shipment ${obj.receipt_number || ""} at ${obj.location || ""} — ${obj.total_items || 0} product${(obj.total_items || 0) !== 1 ? "s" : ""}, ${obj.total_quantity || 0} units reversed`
      }
      if (action === "inventory_receipt_archived") {
        return `Archived shipment ${obj.receipt_number || ""}`
      }
      if (action === "inventory_receipt_unarchived") {
        return `Unarchived shipment ${obj.receipt_number || ""}`
      }
      // Generic fallback: show key-value pairs
      return Object.entries(obj)
        .filter(([, v]) => v != null && v !== "")
        .map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`)
        .join(", ")
    } catch {
      return details
    }
  }

  const columns = useMemo<ColumnDef<AuditEntry>[]>(
    () => [
      {
        accessorKey: "user_name",
        header: "Actor",
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <Avatar className="size-8">
              {(row.original.user_thumbnail || row.original.user_profile_image) && (
                <AvatarImage src={row.original.user_thumbnail || row.original.user_profile_image!} alt={row.original.user_name} />
              )}
              <AvatarFallback className="text-xs">
                {getInitials(row.original.user_name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col">
              <span className="font-medium text-foreground">{row.original.user_name}</span>
              <span className="text-xs text-muted-foreground">{row.original.user_email}</span>
            </div>
          </div>
        ),
        filterFn: multiColumnFilterFn,
        enableHiding: false,
        size: 220,
      },
      {
        accessorKey: "user_role",
        header: "Role",
        size: 120,
        cell: ({ row }) => <RoleBadge role={row.getValue("user_role")} />,
      },
      {
        accessorKey: "action",
        header: "Action",
        size: 180,
        cell: ({ row }) => formatAction(row.getValue("action")),
      },
      {
        accessorKey: "details",
        header: "Details",
        size: 250,
        cell: ({ row }) => (
          <span className="text-muted-foreground">{formatDetails(row.getValue("details"), row.original.action)}</span>
        ),
      },
      {
        accessorKey: "created_at",
        header: "Timestamp",
        size: 180,
        cell: ({ row }) => (
          <span className="text-muted-foreground">{formatDate(row.getValue("created_at"))}</span>
        ),
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        size: canDelete ? 100 : 60,
        cell: ({ row }: { row: any }) => (
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-foreground"
              onClick={() => handleViewClick(row.original)}
              title="View details"
            >
              <EyeIcon className="h-4 w-4" />
            </Button>
            {canDelete && (
              <Button
                variant="ghost"
                size="icon"
                className="text-destructive hover:text-destructive"
                onClick={() => handleDeleteClick(row.original.id)}
                title="Delete log"
              >
                <TrashIcon className="h-4 w-4" />
              </Button>
            )}
          </div>
        ),
      } as ColumnDef<AuditEntry>,
    ],
    [actionLabels, canDelete, handleDeleteClick],
  )

  const table = useReactTable({
    data: filteredEntries,
    columns,
    state: { sorting, columnFilters, columnVisibility, pagination },
    enableSortingRemoval: false,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const searchValue = (table.getColumn("user_name")?.getFilterValue() as string) ?? ""
  const hasActiveFilters = columnFilters.length > 0 || actionFilter !== "all" || roleFilter !== "all" || !!filterDateFrom || !!filterDateTo

  const handleClearFilters = () => {
    setColumnFilters([])
    table.getColumn("user_name")?.setFilterValue("")
    setActionFilter("all")
    setRoleFilter("all")
    setFilterDateFrom(undefined)
    setFilterDateTo(undefined)
    if (inputRef.current) {
      inputRef.current.value = ""
      inputRef.current.focus()
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Input
              ref={inputRef}
              value={searchValue}
              onChange={(event) => table.getColumn("user_name")?.setFilterValue(event.target.value)}
              placeholder="Search by actor, action, or details..."
              className={cn(
                "peer min-w-60 ps-9",
                Boolean(table.getColumn("user_name")?.getFilterValue()) && "pe-9",
              )}
            />
            <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50">
              <ListFilterIcon aria-hidden="true" size={16} />
            </div>
            {Boolean(table.getColumn("user_name")?.getFilterValue()) && (
              <button
                aria-label="Clear filter"
                className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => {
                  table.getColumn("user_name")?.setFilterValue("")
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

          <ActionSelect
            options={actionOptions}
            value={actionFilter}
            onValueChange={setActionFilter}
            placeholder="All actions"
            searchPlaceholder="Search actions..."
          />

          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="Filter by role" />
            </SelectTrigger>
            <SelectContent>
              {ROLE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-[150px] justify-start text-left font-normal h-9 text-sm",
                  !filterDateFrom && "text-muted-foreground",
                )}
              >
                <CalendarIcon className="mr-2 size-4" />
                {filterDateFrom ? format(filterDateFrom, "MM/dd/yyyy") : "From date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={filterDateFrom}
                onSelect={(date) => {
                  setFilterDateFrom(date)
                  setPagination((prev) => ({ ...prev, pageIndex: 0 }))
                }}
                defaultMonth={filterDateFrom}
              />
              <div className="flex items-center justify-between border-t px-3 py-2">
                <Button variant="ghost" size="sm" onClick={() => setFilterDateFrom(undefined)}>Clear</Button>
                <Button variant="ghost" size="sm" onClick={() => setFilterDateFrom(new Date())}>Today</Button>
              </div>
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-[150px] justify-start text-left font-normal h-9 text-sm",
                  !filterDateTo && "text-muted-foreground",
                )}
              >
                <CalendarIcon className="mr-2 size-4" />
                {filterDateTo ? format(filterDateTo, "MM/dd/yyyy") : "To date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={filterDateTo}
                onSelect={(date) => {
                  setFilterDateTo(date)
                  setPagination((prev) => ({ ...prev, pageIndex: 0 }))
                }}
                defaultMonth={filterDateTo}
              />
              <div className="flex items-center justify-between border-t px-3 py-2">
                <Button variant="ghost" size="sm" onClick={() => setFilterDateTo(undefined)}>Clear</Button>
                <Button variant="ghost" size="sm" onClick={() => setFilterDateTo(new Date())}>Today</Button>
              </div>
            </PopoverContent>
          </Popover>

          <Button
            variant="outline"
            size="sm"
            onClick={handleClearFilters}
            disabled={!hasActiveFilters}
          >
            <RotateCcwIcon className="mr-1 h-4 w-4" />
            Clear Filters
          </Button>
        </div>

        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button className="ml-auto" variant="outline">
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
                    key={column.id}
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) => column.toggleVisibility(!!value)}
                    onSelect={(event) => event.preventDefault()}
                    className="capitalize"
                  >
                    {column.id.replace(/_/g, " ")}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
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
                      key={header.id}
                      style={{ width: `${header.getSize()}px` }}
                      className="h-11"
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
                  )
                })}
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
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  No logs match your filters.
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

      <AuditLogDeleteDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        logId={logToDelete}
        onConfirm={handleDeleteConfirm}
        loading={deleteLoading}
      />

      <ViewLogDialog
        open={viewDialogOpen}
        onOpenChange={setViewDialogOpen}
        log={logToView}
        formatAction={formatAction}
      />
    </div>
  )
}
