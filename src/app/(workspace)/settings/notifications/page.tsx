"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  type ColumnDef,
  type ColumnFiltersState,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import {
  Bell,
  Trash2,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  XIcon,
  ListFilter,
  Loader2,
  MailOpen,
  Mail,
  ArrowUpDown,
  Check,
  ChevronsUpDown,
  FileText,
  CreditCard,
  Users,
  Settings as SettingsIcon,
  Bot,
  UserRound,
} from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  type NotificationData,
  getTypeConfig,
  timeAgo,
} from "@/components/ui/notification-item"

const NOTIFICATION_TYPES = [
  { value: "all", label: "All types", icon: ListFilter, color: "text-muted-foreground" },
  { value: "invoice_updates", label: "Invoice Updates", icon: FileText, color: "text-blue-600 dark:text-blue-400" },
  { value: "payment_updates", label: "Payment Updates", icon: CreditCard, color: "text-emerald-600 dark:text-emerald-400" },
  { value: "team_activity", label: "Team Activity", icon: Users, color: "text-violet-600 dark:text-violet-400" },
  { value: "low_stock", label: "Low Stock Alerts", icon: Bell, color: "text-orange-600 dark:text-orange-400" },
  { value: "system_announcements", label: "System", icon: SettingsIcon, color: "text-amber-600 dark:text-amber-400" },
]

const STATUS_OPTIONS = [
  { value: "all", label: "All status" },
  { value: "unread", label: "Unread" },
  { value: "read", label: "Read" },
]

export default function NotificationsManagePage() {
  const router = useRouter()
  const [notifications, setNotifications] = React.useState<NotificationData[]>([])
  const [loading, setLoading] = React.useState(true)
  const [total, setTotal] = React.useState(0)
  const [unread, setUnread] = React.useState(0)

  // Filters
  const [searchValue, setSearchValue] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState("all")
  const [statusFilter, setStatusFilter] = React.useState("all")

  // Table state
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState({})

  // Dialogs
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)

  const fetchNotifications = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: "200" })
      if (searchValue.trim()) params.set("search", searchValue.trim())
      if (typeFilter !== "all") params.set("type", typeFilter)
      if (statusFilter === "unread") params.set("unreadOnly", "true")

      const res = await fetch(`/api/notifications?${params}`)
      if (res.ok) {
        const data = await res.json()
        let items = data.notifications || []
        if (statusFilter === "read") {
          items = items.filter((n: NotificationData) => n.is_read === 1)
        }
        setNotifications(items)
        setTotal(data.total || 0)
        setUnread(data.unread || 0)
      }
    } catch (error) {
      console.error("Failed to fetch notifications:", error)
    } finally {
      setLoading(false)
    }
  }, [searchValue, typeFilter, statusFilter])

  React.useEffect(() => {
    fetchNotifications()
  }, [fetchNotifications])

  // Actions
  const handleMarkAsRead = async (id: string) => {
    try {
      await fetch(`/api/notifications/${id}/read`, { method: "PATCH" })
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: 1 } : n))
      setUnread(prev => Math.max(0, prev - 1))
    } catch { /* silent */ }
  }

  const handleToggleRead = async (id: string) => {
    const n = notifications.find(x => x.id === id)
    if (!n) return
    if (n.is_read) {
      setNotifications(prev => prev.map(x => x.id === id ? { ...x, is_read: 0 } : x))
      setUnread(prev => prev + 1)
    } else {
      await handleMarkAsRead(id)
    }
  }

  const handleDeleteSingle = async (id: string) => {
    try {
      const res = await fetch(`/api/notifications?ids=${id}`, { method: "DELETE" })
      if (res.ok) {
        const wasUnread = notifications.find(n => n.id === id)?.is_read === 0
        setNotifications(prev => prev.filter(n => n.id !== id))
        setTotal(prev => prev - 1)
        if (wasUnread) setUnread(prev => Math.max(0, prev - 1))
        toast.success("Notification deleted")
      }
    } catch {
      toast.error("Failed to delete notification")
    }
  }

  const handleBulkDelete = async () => {
    const selectedRows = table.getSelectedRowModel().rows
    if (selectedRows.length === 0) return

    setIsSaving(true)
    try {
      const ids = selectedRows.map(r => r.original.id).join(",")
      const res = await fetch(`/api/notifications?ids=${ids}`, { method: "DELETE" })
      if (res.ok) {
        const deletedIds = new Set(selectedRows.map(r => r.original.id))
        const unreadDeleted = selectedRows.filter(r => r.original.is_read === 0).length
        setNotifications(prev => prev.filter(n => !deletedIds.has(n.id)))
        setTotal(prev => prev - selectedRows.length)
        setUnread(prev => Math.max(0, prev - unreadDeleted))
        table.resetRowSelection()
        toast.success(`${selectedRows.length} notification${selectedRows.length > 1 ? "s" : ""} deleted`)
      }
    } catch {
      toast.error("Failed to delete notifications")
    } finally {
      setIsSaving(false)
      setDeleteDialogOpen(false)
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark-all-read" }),
      })
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })))
      setUnread(0)
      toast.success("All notifications marked as read")
    } catch {
      toast.error("Failed to mark all as read")
    }
  }

  const handleBulkMarkRead = async () => {
    const selected = table.getSelectedRowModel().rows
    const unreadIds = selected.filter(r => r.original.is_read === 0).map(r => r.original.id)
    if (unreadIds.length === 0) return

    try {
      await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark-batch-read", ids: unreadIds }),
      })
      setNotifications(prev => prev.map(n => unreadIds.includes(n.id) ? { ...n, is_read: 1 } : n))
      setUnread(prev => Math.max(0, prev - unreadIds.length))
      table.resetRowSelection()
      toast.success(`${unreadIds.length} notification${unreadIds.length > 1 ? "s" : ""} marked as read`)
    } catch {
      toast.error("Failed to mark notifications as read")
    }
  }

  const formatType = (type: string) =>
    type.split("_").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")

  // Columns
  const columns = React.useMemo<ColumnDef<NotificationData>[]>(() => [
    {
      id: "select",
      enableHiding: false,
      enableSorting: false,
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      ),
      size: 40,
    },
    {
      accessorKey: "title",
      header: ({ column }) => (
        <Button variant="ghost" size="sm" className="-ml-3 h-8 text-xs" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
          Notification
          <ArrowUpDown className="ml-1 size-3" />
        </Button>
      ),
      cell: ({ row }) => {
        const n = row.original
        const config = getTypeConfig(n.type)
        const Icon = config.icon
        const isUnread = !n.is_read
        return (
          <div className="flex items-center gap-3 min-w-0">
            <div className={cn("flex size-8 items-center justify-center rounded-full shrink-0 border", config.bg, config.color, config.borderColor)}>
              <Icon className="size-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm truncate", isUnread ? "font-semibold" : "font-medium text-foreground/80")}>
                {n.title}
              </p>
              {n.message && (
                <p className="text-xs text-muted-foreground truncate mt-0.5">{n.message}</p>
              )}
            </div>
          </div>
        )
      },
    },
    {
      accessorKey: "type",
      header: "Type",
      cell: ({ row }) => {
        const config = getTypeConfig(row.original.type)
        const Icon = config.icon
        return (
          <div className="flex items-center gap-2">
            <div className={cn("flex size-6 items-center justify-center rounded-md shrink-0", config.bg, config.color)}>
              <Icon className="size-3.5" />
            </div>
            <span className={cn("text-xs font-medium whitespace-nowrap", config.color)}>
              {formatType(row.original.type)}
            </span>
          </div>
        )
      },
      size: 180,
    },
    {
      id: "source",
      header: "Source",
      cell: ({ row }) => {
        const n = row.original
        if (n.source_user_name) {
          const initials = n.source_user_name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()
          const avatarSrc = n.source_user_thumbnail || n.source_user_image
          return (
            <div className="flex items-center gap-2.5">
              <Avatar className="size-7">
                {avatarSrc && <AvatarImage src={avatarSrc} alt={n.source_user_name} />}
                <AvatarFallback className="text-[10px] font-medium">{initials}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-xs font-medium truncate max-w-[130px]">{n.source_user_name}</p>
                {n.source_user_email && (
                  <p className="text-[10px] text-muted-foreground truncate max-w-[130px]">{n.source_user_email}</p>
                )}
              </div>
            </div>
          )
        }
        return (
          <div className="flex items-center gap-2.5">
            <Avatar className="size-7">
              <AvatarFallback className="text-[10px]">
                <Bot className="size-3" />
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">System</p>
              <p className="text-[10px] text-muted-foreground">Automated</p>
            </div>
          </div>
        )
      },
      size: 200,
    },
    {
      accessorKey: "is_read",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={row.original.is_read ? "secondary" : "default"} className="text-[10px]">
          {row.original.is_read ? "Read" : "Unread"}
        </Badge>
      ),
      size: 80,
    },
    {
      accessorKey: "created_at",
      header: ({ column }) => (
        <Button variant="ghost" size="sm" className="-ml-3 h-8 text-xs" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}>
          Time
          <ArrowUpDown className="ml-1 size-3" />
        </Button>
      ),
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground whitespace-nowrap">{timeAgo(row.original.created_at)}</span>
      ),
      size: 100,
    },
    {
      id: "actions",
      enableHiding: false,
      cell: ({ row }) => {
        const n = row.original
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-7">
                <span className="sr-only">Actions</span>
                <svg className="size-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="1" /><circle cx="12" cy="5" r="1" /><circle cx="12" cy="19" r="1" /></svg>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => handleToggleRead(n.id)}>
                {n.is_read ? <Mail className="mr-2 size-4" /> : <MailOpen className="mr-2 size-4" />}
                {n.is_read ? "Mark as unread" : "Mark as read"}
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onClick={() => handleDeleteSingle(n.id)}>
                <Trash2 className="mr-2 size-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 50,
    },
  ], [notifications])

  const table = useReactTable({
    data: notifications,
    columns,
    state: { sorting, columnFilters, columnVisibility, rowSelection },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    initialState: { pagination: { pageSize: 20 } },
  })

  const selectedRows = table.getSelectedRowModel().rows
  const hasActiveFilters = searchValue.trim() !== "" || typeFilter !== "all" || statusFilter !== "all"

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Settings", href: "/settings" }, { label: "Notification Management" }]} />

      <div className="flex-1 p-6 space-y-6">
        {/* Title & Actions */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Notification Management</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {total} total · {unread} unread
            </p>
          </div>
          <div className="flex items-center gap-2">
            {unread > 0 && (
              <Button variant="outline" size="sm" className="gap-1.5" onClick={handleMarkAllRead}>
                <CheckCheck className="size-3.5" />
                Mark all read
              </Button>
            )}
          </div>
        </div>

        {/* Filters & Bulk Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/60" />
              <Input
                value={searchValue}
                onChange={(e) => setSearchValue(e.target.value)}
                placeholder="Search notifications..."
                className="ps-9 pe-9"
              />
              {searchValue && (
                <button
                  type="button"
                  className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center text-muted-foreground/60 hover:text-foreground"
                  onClick={() => setSearchValue("")}
                >
                  <XIcon size={16} />
                </button>
              )}
            </div>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-[180px] justify-between font-normal">
                  <span className="flex items-center gap-2 truncate">
                    {(() => {
                      const t = NOTIFICATION_TYPES.find(x => x.value === typeFilter)
                      if (!t) return "All types"
                      const TIcon = t.icon
                      return <><TIcon className={cn("size-4 shrink-0", t.color)} />{t.label}</>
                    })()}
                  </span>
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[220px] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search type..." />
                  <CommandList>
                    <CommandEmpty>No type found.</CommandEmpty>
                    <CommandGroup>
                      {NOTIFICATION_TYPES.map(t => {
                        const TIcon = t.icon
                        return (
                          <CommandItem
                            key={t.value}
                            value={t.label}
                            onSelect={() => setTypeFilter(t.value)}
                          >
                            <TIcon className={cn("mr-2 size-4", t.color)} />
                            {t.label}
                            {typeFilter === t.value && <Check className="ml-auto size-4" />}
                          </CommandItem>
                        )
                      })}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map(s => (
                  <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasActiveFilters && (
              <Button variant="outline" onClick={() => { setSearchValue(""); setTypeFilter("all"); setStatusFilter("all") }}>
                <XIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                Clear Filters
              </Button>
            )}
            {selectedRows.length > 0 && (
              <Button
                variant="outline"
                onClick={() => { table.resetRowSelection() }}
              >
                <XIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                Clear Selection
              </Button>
            )}
          </div>
          {selectedRows.length > 0 && (
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                onClick={handleBulkMarkRead}
              >
                <CheckCheck aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                Mark as read
                <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                  {selectedRows.filter(r => r.original.is_read === 0).length}
                </span>
              </Button>
              <Button
                variant="outline"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() => setDeleteDialogOpen(true)}
              >
                <Trash2 aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                Delete
                <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                  {selectedRows.length}
                </span>
              </Button>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map(headerGroup => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map(header => (
                    <TableHead key={header.id} style={{ width: header.getSize() !== 150 ? header.getSize() : undefined }}>
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-48 text-center">
                    <PageLoader message="Loading notifications..." />
                  </TableCell>
                </TableRow>
              ) : table.getRowModel().rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="h-48 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Bell className="size-10 text-muted-foreground/40" />
                      <p className="text-sm text-muted-foreground">
                        {hasActiveFilters ? "No notifications match your filters" : "No notifications yet"}
                      </p>
                      {hasActiveFilters && (
                        <Button variant="outline" size="sm" onClick={() => { setSearchValue(""); setTypeFilter("all"); setStatusFilter("all") }}>
                          Clear filters
                        </Button>
                      )}
                    </div>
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
        {table.getPageCount() > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()} · {notifications.length} results
            </p>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="icon" className="size-8" disabled={!table.getCanPreviousPage()} onClick={() => table.setPageIndex(0)}>
                <ChevronsLeft className="size-4" />
              </Button>
              <Button variant="outline" size="icon" className="size-8" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
                <ChevronLeft className="size-4" />
              </Button>
              <Button variant="outline" size="icon" className="size-8" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>
                <ChevronRight className="size-4" />
              </Button>
              <Button variant="outline" size="icon" className="size-8" disabled={!table.getCanNextPage()} onClick={() => table.setPageIndex(table.getPageCount() - 1)}>
                <ChevronsRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Bulk Delete Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selectedRows.length} notification{selectedRows.length > 1 ? "s" : ""}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove the selected notification{selectedRows.length > 1 ? "s" : ""}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              onClick={handleBulkDelete}
              disabled={isSaving}
            >
              {isSaving ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Trash2 className="mr-2 size-4" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
