"use client"

import * as React from "react"
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import { 
  Building2, 
  Users, 
  UsersRound,
  FileText, 
  MoreHorizontal, 
  ArrowUpDown,
  Eye,
  Settings,
  Trash2,
  Check,
  Filter,
  Columns3,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Plus,
  X,
  Pencil,
  ArrowUp,
  ArrowDown,
  Loader2,
  Package,
  AlertTriangle,
  RotateCcw,
} from "lucide-react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"

// Helper function to format relative time
function formatRelativeTime(date: Date): string {
  const now = new Date()
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)
  
  if (diffInSeconds < 60) return "just now"
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} minutes ago`
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} hours ago`
  if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)} days ago`
  if (diffInSeconds < 31536000) return `${Math.floor(diffInSeconds / 2592000)} months ago`
  return `${Math.floor(diffInSeconds / 31536000)} years ago`
}
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { BusinessDetailsDrawer } from "@/components/businesses/business-details-drawer"
import { EditBusinessDrawer } from "@/components/businesses/edit-business-drawer"
import { DeleteBusinessDialog } from "@/components/businesses/delete-business-dialog"
import { BusinessInviteDialog } from "@/components/businesses/business-invite-dialog"
import { StatusBadge } from "@/components/ui/status-badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface Business {
  id: string
  name: string
  logo_path: string | null
  email: string | null
  phone: string | null
  created_at: string
  user_count: number
  client_count: number
  product_count: number
  invoice_count: number
  last_action: string | null
  last_action_at: string | null
  last_action_user: string | null
  user_role: string
}

interface BusinessesTableProps {
  businesses: Business[]
  activeBusinessId: string | null
}

export function BusinessesTable({ businesses, activeBusinessId }: BusinessesTableProps) {
  const router = useRouter()
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [rowSelection, setRowSelection] = React.useState({})
  const [searchValue, setSearchValue] = React.useState("")
  const hasActiveFilters = columnFilters.length > 0 || searchValue.length > 0
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const [selectedBusiness, setSelectedBusiness] = React.useState<Business | null>(null)
  const [drawerTab, setDrawerTab] = React.useState<"details" | "users" | "logs">("details")
  const [editDrawerOpen, setEditDrawerOpen] = React.useState(false)
  const [editBusiness, setEditBusiness] = React.useState<Business | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)
  const [deleteBusiness, setDeleteBusiness] = React.useState<Business | null>(null)
  const [inviteDialogOpen, setInviteDialogOpen] = React.useState(false)
  const [inviteBusiness, setInviteBusiness] = React.useState<Business | null>(null)
  const id = React.useId()

  const openDrawer = (business: Business, tab: "details" | "users" | "logs") => {
    setSelectedBusiness(business)
    setDrawerTab(tab)
    setDrawerOpen(true)
  }

  const openEditDrawer = (business: Business) => {
    setEditBusiness(business)
    setEditDrawerOpen(true)
  }

  const [activeBusinessWarningOpen, setActiveBusinessWarningOpen] = React.useState(false)

  const openDeleteDialog = (business: Business) => {
    // Check if trying to delete the currently active business
    if (business.id === activeBusinessId) {
      setActiveBusinessWarningOpen(true)
      return
    }
    setDeleteBusiness(business)
    setDeleteDialogOpen(true)
  }

  const openInviteDialog = (business: Business) => {
    setInviteBusiness(business)
    setInviteDialogOpen(true)
  }

  const [isSwitching, setIsSwitching] = React.useState(false)

  const handleSwitchBusiness = async (businessId: string) => {
    setIsSwitching(true)
    const startTime = Date.now()
    const MIN_DISPLAY_TIME = 1200 // Minimum 1.2 seconds to show the dialog
    
    try {
      const response = await fetch("/api/businesses/active", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId }),
      })
      
      if (response.ok) {
        // Also store in localStorage for client-side reference
        if (typeof window !== "undefined") {
          localStorage.setItem("activeBusinessId", businessId)
        }
        
        // Ensure minimum display time for smooth UX
        const elapsed = Date.now() - startTime
        const remainingTime = Math.max(0, MIN_DISPLAY_TIME - elapsed)
        
        setTimeout(() => {
          // Reload to get fresh data for the new business
          window.location.reload()
        }, remainingTime)
      } else {
        setIsSwitching(false)
        console.error("Failed to switch business")
      }
    } catch (error) {
      setIsSwitching(false)
      console.error("Failed to switch business:", error)
    }
  }

  const handleUpdateOrder = async (businessId: string, direction: "up" | "down") => {
    try {
      const response = await fetch("/api/businesses/order", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessId, direction }),
      })
      if (response.ok) {
        // Dispatch event to refresh the navbar business-switcher
        window.dispatchEvent(new CustomEvent("business-order-changed"))
        router.refresh()
      }
    } catch (error) {
      console.error("Failed to update business order:", error)
    }
  }

  const columns: ColumnDef<Business>[] = React.useMemo(
    () => [
      {
        accessorKey: "name",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="-ml-4"
          >
            Business
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => {
          const business = row.original
          return (
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-lg border bg-muted overflow-hidden">
                {business.logo_path ? (
                  <img src={business.logo_path} alt="" className="size-full object-cover" />
                ) : (
                  <Building2 className="size-5 text-muted-foreground" />
                )}
              </div>
              <div className="flex flex-col">
                <span className="font-medium">{business.name}</span>
                {business.email && (
                  <span className="text-xs text-muted-foreground">{business.email}</span>
                )}
              </div>
            </div>
          )
        },
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => {
          const isSelected = row.original.id === activeBusinessId
          return isSelected ? <StatusBadge status="selected" /> : null
        },
      },
      {
        accessorKey: "user_count",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="-ml-4"
          >
            <Users className="mr-2 h-4 w-4" />
            Team
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Users className="size-4 text-muted-foreground" />
            <span>{row.original.user_count} members</span>
          </div>
        ),
      },
      {
        accessorKey: "client_count",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="-ml-4"
          >
            <UsersRound className="mr-2 h-4 w-4" />
            Clients
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <UsersRound className="size-4 text-muted-foreground" />
            <span>{row.original.client_count}</span>
          </div>
        ),
      },
      {
        accessorKey: "product_count",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="-ml-4"
          >
            <Package className="mr-2 h-4 w-4" />
            Products
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <Package className="size-4 text-muted-foreground" />
            <span>{row.original.product_count}</span>
          </div>
        ),
      },
      {
        accessorKey: "invoice_count",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="-ml-4"
          >
            <FileText className="mr-2 h-4 w-4" />
            Invoices
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-muted-foreground" />
            <span>{row.original.invoice_count}</span>
          </div>
        ),
      },
      {
        accessorKey: "created_at",
        header: ({ column }) => (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="-ml-4"
          >
            Created
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        ),
        cell: ({ row }) => {
          const date = new Date(row.original.created_at)
          return (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="text-muted-foreground">
                    {formatRelativeTime(date)}
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  {date.toLocaleDateString()} {date.toLocaleTimeString()}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )
        },
      },
      {
        accessorKey: "last_action",
        header: "Last Activity",
        cell: ({ row }) => {
          const { last_action, last_action_at, last_action_user } = row.original
          if (!last_action) {
            return <span className="text-muted-foreground text-sm">No activity yet</span>
          }
          const actionLabel = last_action.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())
          const date = last_action_at ? new Date(last_action_at) : null
          return (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex flex-col">
                    <span className="text-sm truncate max-w-[200px]">{actionLabel}</span>
                    <span className="text-xs text-muted-foreground">
                      {last_action_user && `by ${last_action_user}`}
                      {date && ` • ${formatRelativeTime(date)}`}
                    </span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{actionLabel}</p>
                  {last_action_user && <p>By: {last_action_user}</p>}
                  {date && <p>{date.toLocaleDateString()} {date.toLocaleTimeString()}</p>}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )
        },
      },
      {
        id: "actions",
        cell: ({ row }) => {
          const business = row.original
          const isActive = business.id === activeBusinessId
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="h-8 w-8 p-0">
                  <span className="sr-only">Open menu</span>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {!isActive && (
                  <DropdownMenuItem onClick={() => handleSwitchBusiness(business.id)}>
                    <Check className="mr-2 h-4 w-4" />
                    Switch to this business
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => openDrawer(business, "details")}>
                  <Eye className="mr-2 h-4 w-4" />
                  Business details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openDrawer(business, "users")}>
                  <Users className="mr-2 h-4 w-4" />
                  View users
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openInviteDialog(business)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Invite user
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => openDrawer(business, "logs")}>
                  <Eye className="mr-2 h-4 w-4" />
                  View activity logs
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => openEditDrawer(business)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit business
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleUpdateOrder(business.id, "up")}>
                  <ArrowUp className="mr-2 h-4 w-4" />
                  Move up
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleUpdateOrder(business.id, "down")}>
                  <ArrowDown className="mr-2 h-4 w-4" />
                  Move down
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => openDeleteDialog(business)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete business
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )
        },
      },
    ],
    [activeBusinessId, router, openDrawer, openEditDrawer, openDeleteDialog, handleUpdateOrder]
  )

  const table = useReactTable({
    data: businesses,
    columns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
    },
  })

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Filter businesses..."
            value={searchValue}
            onChange={(event) => {
              setSearchValue(event.target.value)
              table.getColumn("name")?.setFilterValue(event.target.value)
            }}
            className="pl-9 pr-9"
          />
          {searchValue && (
            <button
              type="button"
              onClick={() => {
                setSearchValue("")
                table.getColumn("name")?.setFilterValue("")
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="size-4" />
              <span className="sr-only">Clear search</span>
            </button>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <Columns3 className="mr-2 h-4 w-4" />
              View
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {table
              .getAllColumns()
              .filter((column) => column.getCanHide())
              .map((column) => {
                return (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    className="capitalize"
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) =>
                      column.toggleVisibility(!!value)
                    }
                  >
                    {column.id.replace(/_/g, " ")}
                  </DropdownMenuCheckboxItem>
                )
              })}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setColumnFilters([])
            setSearchValue("")
            table.getColumn("name")?.setFilterValue("")
          }}
          disabled={!hasActiveFilters}
        >
          <RotateCcw className="mr-2 h-4 w-4" />
          Clear Filters
        </Button>

        <Button
          variant="outline"
          size="sm"
          onClick={() => table.resetRowSelection()}
          disabled={table.getSelectedRowModel().rows.length === 0}
        >
          <X className="mr-2 h-4 w-4" />
          Clear Selection
        </Button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted/50">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-48 text-center"
                >
                  {searchValue ? (
                    <div className="flex flex-col items-center justify-center gap-4">
                      <div className="flex size-16 items-center justify-center rounded-full bg-muted">
                        <Building2 className="size-8 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">No businesses match your search</p>
                        <p className="text-sm text-muted-foreground">Try adjusting your search terms.</p>
                      </div>
                      <Button variant="outline" onClick={() => {
                        setSearchValue("")
                        table.getColumn("name")?.setFilterValue("")
                      }}>
                        Clear Search
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center gap-4">
                      <div className="flex size-16 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/25">
                        <Building2 className="size-8 text-muted-foreground/50" />
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-lg font-semibold text-foreground">No businesses found</h3>
                        <p className="text-sm text-muted-foreground">Create your first business to get started.</p>
                      </div>
                      <Button onClick={() => setDrawerOpen(true)} className="mt-2">
                        <Plus className="mr-2 h-4 w-4" />
                        Add Business
                      </Button>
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
            value={table.getState().pagination.pageSize.toString()}
            onValueChange={(value) => table.setPageSize(Number(value))}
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
              {table.getState().pagination.pageIndex *
                table.getState().pagination.pageSize +
                1}
              -
              {Math.min(
                (table.getState().pagination.pageIndex + 1) *
                  table.getState().pagination.pageSize,
                table.getRowCount()
              )}
            </span>{" "}
            of <span className="text-foreground">{table.getRowCount()}</span>
          </p>
        </div>
        <div>
          <div className="flex items-center justify-center gap-2">
            <Button
              size="icon"
              variant="outline"
              className="size-8"
              onClick={() => table.firstPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <ChevronsLeft className="size-4" aria-hidden="true" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="size-8"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="size-8"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              className="size-8"
              onClick={() => table.lastPage()}
              disabled={!table.getCanNextPage()}
            >
              <ChevronsRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>

      <BusinessDetailsDrawer
        business={selectedBusiness}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        activeTab={drawerTab}
      />

      <EditBusinessDrawer
        business={editBusiness}
        open={editDrawerOpen}
        onOpenChange={setEditDrawerOpen}
        onSaved={() => router.refresh()}
      />

      <DeleteBusinessDialog
        business={deleteBusiness}
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        onDeleted={() => router.refresh()}
      />

      <BusinessInviteDialog
        open={inviteDialogOpen}
        onOpenChange={setInviteDialogOpen}
        businessId={inviteBusiness?.id || ""}
        businessName={inviteBusiness?.name || ""}
        currentUserRole="owner"
        onSuccess={() => router.refresh()}
      />

      <Dialog open={isSwitching}>
        <DialogContent className="sm:max-w-md" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              Switching business...
            </DialogTitle>
            <DialogDescription>
              Loading data for the selected business. Please wait.
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <Dialog open={activeBusinessWarningOpen} onOpenChange={setActiveBusinessWarningOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <AlertTriangle className="h-5 w-5" />
              Cannot Delete Active Business
            </DialogTitle>
            <DialogDescription className="pt-2">
              You cannot delete the currently active business. Please switch to another business first, then try deleting this one.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end">
            <Button onClick={() => setActiveBusinessWarningOpen(false)}>
              OK
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
