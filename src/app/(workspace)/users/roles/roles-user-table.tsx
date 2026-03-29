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
import { Crown, Shield, User, MoreHorizontal, ChevronLeftIcon, ChevronRightIcon, ChevronFirstIcon, ChevronLastIcon, ChevronUpIcon, ChevronDownIcon, ListFilterIcon, CircleXIcon, Columns3Icon, RotateCcwIcon } from "lucide-react"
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { RoleBadge } from "@/components/ui/role-badge"
import { StatusBadge } from "@/components/ui/status-badge"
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
} from "@/components/ui/alert-dialog"
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { useTablePreferences } from "@/hooks/use-table-preferences"

interface UserItem {
  id: string
  name: string
  email: string
  role: string
  job_title_name?: string | null
  suspended_at?: string | null
  profile_image?: string | null
  thumbnail_path?: string | null
}

type RoleType = "owner" | "admin" | "employee"

interface RolesUserTableProps {
  users: UserItem[]
  currentUserRole: string
  currentUserId: string
}

// Filter function for multi-column search
const multiColumnFilterFn: FilterFn<UserItem> = (row, _columnId, filterValue) => {
  const content = `${row.original.name} ${row.original.email}`.toLowerCase()
  return content.includes((filterValue ?? "").toLowerCase().trim())
}

export function RolesUserTable({ users, currentUserRole, currentUserId }: RolesUserTableProps) {
  const router = useRouter()
  const id = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  
  const [isUpdating, setIsUpdating] = React.useState<string | null>(null)
  const [roleChangeDialog, setRoleChangeDialog] = React.useState<{
    open: boolean
    userId: string
    userName: string
    currentRole: string
    newRole: string
  } | null>(null)

  // Preferences sync
  const prefs = useTablePreferences({ pageKey: "ws_users", defaultPageSize: 10 })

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

  // Determine which roles the current user can manage
  const canManageRole = (targetRole: RoleType): boolean => {
    if (currentUserRole === "owner") return true
    if (currentUserRole === "admin" && targetRole === "employee") return true
    return false
  }

  const handleRoleChange = (userId: string, userName: string, currentRole: string, newRole: "owner" | "admin" | "employee") => {
    setRoleChangeDialog({
      open: true,
      userId,
      userName,
      currentRole,
      newRole,
    })
  }

  const confirmRoleChange = async () => {
    if (!roleChangeDialog) return
    
    setIsUpdating(roleChangeDialog.userId)
    try {
      const response = await fetch(`/api/users/${roleChangeDialog.userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: roleChangeDialog.newRole }),
      })

      if (response.ok) {
        toast.success("Role updated", { description: `${roleChangeDialog.userName}'s role has been changed from ${roleChangeDialog.currentRole} to ${roleChangeDialog.newRole}.` })
        setRoleChangeDialog(null)
        router.refresh()
      } else {
        const data = await response.json()
        toast.error("Update failed", { description: data.error || "Failed to update user role." })
      }
    } catch (error) {
      toast.error("Update failed", { description: "An error occurred while updating the role." })
    } finally {
      setIsUpdating(null)
    }
  }

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2)
  }

  // TanStack Table columns
  const columns = React.useMemo<ColumnDef<UserItem>[]>(() => [
    {
      id: "select",
      enableHiding: false,
      enableSorting: false,
      size: 38,
      header: ({ table }) => <Checkbox aria-label="Select all" checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")} onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)} />,
      cell: ({ row }) => <Checkbox aria-label="Select row" checked={row.getIsSelected()} onCheckedChange={(value) => row.toggleSelected(!!value)} />,
    },
    {
      accessorKey: "name",
      header: "User",
      filterFn: multiColumnFilterFn,
      enableHiding: false,
      size: 250,
      cell: ({ row }) => {
        const avatarSrc = row.original.thumbnail_path || row.original.profile_image
        return (
        <div className="flex items-center gap-3">
          <Avatar className="size-8">
            {avatarSrc && <AvatarImage src={avatarSrc} alt={row.original.name} />}
            <AvatarFallback className="text-xs">{getInitials(row.original.name)}</AvatarFallback>
          </Avatar>
          <div>
            <div className="font-medium">{row.original.name}</div>
            <div className="text-xs text-muted-foreground">{row.original.email}</div>
          </div>
        </div>
        )
      },
    },
    {
      accessorKey: "role",
      header: "Role",
      size: 120,
      cell: ({ row }) => <RoleBadge role={row.original.role} />,
    },
    {
      id: "status",
      header: "Status",
      size: 120,
      cell: ({ row }) => <StatusBadge status={row.original.suspended_at ? "suspended" : "user-active"} />,
    },
    {
      accessorKey: "job_title_name",
      header: "Profession",
      size: 150,
      cell: ({ row }) => <span className="text-muted-foreground">{row.original.job_title_name || "—"}</span>,
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      size: 60,
      cell: ({ row }) => {
        const user = row.original
        const userRole = user.role as RoleType
        const isSelf = user.id === currentUserId
        const canManage = canManageRole(userRole) && !isSelf
        
        if (isSelf) return <span className="text-xs text-muted-foreground">You</span>
        if (!canManage) return null
        
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8" disabled={isUpdating === user.id}>
                <MoreHorizontal className="size-4" /><span className="sr-only">Actions</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Manage Role</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {currentUserRole === "owner" && user.role !== "owner" && (
                <DropdownMenuItem onClick={() => handleRoleChange(user.id, user.name, user.role, "owner")}><Crown className="mr-2 size-4" />Make Owner</DropdownMenuItem>
              )}
              {user.role !== "admin" && (currentUserRole === "owner" || (currentUserRole === "admin" && user.role === "employee")) && (
                <DropdownMenuItem onClick={() => handleRoleChange(user.id, user.name, user.role, "admin")}><Shield className="mr-2 size-4" />Make Admin</DropdownMenuItem>
              )}
              {user.role !== "employee" && (currentUserRole === "owner" || currentUserRole === "admin") && (
                <DropdownMenuItem onClick={() => handleRoleChange(user.id, user.name, user.role, "employee")}><User className="mr-2 size-4" />Make Employee</DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    },
  ], [currentUserRole, currentUserId, isUpdating])

  // TanStack Table instance
  const table = useReactTable({
    data: users,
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
  const hasActiveFilters = columnFilters.length > 0

  const handleClearFilters = () => {
    setColumnFilters([])
    table.getColumn("name")?.setFilterValue("")
    if (inputRef.current) {
      inputRef.current.value = ""
      inputRef.current.focus()
    }
  }

  const handleClearSelection = () => {
    table.resetRowSelection()
  }

  return (
    <>
      <div className="space-y-4">
        {/* Filters and View Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Input ref={inputRef} value={searchValue} onChange={(event) => table.getColumn("name")?.setFilterValue(event.target.value)} placeholder="Filter by name or email..." className={cn("peer min-w-60 ps-9", Boolean(table.getColumn("name")?.getFilterValue()) && "pe-9")} />
              <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50"><ListFilterIcon aria-hidden="true" size={16} /></div>
              {Boolean(table.getColumn("name")?.getFilterValue()) && (
                <button aria-label="Clear filter" className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" onClick={() => { table.getColumn("name")?.setFilterValue(""); inputRef.current?.focus() }} type="button"><CircleXIcon aria-hidden="true" size={16} /></button>
              )}
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline"><Columns3Icon aria-hidden="true" className="-ms-1 opacity-60" size={16} />View</Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
                {table.getAllColumns().filter((column) => column.getCanHide()).map((column) => (<DropdownMenuCheckboxItem checked={column.getIsVisible()} className="capitalize" key={column.id} onCheckedChange={(value) => column.toggleVisibility(!!value)} onSelect={(event) => event.preventDefault()}>{column.id}</DropdownMenuCheckboxItem>))}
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
                        <div className={cn(header.column.getCanSort() && "flex h-full cursor-pointer select-none items-center justify-between gap-2 hover:bg-accent rounded-md transition-colors -m-1 p-1")} onClick={header.column.getToggleSortingHandler()} onKeyDown={(e) => { if (header.column.getCanSort() && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); header.column.getToggleSortingHandler()?.(e) } }} tabIndex={header.column.getCanSort() ? 0 : undefined}>
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {{ asc: <ChevronUpIcon aria-hidden="true" className="shrink-0 opacity-60" size={16} />, desc: <ChevronDownIcon aria-hidden="true" className="shrink-0 opacity-60" size={16} /> }[header.column.getIsSorted() as string] ?? null}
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
                    {row.getVisibleCells().map((cell) => (<TableCell className="last:py-0" key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>))}
                  </TableRow>
                ))
              ) : (
                <TableRow><TableCell className="h-24 text-center" colSpan={columns.length}>{searchValue ? "No users match your search." : "No users found."}</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between gap-8">
          <div className="flex items-center gap-3">
            <Label className="max-sm:sr-only" htmlFor={id}>Rows per page</Label>
            <Select onValueChange={(value) => table.setPageSize(Number(value))} value={table.getState().pagination.pageSize.toString()}>
              <SelectTrigger className="w-fit whitespace-nowrap" id={id}><SelectValue placeholder="Select number of results" /></SelectTrigger>
              <SelectContent className="[&_*[role=option]>span]:start-auto [&_*[role=option]>span]:end-2 [&_*[role=option]]:ps-2 [&_*[role=option]]:pe-8">
                {[5, 10, 25, 50].map((pageSize) => (<SelectItem key={pageSize} value={pageSize.toString()}>{pageSize}</SelectItem>))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex grow justify-end whitespace-nowrap text-muted-foreground text-sm">
            <p aria-live="polite" className="whitespace-nowrap text-muted-foreground text-sm">
              <span className="text-foreground">{table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}-{Math.min(Math.max(table.getState().pagination.pageIndex * table.getState().pagination.pageSize + table.getState().pagination.pageSize, 0), table.getRowCount())}</span> of <span className="text-foreground">{table.getRowCount().toString()}</span>
            </p>
          </div>
          <div>
            <Pagination>
              <PaginationContent>
                <PaginationItem><Button aria-label="Go to first page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanPreviousPage()} onClick={() => table.firstPage()} size="icon" variant="outline"><ChevronFirstIcon aria-hidden="true" size={16} /></Button></PaginationItem>
                <PaginationItem><Button aria-label="Go to previous page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()} size="icon" variant="outline"><ChevronLeftIcon aria-hidden="true" size={16} /></Button></PaginationItem>
                <PaginationItem><Button aria-label="Go to next page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()} size="icon" variant="outline"><ChevronRightIcon aria-hidden="true" size={16} /></Button></PaginationItem>
                <PaginationItem><Button aria-label="Go to last page" className="disabled:pointer-events-none disabled:opacity-50" disabled={!table.getCanNextPage()} onClick={() => table.lastPage()} size="icon" variant="outline"><ChevronLastIcon aria-hidden="true" size={16} /></Button></PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        </div>
      </div>

      {/* Role Change Confirmation Dialog */}
      <AlertDialog open={roleChangeDialog?.open} onOpenChange={(open) => !open && setRoleChangeDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Role Change</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to change {roleChangeDialog?.userName}'s role from "{roleChangeDialog?.currentRole}" to "{roleChangeDialog?.newRole}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="px-4" onClick={confirmRoleChange} disabled={isUpdating === roleChangeDialog?.userId}>
              {isUpdating === roleChangeDialog?.userId ? "Changing..." : "Confirm Change"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </>
  )
}
