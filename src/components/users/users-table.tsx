"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useId, useMemo, useRef, useState } from "react"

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
  Building2,
  ChevronDownIcon,
  ChevronFirstIcon,
  ChevronLastIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CircleAlertIcon,
  CircleXIcon,
  Columns3Icon,
  EllipsisIcon,
  EyeIcon,
  FileText,
  FilterIcon,
  KeyRound,
  ListFilterIcon,
  Logs,
  PauseIcon,
  PlusIcon,
  PlayIcon,
  SettingsIcon,
  Briefcase,
  ShieldIcon,
  TrashIcon,
  UserIcon,
  Users,
  RotateCcwIcon,
  UserX,
  UserMinus,
  UserPlus,
  UserCheck,
  CameraIcon,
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
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RoleBadge } from "@/components/ui/role-badge"
import { StatusBadge } from "@/components/ui/status-badge"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { UserViewDrawer } from "@/components/users/user-view-drawer"
import { UserEditDrawer } from "@/components/users/user-edit-drawer"
import { UserDeleteDialog } from "@/components/users/user-delete-dialog"
import { UserRoleDialog } from "@/components/users/user-role-dialog"
import { UserProfessionDialog } from "@/components/users/user-profession-dialog"
import { UserSuspendDialog } from "@/components/users/user-suspend-dialog"
import { UserLogsDrawer } from "@/components/users/user-logs-drawer"
import { UserPasswordDialog } from "@/components/users/user-password-dialog"
import { UserInviteDialog } from "@/components/users/user-invite-dialog"
import { UserAvatarDialog } from "@/components/users/user-avatar-dialog"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { toast } from "sonner"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
} from "@/components/ui/pagination"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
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
import { type CurrentUser, type RoleOption, type RoleValue, type WorkspaceUser } from "@/lib/auth"

type TableUser = {
  id: string
  name: string
  email: string
  location: string
  status: "Active" | "Inactive" | "suspended" | "active"
  phone?: string | null
  jobTitle?: string | null
  identificationNumber?: string | null
  bankAccount?: string | null
  role: string
  profile_image?: string | null
  thumbnail_path?: string | null
}

type UsersTableProps = {
  users: WorkspaceUser[]
  currentUser: CurrentUser
  roleOptions: RoleOption[]
  roleOptionsByActor: RoleValue[]
  totalCount: number
  initialQuery?: string
  initialStatusFilter?: "all" | "active" | "suspended"
}

const statusFilterFn: FilterFn<TableUser> = (row, columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true
  return filterValue.includes(row.getValue(columnId) as string)
}

const multiColumnFilterFn: FilterFn<TableUser> = (row, _columnId, filterValue) => {
  const content = `${row.original.name} ${row.original.email}`.toLowerCase()
  const query = (filterValue ?? "").toLowerCase().trim()
  return content.includes(query)
}

export function UsersTable({
  users,
  currentUser,
  roleOptions,
  roleOptionsByActor,
  totalCount,
  initialQuery = "",
  initialStatusFilter = "all",
}: UsersTableProps) {
  const id = useId()
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  

  const mappedUsers = useMemo<TableUser[]>(
    () =>
      users
        .map((user) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          location: user.country ? `${user.country}${user.city ? `, ${user.city}` : ""}` : "—",
          status: (user.suspended_at ? "suspended" : "active") as "suspended" | "active",
          phone: user.phone,
          jobTitle: user.job_title_name,
          identificationNumber: user.identification_number,
          bankAccount: user.bank_account,
          role: user.role,
          profile_image: user.profile_image,
          thumbnail_path: user.thumbnail_path,
        }))
        .sort((a, b) => {
          const roleOrder = { owner: 0, admin: 1, employee: 2 }
          const aOrder = roleOrder[a.role as keyof typeof roleOrder] ?? 99
          const bOrder = roleOrder[b.role as keyof typeof roleOrder] ?? 99
          return aOrder - bOrder
        }),
    [users],
  )

  const [data, setData] = useState<TableUser[]>(mappedUsers)
  useEffect(() => {
    setData(mappedUsers)
  }, [mappedUsers])

  const initialFilters: ColumnFiltersState = []
  if (initialQuery.trim()) {
    initialFilters.push({ id: "name", value: initialQuery })
  }
  if (initialStatusFilter === "active") {
    initialFilters.push({ id: "status", value: ["user-active"] })
  } else if (initialStatusFilter === "suspended") {
    initialFilters.push({ id: "status", value: ["suspended"] })
  }

  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(initialFilters)
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({ email: false })
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 10 })

  const handleSuccess = () => {
    router.refresh()
  }

  const handleFeedback = (feedback: { type: "success" | "error"; title: string; description: string }) => {
    if (feedback.type === "success") {
      toast.success(feedback.title, { description: feedback.description })
    } else {
      toast.error(feedback.title, { description: feedback.description })
    }
  }

  const columns = useMemo<ColumnDef<TableUser>[]>(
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
          const email = row.original.email as string
          const avatarSrc = row.original.thumbnail_path || row.original.profile_image
          const initials = name
            .split(" ")
            .map((n) => n[0])
            .join("")
            .toUpperCase()
            .slice(0, 2)
          return (
            <div className="flex items-center gap-3">
              <Avatar className="size-8">
                {avatarSrc && <AvatarImage src={avatarSrc} alt={name} />}
                <AvatarFallback className="text-xs font-medium">{initials}</AvatarFallback>
              </Avatar>
              <div>
                <div className="font-medium text-foreground">{name}</div>
                <div className="text-xs text-muted-foreground">{email}</div>
              </div>
            </div>
          )
        },
        filterFn: multiColumnFilterFn,
        enableHiding: false,
        size: 280,
      },
      {
        accessorKey: "email",
        header: "Email",
        size: 220,
        enableHiding: true,
      },
      {
        accessorKey: "jobTitle",
        header: "Profession",
        size: 160,
        cell: ({ row }) => row.getValue("jobTitle") || "—",
      },
      {
        accessorKey: "location",
        header: "Location",
        size: 200,
      },
      {
        accessorKey: "status",
        header: "Status",
        filterFn: statusFilterFn,
        size: 120,
        cell: ({ row }) => {
          const user = users.find(u => u.id === row.original.id)
          const isSuspended = row.getValue("status") === "suspended"
          
          if (isSuspended && user?.suspended_at) {
            const suspendedDate = new Date(user.suspended_at).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })
            return (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="cursor-help">
                      <StatusBadge status={row.getValue("status")} />
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs">
                    <div className="text-xs space-y-1">
                      <p className="font-medium">Suspended</p>
                      {user.suspended_by_name && (
                        <p>By: {user.suspended_by_name}</p>
                      )}
                      <p>On: {suspendedDate}</p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )
          }
          
          return <StatusBadge status={row.getValue("status")} />
        },
      },
      {
        accessorKey: "role",
        header: "Role",
        size: 140,
        cell: ({ row }) => {
          const user = users.find(u => u.id === row.original.id)
          return user?.role ? <RoleBadge role={user.role} /> : "—"
        },
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        size: 60,
        cell: ({ row }) => <RowActions row={row} users={users} currentUserId={currentUser.id} currentUserRole={currentUser.role} onRefresh={() => router.refresh()} onFeedback={handleFeedback} />,
      },
    ],
    [users, currentUser.id, currentUser.role, router],
  )

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnFilters, columnVisibility, rowSelection, pagination },
    enableSortingRemoval: false,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const searchValue = (table.getColumn("name")?.getFilterValue() as string) ?? ""
  const selectedStatuses = (table.getColumn("status")?.getFilterValue() as string[]) ?? []
  const uniqueStatuses = useMemo(() => Array.from(new Set(data.map((item) => item.status))), [data])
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
    // If the page was loaded with URL query params (e.g. ?q=...), the server
    // already returned filtered data. We must clear the URL to re-fetch all users.
    if (window.location.search) {
      router.replace("/users")
    }
  }

  const handleClearSelection = () => {
    table.resetRowSelection()
  }

  // Get selected rows that can be deleted based on permissions
  const getDeleteableRows = () => {
    const selectedRows = table.getSelectedRowModel().rows
    const isAdmin = currentUser.role === "admin"
    const isOwner = currentUser.role === "owner"
    
    return selectedRows.filter((row) => {
      const user = users.find(u => u.id === row.original.id)
      if (!user) return false
      // Cannot delete yourself
      if (user.id === currentUser.id) return false
      // Cannot delete owner
      if (user.role === "owner") return false
      // Admins cannot delete other admins
      if (isAdmin && user.role === "admin") return false
      return true
    })
  }

  // Get selected rows that can be suspended/activated
  const getManageableRows = () => {
    const selectedRows = table.getSelectedRowModel().rows
    const isAdmin = currentUser.role === "admin"
    
    return selectedRows.filter((row) => {
      const user = users.find(u => u.id === row.original.id)
      if (!user) return false
      // Cannot manage yourself
      if (user.id === currentUser.id) return false
      // Cannot manage owner
      if (user.role === "owner") return false
      // Admins cannot manage other admins
      if (isAdmin && user.role === "admin") return false
      return true
    })
  }

  const deleteableRows = getDeleteableRows()
  const manageableRows = getManageableRows()
  const activeManageableRows = manageableRows.filter(row => {
    const user = users.find(u => u.id === row.original.id)
    return user && !user.suspended_at
  })
  const suspendedManageableRows = manageableRows.filter(row => {
    const user = users.find(u => u.id === row.original.id)
    return user && user.suspended_at
  })

  const handleDeleteRows = async () => {
    const rowsToDelete = deleteableRows
    if (rowsToDelete.length === 0) return

    let deleted = 0
    for (const row of rowsToDelete) {
      try {
        const res = await fetch(`/api/users/${row.original.id}`, { method: "DELETE" })
        if (res.ok) deleted++
      } catch (error) {
        console.error("Failed to delete user:", error)
      }
    }
    if (deleted > 0) toast.success(`${deleted} user${deleted > 1 ? "s" : ""} deleted`)
    table.resetRowSelection()
    router.refresh()
  }

  const handleBulkSuspend = async () => {
    const rowsToSuspend = activeManageableRows
    if (rowsToSuspend.length === 0) return

    let suspended = 0
    for (const row of rowsToSuspend) {
      try {
        const res = await fetch(`/api/users/${row.original.id}/suspend`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ suspend: true }),
        })
        if (res.ok) suspended++
      } catch (error) {
        console.error("Failed to suspend user:", error)
      }
    }
    if (suspended > 0) toast.success(`${suspended} user${suspended > 1 ? "s" : ""} suspended`)
    table.resetRowSelection()
    router.refresh()
  }

  const handleBulkActivate = async () => {
    const rowsToActivate = suspendedManageableRows
    if (rowsToActivate.length === 0) return

    let activated = 0
    for (const row of rowsToActivate) {
      try {
        const res = await fetch(`/api/users/${row.original.id}/suspend`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ suspend: false }),
        })
        if (res.ok) activated++
      } catch (error) {
        console.error("Failed to activate user:", error)
      }
    }
    if (activated > 0) toast.success(`${activated} user${activated > 1 ? "s" : ""} activated`)
    table.resetRowSelection()
    router.refresh()
  }

  return (
    <>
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

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">
                <FilterIcon
                  aria-hidden="true"
                  className="-ms-1 opacity-60"
                  size={16}
                />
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
                <div className="font-medium text-muted-foreground text-xs">
                  Filters
                </div>
                <div className="space-y-3">
                  {uniqueStatuses.map((value, i) => (
                    <div className="flex items-center gap-2" key={value}>
                      <Checkbox
                        checked={selectedStatuses.includes(value)}
                        id={`${id}-${i}`}
                        onCheckedChange={(checked: boolean) => handleStatusChange(checked, value)}
                      />
                      <Label
                        className="flex grow justify-between gap-2 font-normal"
                        htmlFor={`${id}-${i}`}
                      >
                        {value}{" "}
                        <span className="ms-2 text-muted-foreground text-xs">
                          {data.filter((item) => item.status === value).length}
                        </span>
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
              <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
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
          {table.getSelectedRowModel().rows.length > 0 && (
            <>
              {/* Bulk Activate Button */}
              {suspendedManageableRows.length > 0 && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline">
                      <PlayIcon
                        aria-hidden="true"
                        className="-ms-1 opacity-60"
                        size={16}
                      />
                      Activate
                      <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                        {suspendedManageableRows.length}
                      </span>
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                      <div
                        aria-hidden="true"
                        className="flex size-9 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50"
                      >
                        <PlayIcon className="text-emerald-600 opacity-80" size={16} />
                      </div>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Activate users?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will reactivate {suspendedManageableRows.length} suspended{" "}
                          {suspendedManageableRows.length === 1 ? "user" : "users"}.
                          They will be able to log in again.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                    </div>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleBulkActivate} className="px-4 bg-emerald-600 hover:bg-emerald-700">
                        Activate
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}

              {/* Bulk Suspend Button */}
              {activeManageableRows.length > 0 && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline">
                      <PauseIcon
                        aria-hidden="true"
                        className="-ms-1 opacity-60"
                        size={16}
                      />
                      Suspend
                      <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                        {activeManageableRows.length}
                      </span>
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
                      <div
                        aria-hidden="true"
                        className="flex size-9 shrink-0 items-center justify-center rounded-full border border-amber-200 bg-amber-50"
                      >
                        <PauseIcon className="text-amber-600 opacity-80" size={16} />
                      </div>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Suspend users?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will suspend {activeManageableRows.length} active{" "}
                          {activeManageableRows.length === 1 ? "user" : "users"}.
                          They will not be able to log in until reactivated.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                    </div>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleBulkSuspend} className="px-4 bg-amber-600 hover:bg-amber-700">
                        Suspend
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}

              {/* Bulk Delete Button */}
              {deleteableRows.length > 0 && (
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
                          {deleteableRows.length === 1 ? "user" : "users"}.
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
              )}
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
                        <Users className="size-8 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">No users match your search</p>
                        <p className="text-sm text-muted-foreground">Try adjusting your search terms.</p>
                      </div>
                      <Button variant="outline" onClick={() => table.getColumn("name")?.setFilterValue("")}>
                        Clear Search
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-4">
                      <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                        <Users className="size-8 text-muted-foreground/50" />
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-lg font-semibold text-foreground">No users found</h3>
                        <p className="text-sm text-muted-foreground max-w-sm">
                          Get started by adding your first user to your workspace.
                        </p>
                      </div>
                      {(currentUser.role === "owner" || currentUser.role === "admin") && (
                        <Button onClick={() => router.push("/users/job-titles")} className="mt-2">
                          <PlusIcon className="mr-2 h-4 w-4" />
                          Add User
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
    </div>
    
    </>
  )
}

function RowActions({ row, users, currentUserId, currentUserRole, onRefresh, onFeedback }: { row: Row<TableUser>; users: WorkspaceUser[]; currentUserId: string; currentUserRole: string; onRefresh?: () => void; onFeedback: (feedback: { type: "success" | "error"; title: string; description: string }) => void }) {
  const router = useRouter()
  const user = users.find((u: WorkspaceUser) => u.id === row.original.id)
  const isSuspended = user?.suspended_at ? true : false
  
  // Role-based access control
  const isCurrentUserOwner = currentUserRole === "owner"
  const isCurrentUserAdmin = currentUserRole === "admin"
  const isTargetOwner = user?.role === "owner"
  const isTargetAdmin = user?.role === "admin"
  const isSelf = user?.id === currentUserId
  
  // Admins cannot view/manage owner at all - hide the entire dropdown
  if (isCurrentUserAdmin && isTargetOwner) {
    return null
  }
  
  // Owners can manage all users
  // Admins can manage employees and can edit their own data
  const canManageUser = isCurrentUserOwner || (isCurrentUserAdmin && (!isTargetAdmin || isSelf))
  
  const [isViewDrawerOpen, setIsViewDrawerOpen] = useState(false)
  const [isEditDrawerOpen, setIsEditDrawerOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isRoleDialogOpen, setIsRoleDialogOpen] = useState(false)
  const [isProfessionDialogOpen, setIsProfessionDialogOpen] = useState(false)
  const [isSuspendDialogOpen, setIsSuspendDialogOpen] = useState(false)
  const [isLogsDrawerOpen, setIsLogsDrawerOpen] = useState(false)
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false)
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false)
  const [isAvatarDialogOpen, setIsAvatarDialogOpen] = useState(false)

  const handleSuccess = () => {
    onRefresh?.()
  }

  const userDataForView = user ? {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    jobTitle: user.job_title_name,
    location: user.country ? `${user.country}${user.city ? `, ${user.city}` : ""}` : "—",
    role: user.role,
    status: (user.suspended_at ? "Inactive" : "Active") as "Active" | "Inactive",
    suspended_at: user.suspended_at,
    created_at: user.created_at,
    address_line: user.address_line,
    city: user.city,
    state: user.state,
    postal_code: user.postal_code,
    country: user.country,
    identification_number: user.identification_number,
    bank_account: user.bank_account,
    profile_image: user.profile_image,
    thumbnail_path: user.thumbnail_path,
  } : null

  const userDataForEdit = user ? {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    jobTitle: user.job_title_name,
    role: user.role,
    address_line: user.address_line,
    city: user.city,
    state: user.state,
    postal_code: user.postal_code,
    country: user.country,
    identification_number: user.identification_number,
    bank_account: user.bank_account,
    profile_image: user.profile_image,
    thumbnail_path: user.thumbnail_path,
  } : null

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
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => setIsViewDrawerOpen(true)}>
              <EyeIcon className="mr-2 h-4 w-4" />
              View user
            </DropdownMenuItem>
            {user && (
              <DropdownMenuItem onClick={() => router.push(`/users/${user.id}`)}>
                <UserIcon className="mr-2 h-4 w-4" />
                View detail page
              </DropdownMenuItem>
            )}
            {canManageUser && (
              <DropdownMenuItem onClick={() => setIsEditDrawerOpen(true)}>
                <UserIcon className="mr-2 h-4 w-4" />
                Edit user
              </DropdownMenuItem>
            )}
            {canManageUser && (
              <DropdownMenuItem onClick={() => setIsAvatarDialogOpen(true)}>
                <CameraIcon className="mr-2 h-4 w-4" />
                Change avatar
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            {canManageUser && (
              <DropdownMenuItem onClick={() => setIsRoleDialogOpen(true)}>
                <ShieldIcon className="mr-2 h-4 w-4" />
                Manage role
              </DropdownMenuItem>
            )}
            {canManageUser && (
              <DropdownMenuItem onClick={() => setIsProfessionDialogOpen(true)}>
                <Briefcase className="mr-2 h-4 w-4" />
                Manage profession
              </DropdownMenuItem>
            )}
            {canManageUser && !isTargetOwner && (
              <DropdownMenuItem onClick={() => setIsPasswordDialogOpen(true)}>
                <KeyRound className="mr-2 h-4 w-4" />
                Manage password
              </DropdownMenuItem>
            )}
            {canManageUser && (
              <DropdownMenuItem onClick={() => setIsInviteDialogOpen(true)}>
                <Building2 className="mr-2 h-4 w-4" />
                Invite to business
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => setIsLogsDrawerOpen(true)}>
              <Logs className="mr-2 h-4 w-4" />
              View logs
            </DropdownMenuItem>
            {user && (
              <DropdownMenuItem onClick={() => router.push(`/invoices?createdById=${user.id}`)}>
                <FileText className="mr-2 h-4 w-4" />
                View invoices
              </DropdownMenuItem>
            )}
            {canManageUser && !isTargetOwner && (
              <DropdownMenuItem onClick={() => setIsSuspendDialogOpen(true)}>
                {isSuspended ? (
                  <>
                    <PlayIcon className="mr-2 h-4 w-4" />
                    Activate user
                  </>
                ) : (
                  <>
                    <PauseIcon className="mr-2 h-4 w-4" />
                    Suspend user
                  </>
                )}
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
          {canManageUser && !isTargetOwner && !isSelf && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setIsDeleteDialogOpen(true)}>
                <TrashIcon className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      
      <UserViewDrawer
        open={isViewDrawerOpen}
        onOpenChange={setIsViewDrawerOpen}
        user={userDataForView}
        onEditClick={() => setIsEditDrawerOpen(true)}
        canEdit={canManageUser}
      />

      <UserEditDrawer
        open={isEditDrawerOpen}
        onOpenChange={setIsEditDrawerOpen}
        user={userDataForEdit}
        onSuccess={handleSuccess}
      />

      <UserDeleteDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        user={user ? { id: user.id, name: user.name, email: user.email } : null}
        onSuccess={handleSuccess}
      />

      <UserRoleDialog
        open={isRoleDialogOpen}
        onOpenChange={setIsRoleDialogOpen}
        user={user ? { id: user.id, name: user.name, role: user.role } : null}
        currentUserRole={currentUserRole}
        onSuccess={handleSuccess}
      />

      <UserProfessionDialog
        open={isProfessionDialogOpen}
        onOpenChange={setIsProfessionDialogOpen}
        user={user ? { 
          id: user.id, 
          name: user.name, 
          email: user.email,
          job_title_name: user.job_title_name,
          job_title_id: user.job_title_id
        } : null}
        onSuccess={handleSuccess}
      />

      <UserSuspendDialog
        open={isSuspendDialogOpen}
        onOpenChange={setIsSuspendDialogOpen}
        user={user ? { id: user.id, name: user.name, suspended_at: user.suspended_at } : null}
        onSuccess={handleSuccess}
      />

      <UserLogsDrawer
        open={isLogsDrawerOpen}
        onOpenChange={setIsLogsDrawerOpen}
        user={user ? { id: user.id, name: user.name } : null}
      />

      <UserPasswordDialog
        open={isPasswordDialogOpen}
        onOpenChange={setIsPasswordDialogOpen}
        userId={user?.id || ""}
        userName={user?.name || ""}
        onSuccess={handleSuccess}
        onFeedback={onFeedback}
      />

      <UserInviteDialog
        open={isInviteDialogOpen}
        onOpenChange={setIsInviteDialogOpen}
        userId={user?.id || ""}
        userName={user?.name || ""}
        currentUserRole={currentUserRole}
        onSuccess={handleSuccess}
        onFeedback={onFeedback}
      />

      <UserAvatarDialog
        open={isAvatarDialogOpen}
        onOpenChange={setIsAvatarDialogOpen}
        user={user ? { id: user.id, name: user.name, profile_image: user.profile_image } : null}
        onSuccess={handleSuccess}
      />
    </>
  )
}
