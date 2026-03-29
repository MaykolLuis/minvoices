"use client"

import * as React from "react"
import { useSearchParams, useRouter } from "next/navigation"
import {
  type ColumnDef,
  type ColumnFiltersState,
  type FilterFn,
  type SortingState,
  type PaginationState,
  type VisibilityState,
  type RowSelectionState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table"
import Link from "next/link"
import {
  MoreHorizontal,
  ChevronFirstIcon,
  ChevronLastIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  ListFilterIcon,
  Loader2,
  CircleXIcon,
  Columns3Icon,
  FilterIcon,
  RotateCcwIcon,
  FileText,
  Calendar,
  Eye,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Download,
  Send,
  Printer,
  RefreshCw,
  ArrowRightLeft,
  AlertTriangle,
  Clock,
  Wallet,
  SlidersHorizontal,
} from "lucide-react"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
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
import { cn } from "@/lib/utils"
import { ViewModeSwitcher, type ViewMode } from "@/components/ui/view-mode-switcher"
import { InvoiceGridView } from "@/components/invoices/invoice-grid-view"
import { DuplicateInvoiceDialog } from "@/components/ui/duplicate-invoice-dialog"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"
import { toast } from "sonner"
import { BulkDeleteInvoicesDialog } from "@/components/ui/bulk-delete-invoices-dialog"
import { BulkChangeStatusDialog } from "@/components/ui/bulk-change-status-dialog"
import { BulkExportInvoicesDialog } from "@/components/ui/bulk-export-invoices-dialog"
import { InvoicePdfDialog } from "@/components/ui/invoice-pdf-dialog"
import {
  InvoiceAdvancedFiltersSheet,
  type AdvancedFilters,
  ADVANCED_FILTER_KEYS,
  isEmptyFilters,
  countActiveFilters,
  getFilterChips,
} from "@/components/ui/invoice-advanced-filters-sheet"
import { SearchableSelect } from "@/components/ui/searchable-select"
import { useTablePreferences } from "@/hooks/use-table-preferences"

interface Invoice {
  id: string
  invoice_number: string
  client_name: string | null
  client_email: string | null
  client_id?: string | null
  total_amount: number
  currency_code: string
  status: string | null
  status_id: string | null
  due_date: string | null
  notes: string | null
  created_at: string
  updated_at: string
  business_id: string | null
  created_by: string | null
  created_by_name?: string | null
  created_by_email?: string | null
  created_by_thumbnail?: string | null
  status_name?: string | null
  status_color?: string | null
  client_thumbnail_path?: string | null
}

interface InvoiceStatus {
  id: string
  name: string
  color: string
  is_active: boolean
}

interface CreatorOption {
  id: string
  name: string
  email: string | null
}

// Filter function for multi-column search
const multiColumnFilterFn: FilterFn<Invoice> = (row, _columnId, filterValue) => {
  const content = `${row.original.invoice_number} ${row.original.client_name ?? ""} ${row.original.client_email ?? ""}`.toLowerCase()
  const query = (filterValue ?? "").toLowerCase().trim()
  return content.includes(query)
}

// Filter function for status
const statusFilterFn: FilterFn<Invoice> = (row, _columnId, filterValue: string[]) => {
  if (!filterValue?.length) return true
  const statusId = row.original.status_id || ""
  return filterValue.includes(statusId)
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
    minimumFractionDigits: 2,
  }).format(amount)
}

function formatDate(dateString: string | null) {
  if (!dateString) return "—"
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

const NON_OVERDUE_STATUSES = ["paid", "cancelled", "refunded", "draft"]

function isOverdue(dueDateStr: string | null, statusName?: string | null): boolean {
  if (!dueDateStr) return false
  if (statusName && NON_OVERDUE_STATUSES.includes(statusName.toLowerCase())) return false
  return new Date(dueDateStr) < new Date()
}

function isDueSoon(dueDateStr: string | null, statusName?: string | null): boolean {
  if (!dueDateStr) return false
  if (statusName && NON_OVERDUE_STATUSES.includes(statusName.toLowerCase())) return false
  const dueDate = new Date(dueDateStr)
  const today = new Date()
  const soon = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  return dueDate >= today && dueDate <= soon
}

function isUnpaid(statusName?: string | null): boolean {
  if (!statusName) return true
  return !NON_OVERDUE_STATUSES.includes(statusName.toLowerCase())
}

export default function InvoicesPage() {
  const id = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const router = useRouter()
  const searchParams = useSearchParams()
  const statusFromUrl = searchParams.get("status")
  const smartFilterFromUrl = searchParams.get("filter")
  const createdByFromUrl = searchParams.get("createdById")

  const [invoices, setInvoices] = React.useState<Invoice[]>([])
  const [invoiceStatuses, setInvoiceStatuses] = React.useState<InvoiceStatus[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [totalCount, setTotalCount] = React.useState(0)
  const [deleteInvoiceId, setDeleteInvoiceId] = React.useState<string | null>(null)
  const [selectedCondition, setSelectedCondition] = React.useState<string | null>(null)
  const [quickClientId, setQuickClientId] = React.useState<string>("__all__")
  const [quickCreatedById, setQuickCreatedById] = React.useState<string>("__all__")

  // View mode
  const [viewMode, setViewMode] = React.useState<ViewMode>("table")
  const handleViewModeChange = React.useCallback((mode: ViewMode) => {
    setViewMode(mode)
    fetch("/api/user-preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageKey: "invoices", viewMode: mode }),
    }).catch(() => {})
  }, [])

  // Advanced filters state (must be before fetchInvoices)
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = React.useState(false)
  const [advancedFilters, setAdvancedFilters] = React.useState<AdvancedFilters>({})
  const [filterClients, setFilterClients] = React.useState<{ id: string; name: string; email: string | null; company_name: string | null }[]>([])
  const [filterCreators, setFilterCreators] = React.useState<CreatorOption[]>([])
  const [filterCurrencies, setFilterCurrencies] = React.useState<{ code: string; name: string; symbol: string }[]>([])
  const [filterPaymentMethods, setFilterPaymentMethods] = React.useState<{ id: string; name: string }[]>([])
  const [filterProducts, setFilterProducts] = React.useState<{ id: string; name: string; sku: string | null; type: string }[]>([])

  // Table preferences (column visibility + page size persisted)
  const tablePrefs = useTablePreferences({ pageKey: "invoices", defaultPageSize: 10 })

  // TanStack Table state
  const [sorting, setSorting] = React.useState<SortingState>([{ id: "created_at", desc: true }])
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 10 })

  // Sync preferences into table state once loaded
  React.useEffect(() => {
    if (tablePrefs.loaded) {
      setColumnVisibility(tablePrefs.columnVisibility)
      setPagination(prev => ({ ...prev, pageSize: tablePrefs.pageSize }))
    }
  }, [tablePrefs.loaded, tablePrefs.columnVisibility, tablePrefs.pageSize])

  // Load saved view mode preference
  React.useEffect(() => {
    const loadPreferences = async () => {
      try {
        const res = await fetch("/api/user-preferences")
        if (res.ok) {
          const prefs = await res.json()
          const invoicesPref = prefs.find((p: any) => p.page_key === "invoices")
          if (invoicesPref?.view_mode) {
            setViewMode(invoicesPref.view_mode as ViewMode)
          }
        }
      } catch (err) {
        console.error("Failed to load preferences:", err)
      }
    }
    loadPreferences()
  }, [])

  // Apply status filter from URL on mount
  React.useEffect(() => {
    if (statusFromUrl) {
      setColumnFilters([{ id: "status_id", value: [statusFromUrl] }])
    }
  }, [statusFromUrl])

  // Apply smart filter from URL on mount
  React.useEffect(() => {
    if (smartFilterFromUrl) {
      setSelectedCondition(smartFilterFromUrl)
    }
  }, [smartFilterFromUrl])

  // Apply creator quick filter from URL on mount / URL change
  React.useEffect(() => {
    setQuickCreatedById(createdByFromUrl || "__all__")
  }, [createdByFromUrl])

  // Compute smart-filtered invoices (from URL param OR local condition filter)
  const activeCondition = selectedCondition || smartFilterFromUrl
  const displayInvoices = React.useMemo(() => {
    let filtered = invoices

    if (activeCondition) {
      switch (activeCondition) {
        case "overdue":
          filtered = filtered.filter(inv => isOverdue(inv.due_date, inv.status_name))
          break
        case "due_soon":
          filtered = filtered.filter(inv => isDueSoon(inv.due_date, inv.status_name))
          break
        case "unpaid":
          filtered = filtered.filter(inv => isUnpaid(inv.status_name))
          break
      }
    }

    if (quickClientId !== "__all__") {
      filtered = filtered.filter(inv => inv.client_id === quickClientId)
    }

    if (quickCreatedById !== "__all__") {
      filtered = filtered.filter(inv => inv.created_by === quickCreatedById)
    }

    return filtered
  }, [invoices, activeCondition, quickClientId, quickCreatedById])

  // Fetch invoice statuses for filter
  React.useEffect(() => {
    fetch("/api/invoice-status")
      .then(res => {
        if (res.ok) return res.json()
        return []
      })
      .then(data => {
        const statuses = Array.isArray(data) ? data : []
        setInvoiceStatuses(statuses.filter((s: InvoiceStatus) => s.is_active))
      })
      .catch(err => console.error("Failed to fetch invoice statuses:", err))
  }, [])

  // Fetch invoices
  const fetchInvoices = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams({ pageSize: "1000" })
      // Append advanced filters
      if (advancedFilters.createdFrom) params.set("createdFrom", advancedFilters.createdFrom)
      if (advancedFilters.createdTo) params.set("createdTo", advancedFilters.createdTo)
      if (advancedFilters.dueFrom) params.set("dueFrom", advancedFilters.dueFrom)
      if (advancedFilters.dueTo) params.set("dueTo", advancedFilters.dueTo)
      if (advancedFilters.year) params.set("year", advancedFilters.year)
      if (advancedFilters.amountMin) params.set("amountMin", advancedFilters.amountMin)
      if (advancedFilters.amountMax) params.set("amountMax", advancedFilters.amountMax)
      if (advancedFilters.currencyCode) params.set("currencyCode", advancedFilters.currencyCode)
      if (advancedFilters.statusId) params.set("statusId", advancedFilters.statusId)
      if (advancedFilters.paymentMethodId) params.set("paymentMethodId", advancedFilters.paymentMethodId)
      if (advancedFilters.clientId) params.set("clientId", advancedFilters.clientId)
      if (advancedFilters.createdById) params.set("createdById", advancedFilters.createdById)
      if (advancedFilters.discountMin) params.set("discountMin", advancedFilters.discountMin)
      if (advancedFilters.discountMax) params.set("discountMax", advancedFilters.discountMax)
      if (advancedFilters.productId) params.set("productId", advancedFilters.productId)
      if (advancedFilters.productType) params.set("productType", advancedFilters.productType)

      const response = await fetch(`/api/invoices?${params.toString()}`)
      if (response.ok) {
        const data = await response.json()
        setInvoices(data.invoices || [])
        setTotalCount(data.total || 0)
      }
    } catch (error) {
      console.error("Error fetching invoices:", error)
    } finally {
      setIsLoading(false)
    }
  }, [advancedFilters])

  React.useEffect(() => {
    fetchInvoices()
  }, [fetchInvoices])

  // Status change dialog state
  const [statusChangeInvoice, setStatusChangeInvoice] = React.useState<Invoice | null>(null)
  const [selectedNewStatusId, setSelectedNewStatusId] = React.useState<string>("")
  const [isChangingStatus, setIsChangingStatus] = React.useState(false)
  const [restockOnRefund, setRestockOnRefund] = React.useState(false)

  // Duplicate dialog state
  const [duplicateInvoice, setDuplicateInvoice] = React.useState<Invoice | null>(null)

  // Preview drawer state
  const [previewInvoiceId, setPreviewInvoiceId] = React.useState<string | null>(null)

  // PDF / Print dialog state
  const [pdfPrintInvoiceId, setPdfPrintInvoiceId] = React.useState<string | null>(null)
  const [pdfPrintMode, setPdfPrintMode] = React.useState<"pdf" | "print">("pdf")


  // User role (for permission checks)
  const [userRole, setUserRole] = React.useState<string>("employee")
  React.useEffect(() => {
    fetch("/api/auth/me")
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (data?.role) setUserRole(data.role) })
      .catch(() => {})
  }, [])

  // Fetch filter option data (clients, currencies, payment methods, products)
  React.useEffect(() => {
    Promise.all([
      fetch("/api/clients?limit=500").then(r => r.json()).catch(() => ({ clients: [] })),
      fetch("/api/users").then(r => r.json()).catch(() => ({ users: [] })),
      fetch("/api/currencies").then(r => r.json()).catch(() => []),
      fetch("/api/payment-methods").then(r => r.json()).catch(() => []),
      fetch("/api/products?limit=500").then(r => r.json()).catch(() => ({ products: [] })),
    ]).then(([clientsData, usersData, currData, pmData, prodData]) => {
      setFilterClients(Array.isArray(clientsData?.clients) ? clientsData.clients : Array.isArray(clientsData) ? clientsData : [])
      setFilterCreators(Array.isArray(usersData?.users) ? usersData.users : Array.isArray(usersData) ? usersData : [])
      setFilterCurrencies(Array.isArray(currData) ? currData : [])
      setFilterPaymentMethods(Array.isArray(pmData) ? pmData : [])
      setFilterProducts(Array.isArray(prodData?.products) ? prodData.products : Array.isArray(prodData) ? prodData : [])
    })
  }, [])

  // Bulk action dialog state
  const [bulkDeleteOpen, setBulkDeleteOpen] = React.useState(false)
  const [bulkChangeStatusOpen, setBulkChangeStatusOpen] = React.useState(false)
  const [bulkExportOpen, setBulkExportOpen] = React.useState(false)

  // Action handlers
  const handleDuplicate = (invoice: Invoice) => {
    setDuplicateInvoice(invoice)
  }

  const confirmDuplicate = async () => {
    if (!duplicateInvoice) return
    try {
      const res = await fetch(`/api/invoices/${duplicateInvoice.id}`)
      if (!res.ok) return
      const data = await res.json()
      const inv = data.invoice
      const invItems = data.items || []

      const createRes = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoice_number: `${inv.invoice_number}-COPY`,
          client_name: inv.client_name,
          client_email: inv.client_email,
          client_id: inv.client_id,
          client_address: inv.client_address,
          total_amount: inv.total_amount,
          currency_code: inv.currency_code,
          status_id: inv.status_id,
          due_date: inv.due_date,
          notes: inv.notes,
          payment_method_id: inv.payment_method_id,
          tax_rate_id: inv.tax_rate_id,
          tax_rate: inv.tax_rate,
          discount: inv.discount,
          items: invItems.map((item: any) => ({
            description: item.description,
            quantity: item.quantity,
            unit_price: item.unit_price,
            total: item.total,
          })),
        }),
      })
      if (createRes.ok) {
        fetchInvoices()
        toast.success("Invoice duplicated", { description: `Copy of ${duplicateInvoice.invoice_number} created.` })
      }
    } catch (error) {
      console.error("Error duplicating invoice:", error)
      toast.error("Failed to duplicate invoice")
    }
  }

  const handleChangeStatus = (invoice: Invoice) => {
    setStatusChangeInvoice(invoice)
    setSelectedNewStatusId(invoice.status_id || "")
  }

  const confirmChangeStatus = async () => {
    if (!statusChangeInvoice || !selectedNewStatusId) return
    setIsChangingStatus(true)
    try {
      const res = await fetch(`/api/invoices/${statusChangeInvoice.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status_id: selectedNewStatusId, ...(restockOnRefund ? { restock: true } : {}) }),
      })
      if (res.ok) {
        const data = await res.json()
        fetchInvoices()

        // Show stock feedback if there were stock changes
        const newStatusName = data.invoice?.status_name || "Updated"
        if (data.stockChanges && data.stockChanges.length > 0) {
          const lines = data.stockChanges.map((sc: any) =>
            sc.direction === "decreased"
              ? `Stock adjusted: -${sc.quantity} ${sc.product_name}`
              : `Stock restored: +${sc.quantity} ${sc.product_name}`
          ).join("\n")
          toast.success(`Status: ${newStatusName}`, { description: `Invoice ${statusChangeInvoice.invoice_number} updated.\n${lines}` })
        } else {
          toast.success(`Status: ${newStatusName}`, { description: `Invoice ${statusChangeInvoice.invoice_number} updated.` })
        }
      }
    } catch (error) {
      console.error("Error changing status:", error)
    } finally {
      setIsChangingStatus(false)
      setStatusChangeInvoice(null)
      setRestockOnRefund(false)
    }
  }

  const handleDownloadPdf = (invoice: Invoice) => {
    setPdfPrintMode("pdf")
    setPdfPrintInvoiceId(invoice.id)
  }

  const handlePrint = (invoice: Invoice) => {
    setPdfPrintMode("print")
    setPdfPrintInvoiceId(invoice.id)
  }

  const handleSendEmail = (invoice: Invoice) => {
    // TODO: Implement email sending
    alert(`Send ${invoice.invoice_number} by email to ${invoice.client_email || "client"} — Email sending will be implemented soon.`)
  }

  // TanStack Table columns
  const columns = React.useMemo<ColumnDef<Invoice>[]>(
    () => [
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
          <div onClick={(e) => e.stopPropagation()}>
            <Checkbox
              aria-label="Select row"
              checked={row.getIsSelected()}
              onCheckedChange={(value) => row.toggleSelected(!!value)}
            />
          </div>
        ),
      },
      {
        accessorKey: "invoice_number",
        header: "Invoice Number",
        filterFn: multiColumnFilterFn,
        enableHiding: false,
        size: 160,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <FileText className="size-4 text-muted-foreground shrink-0" />
            <button
              type="button"
              className="font-medium text-foreground hover:underline cursor-pointer bg-transparent border-none p-0 text-left"
              onClick={(e) => {
                e.stopPropagation()
                setPreviewInvoiceId(row.original.id)
              }}
            >
              {row.getValue("invoice_number")}
            </button>
          </div>
        ),
      },
      {
        accessorKey: "client_name",
        header: "Client",
        size: 200,
        cell: ({ row }) => {
          const name = row.original.client_name || "—"
          const email = row.original.client_email
          const thumbnail = row.original.client_thumbnail_path
          const initials = name
            .split(" ")
            .map((n) => n[0])
            .join("")
            .toUpperCase()
            .slice(0, 2)
          return (
            <div className="flex items-center gap-3">
              {thumbnail ? (
                <img
                  src={thumbnail}
                  alt={name}
                  className="size-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-medium shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-medium text-sm truncate">{name}</p>
                {email && (
                  <p className="text-xs text-muted-foreground truncate">{email}</p>
                )}
              </div>
            </div>
          )
        },
      },
      {
        accessorKey: "total_amount",
        header: "Amount",
        size: 130,
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {formatCurrency(row.original.total_amount, row.original.currency_code)}
          </span>
        ),
      },
      {
        id: "status_id",
        accessorFn: (row) => row.status_id || "",
        header: "Status",
        filterFn: statusFilterFn,
        size: 140,
        cell: ({ row }) => {
          const statusName = row.original.status_name || row.original.status || "Unknown"
          const statusColor = row.original.status_color || "#6B7280"
          return (
            <div className="flex items-center gap-2">
              <span
                className="size-2.5 rounded-full shrink-0"
                style={{ backgroundColor: statusColor }}
              />
              <span className="text-sm capitalize">{statusName}</span>
            </div>
          )
        },
      },
      {
        accessorKey: "due_date",
        header: "Due Date",
        size: 120,
        cell: ({ row }) => {
          const dueDate = row.original.due_date
          const statusName = row.original.status_name
          const overdue = isOverdue(dueDate, statusName)
          const dueSoon = !overdue && isDueSoon(dueDate, statusName)

          if (overdue) {
            return (
              <TooltipProvider delayDuration={0}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex items-center gap-1.5 text-sm text-destructive font-medium cursor-default">
                      <AlertTriangle className="size-3.5 shrink-0" />
                      {formatDate(dueDate)}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    <p>This invoice is overdue</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )
          }

          if (dueSoon) {
            return (
              <TooltipProvider delayDuration={0}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex items-center gap-1.5 text-sm text-amber-600 dark:text-amber-400 font-medium cursor-default">
                      <Clock className="size-3.5 shrink-0" />
                      {formatDate(dueDate)}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    <p>Due within the next 7 days</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )
          }

          return (
            <span className="text-sm">
              {formatDate(dueDate)}
            </span>
          )
        },
      },
      {
        accessorKey: "created_at",
        header: "Created",
        size: 120,
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {formatDate(row.getValue("created_at"))}
          </span>
        ),
      },
      {
        accessorKey: "created_by_name",
        header: "By",
        size: 200,
        cell: ({ row }) => {
          const name = row.original.created_by_name
          const email = row.original.created_by_email
          const thumbnail = row.original.created_by_thumbnail
          if (!name) return <span className="text-sm text-muted-foreground">—</span>
          const initials = name
            .split(" ")
            .map((n: string) => n[0])
            .join("")
            .toUpperCase()
            .slice(0, 2)
          return (
            <div className="flex items-center gap-3">
              {thumbnail ? (
                <img
                  src={thumbnail}
                  alt={name}
                  className="size-8 rounded-full object-cover shrink-0"
                />
              ) : (
                <div className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-medium shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-medium text-sm truncate">{name}</p>
                {email && (
                  <p className="text-xs text-muted-foreground truncate">{email}</p>
                )}
              </div>
            </div>
          )
        },
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        enableHiding: false,
        size: 60,
        cell: ({ row }) => {
          const invoice = row.original
          return (
            <div onClick={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8">
                  <MoreHorizontal className="size-4" />
                  <span className="sr-only">Actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem asChild>
                  <Link href={`/invoices/${invoice.id}`}>
                    <Eye className="mr-2 size-4" />
                    View invoice
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={`/invoices/${invoice.id}/edit`}>
                    <Pencil className="mr-2 size-4" />
                    Edit invoice
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleDuplicate(invoice)}>
                  <Copy className="mr-2 size-4" />
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleChangeStatus(invoice)}>
                  <ArrowRightLeft className="mr-2 size-4" />
                  Change status
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => handleDownloadPdf(invoice)}>
                  <Download className="mr-2 size-4" />
                  Download PDF
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handlePrint(invoice)}>
                  <Printer className="mr-2 size-4" />
                  Print
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleSendEmail(invoice)}>
                  <Send className="mr-2 size-4" />
                  Send by email
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() => setDeleteInvoiceId(invoice.id)}
                >
                  <Trash2 className="mr-2 size-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            </div>
          )
        },
      },
    ],
    []
  )

  // TanStack Table instance
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})

  const table = useReactTable({
    data: displayInvoices,
    columns,
    state: { sorting, columnFilters, columnVisibility, rowSelection, pagination },
    getRowId: (row) => row.id,
    enableSortingRemoval: false,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === "function" ? updater(columnVisibility) : updater
      setColumnVisibility(next)
      tablePrefs.onColumnVisibilityChange(next)
    },
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  // Derive selectedIds Set from rowSelection for grid view sync
  const selectedInvoiceIds = React.useMemo(() => {
    return new Set(Object.keys(rowSelection).filter(k => rowSelection[k]))
  }, [rowSelection])

  const handleGridSelectionChange = React.useCallback((ids: Set<string>) => {
    const next: Record<string, boolean> = {}
    ids.forEach(id => { next[id] = true })
    setRowSelection(next)
  }, [])

  // Compute unique years from loaded invoices for dynamic year filter
  const invoiceYears = React.useMemo(() => {
    const years = new Set<string>()
    for (const inv of invoices) {
      if (inv.created_at) {
        const y = new Date(inv.created_at).getFullYear()
        if (!isNaN(y)) years.add(String(y))
      }
    }
    return Array.from(years)
  }, [invoices])

  const searchValue = (table.getColumn("invoice_number")?.getFilterValue() as string) ?? ""
  const selectedStatuses = (table.getColumn("status_id")?.getFilterValue() as string[]) ?? []
  const hasActiveFilters = columnFilters.length > 0 || !!activeCondition || !isEmptyFilters(advancedFilters) || quickClientId !== "__all__" || quickCreatedById !== "__all__"
  const advancedFilterCount = countActiveFilters(advancedFilters)
  const advancedChips = getFilterChips(advancedFilters, {
    clients: filterClients,
    creators: filterCreators,
    statuses: invoiceStatuses,
    currencies: filterCurrencies,
    paymentMethods: filterPaymentMethods,
    products: filterProducts,
  })

  const clientFilterOptions = React.useMemo(
    () => [
      { value: "__all__", label: "All clients" },
      ...filterClients.map((client) => ({
        value: client.id,
        label: client.name,
      })),
    ],
    [filterClients],
  )

  const creatorFilterOptions = React.useMemo(
    () => [
      { value: "__all__", label: "All users" },
      ...filterCreators.map((creator) => ({
        value: creator.id,
        label: creator.name,
      })),
    ],
    [filterCreators],
  )

  // Condition label for display
  const conditionLabel = activeCondition === "overdue" ? "Overdue" : activeCondition === "due_soon" ? "Due Soon" : activeCondition === "unpaid" ? "Unpaid" : null

  const handleConditionChange = (condition: string) => {
    setSelectedCondition(prev => prev === condition ? null : condition)
  }

  const handleStatusChange = (checked: boolean, value: string) => {
    const current = (table.getColumn("status_id")?.getFilterValue() as string[]) ?? []
    const next = checked ? [...current, value] : current.filter((item) => item !== value)
    table.getColumn("status_id")?.setFilterValue(next.length ? next : undefined)
  }

  const handleClearFilters = () => {
    setColumnFilters([])
    setSelectedCondition(null)
    if (Object.keys(advancedFilters).length > 0) setAdvancedFilters({})
    setQuickClientId("__all__")
    setQuickCreatedById("__all__")
    table.getColumn("invoice_number")?.setFilterValue("")
    table.getColumn("status_id")?.setFilterValue(undefined)
    if (inputRef.current) {
      inputRef.current.value = ""
      inputRef.current.focus()
    }
    // Clear URL params (including smart filter) without navigation refresh
    if (typeof window !== "undefined") {
      window.history.replaceState({}, "", "/invoices")
    }
  }

  const handleRemoveAdvancedChip = (key: keyof AdvancedFilters) => {
    // Some chips represent paired keys (e.g. createdFrom+createdTo)
    const paired: Record<string, (keyof AdvancedFilters)[]> = {
      createdFrom: ["createdFrom", "createdTo"],
      dueFrom: ["dueFrom", "dueTo"],
      amountMin: ["amountMin", "amountMax"],
      discountMin: ["discountMin", "discountMax"],
    }
    const keysToRemove = paired[key] || [key]
    const next = { ...advancedFilters }
    for (const k of keysToRemove) delete next[k]
    setAdvancedFilters(next)
  }

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Platform" },
            { label: "Invoices" },
          ]}
        />
        <PageLoader message="Loading invoices..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Platform" },
          { label: "Invoices" },
        ]}
      />

      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Invoices</h1>
            <p className="text-sm text-muted-foreground">
              Browse and manage your invoices. {totalCount > 0 ? `Showing ${totalCount} invoice${totalCount !== 1 ? "s" : ""}.` : "No invoices yet."}
            </p>
          </div>
          <Button asChild>
            <Link href="/invoices/new">
              <Plus className="size-4 mr-2" />
              New Invoice
            </Link>
          </Button>
        </div>

        <div className="space-y-4">
          {/* Filters and View Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* Search */}
              <div className="relative">
                <Input
                  ref={inputRef}
                  value={searchValue}
                  onChange={(event) => table.getColumn("invoice_number")?.setFilterValue(event.target.value)}
                  placeholder="Search invoices..."
                  className={cn("peer min-w-60 ps-9", Boolean(table.getColumn("invoice_number")?.getFilterValue()) && "pe-9")}
                />
                <div className="pointer-events-none absolute inset-y-0 start-0 flex items-center justify-center ps-3 text-muted-foreground/80 peer-disabled:opacity-50">
                  <ListFilterIcon aria-hidden="true" size={16} />
                </div>
                {Boolean(table.getColumn("invoice_number")?.getFilterValue()) && (
                  <button
                    aria-label="Clear filter"
                    className="absolute inset-y-0 end-0 flex h-full w-9 items-center justify-center rounded-e-md text-muted-foreground/80 outline-none transition-[color,box-shadow] hover:text-foreground focus:z-10 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    onClick={() => { table.getColumn("invoice_number")?.setFilterValue(""); inputRef.current?.focus() }}
                    type="button"
                  >
                    <CircleXIcon aria-hidden="true" size={16} />
                  </button>
                )}
              </div>

              {/* Condition Filter (Overdue, Due Soon, Unpaid) */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn(activeCondition && "border-primary/50 bg-primary/5")}>
                    <AlertTriangle aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                    {conditionLabel || "Condition"}
                    {activeCondition && (
                      <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                        1
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-auto min-w-52 p-3">
                  <div className="space-y-3">
                    <div className="font-medium text-muted-foreground text-xs">Filter by condition</div>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={activeCondition === "overdue"}
                          id={`${id}-cond-overdue`}
                          onCheckedChange={() => handleConditionChange("overdue")}
                        />
                        <Label className="flex grow items-center gap-2 font-normal" htmlFor={`${id}-cond-overdue`}>
                          <AlertTriangle className="size-3.5 text-destructive" />
                          Overdue
                        </Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={activeCondition === "due_soon"}
                          id={`${id}-cond-due-soon`}
                          onCheckedChange={() => handleConditionChange("due_soon")}
                        />
                        <Label className="flex grow items-center gap-2 font-normal" htmlFor={`${id}-cond-due-soon`}>
                          <Clock className="size-3.5 text-amber-500" />
                          Due Soon
                        </Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          checked={activeCondition === "unpaid"}
                          id={`${id}-cond-unpaid`}
                          onCheckedChange={() => handleConditionChange("unpaid")}
                        />
                        <Label className="flex grow items-center gap-2 font-normal" htmlFor={`${id}-cond-unpaid`}>
                          <Wallet className="size-3.5 text-blue-500" />
                          Unpaid
                        </Label>
                      </div>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>

              {/* Status Filter */}
              {invoiceStatuses.length > 0 && (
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
                  <PopoverContent align="start" className="w-auto min-w-44 p-3">
                    <div className="space-y-3">
                      <div className="font-medium text-muted-foreground text-xs">Filter by status</div>
                      <div className="space-y-3">
                        {invoiceStatuses.map((status, i) => (
                          <div className="flex items-center gap-2" key={status.id}>
                            <Checkbox
                              checked={selectedStatuses.includes(status.id)}
                              id={`${id}-status-${i}`}
                              onCheckedChange={(checked: boolean) => handleStatusChange(checked, status.id)}
                            />
                            <Label className="flex grow items-center gap-2 font-normal" htmlFor={`${id}-status-${i}`}>
                              <span
                                className="size-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: status.color }}
                              />
                              {status.name}
                            </Label>
                          </div>
                        ))}
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
              )}

              <SearchableSelect
                options={clientFilterOptions}
                value={quickClientId}
                onValueChange={(value) => setQuickClientId(value || "__all__")}
                placeholder="All clients"
                searchPlaceholder="Search clients..."
                emptyMessage="No clients found."
                className="w-[180px]"
              />

              <SearchableSelect
                options={creatorFilterOptions}
                value={quickCreatedById}
                onValueChange={(value) => setQuickCreatedById(value || "__all__")}
                placeholder="All users"
                searchPlaceholder="Search users..."
                emptyMessage="No users found."
                className="w-[180px]"
              />

              {/* Advanced Filters */}
              <Button
                variant="outline"
                onClick={() => setAdvancedFiltersOpen(true)}
                className={cn(advancedFilterCount > 0 && "border-primary/50 bg-primary/5")}
              >
                <SlidersHorizontal aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                Advanced
                {advancedFilterCount > 0 && (
                  <span className="-me-1 inline-flex h-5 max-h-full items-center rounded border bg-background px-1 font-[inherit] font-medium text-[0.625rem] text-muted-foreground/70">
                    {advancedFilterCount}
                  </span>
                )}
              </Button>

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
                  {table.getAllColumns().filter((column) => column.getCanHide()).map((column) => (
                    <DropdownMenuCheckboxItem
                      checked={column.getIsVisible()}
                      className="capitalize"
                      key={column.id}
                      onCheckedChange={(value) => column.toggleVisibility(!!value)}
                      onSelect={(event) => event.preventDefault()}
                    >
                      {column.id.replace(/_/g, " ")}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Clear Filters */}
              <Button
                variant="outline"
                onClick={handleClearFilters}
                disabled={!hasActiveFilters}
              >
                <RotateCcwIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                Clear Filters
              </Button>

              {/* Clear Selection */}
              <Button
                variant="outline"
                onClick={() => table.resetRowSelection()}
                disabled={table.getSelectedRowModel().rows.length === 0}
              >
                <CircleXIcon aria-hidden="true" className="-ms-1 opacity-60" size={16} />
                Clear Selection
              </Button>
            </div>

            {/* View Switcher - right aligned */}
            <div className="ml-auto">
              <ViewModeSwitcher
                value={viewMode}
                onValueChange={handleViewModeChange}
                modes={["table", "grid"]}
              />
            </div>
          </div>

          {/* Advanced Filter Chips */}
          {advancedChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {advancedChips.map((chip) => (
                <Badge
                  key={chip.key}
                  variant="secondary"
                  className="gap-1 pr-1 text-xs font-normal"
                >
                  {chip.label}
                  <button
                    type="button"
                    onClick={() => handleRemoveAdvancedChip(chip.key)}
                    className="ml-0.5 rounded-full p-0.5 hover:bg-muted-foreground/20"
                  >
                    <CircleXIcon className="size-3" />
                  </button>
                </Badge>
              ))}
              <button
                type="button"
                onClick={() => setAdvancedFilters({})}
                className="text-xs text-muted-foreground hover:text-foreground underline"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Table View */}
          {viewMode === "table" && (
            <>
              <div className="overflow-hidden rounded-lg border bg-background pb-16">
                <Table>
                  <TableHeader>
                    {table.getHeaderGroups().map((headerGroup) => (
                      <TableRow key={headerGroup.id} className="hover:bg-transparent">
                        {headerGroup.headers.map((header) => (
                          <TableHead
                            key={header.id}
                            style={{ width: `${header.getSize()}px` }}
                            className="h-11"
                          >
                            {header.isPlaceholder ? null : header.column.getCanSort() ? (
                              <button
                                className="flex items-center gap-2 -m-2 p-2 hover:bg-accent rounded-md transition-colors"
                                onClick={header.column.getToggleSortingHandler()}
                                type="button"
                              >
                                {flexRender(header.column.columnDef.header, header.getContext())}
                                {{
                                  asc: <ChevronUpIcon className="shrink-0 opacity-60" size={16} />,
                                  desc: <ChevronDownIcon className="shrink-0 opacity-60" size={16} />,
                                }[header.column.getIsSorted() as string] ?? null}
                              </button>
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
                        <TableRow
                          key={row.id}
                          data-state={row.getIsSelected() && "selected"}
                          className="cursor-pointer"
                          onClick={() => row.toggleSelected(!row.getIsSelected())}
                        >
                          {row.getVisibleCells().map((cell) => (
                            <TableCell key={cell.id}>
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={columns.length} className="h-48 text-center">
                          <div className="flex flex-col items-center gap-2">
                            <FileText className="size-10 text-muted-foreground/30" />
                            <p className="text-muted-foreground">
                              {hasActiveFilters ? "No invoices match your filters." : "No invoices yet."}
                            </p>
                            {hasActiveFilters && (
                              <Button variant="outline" size="sm" onClick={handleClearFilters}>
                                Clear Filters
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* Sticky footer bar for table view */}
              <div className="fixed bottom-0 right-0 z-40 flex items-center justify-between px-6 py-3 border-t bg-background/95 backdrop-blur-sm shadow-[0_-2px_10px_rgba(0,0,0,0.05)]" style={{ left: 'var(--sidebar-width, 16rem)' }}>
                <div className="flex items-center gap-3">
                  <p className="text-xs text-muted-foreground">
                    {table.getRowCount()} invoice{table.getRowCount() !== 1 ? "s" : ""}
                    {table.getPageCount() > 1 && <> · Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}</>}
                  </p>
                  {table.getPageCount() > 1 && (
                    <div className="flex items-center gap-1">
                      <Button variant="outline" size="icon" className="size-7" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
                        <ChevronLeftIcon className="size-3.5" />
                      </Button>
                      {Array.from({ length: Math.min(table.getPageCount(), 7) }, (_, i) => {
                        const currentPage = table.getState().pagination.pageIndex + 1
                        const tp = table.getPageCount()
                        let pageNum: number
                        if (tp <= 7) {
                          pageNum = i + 1
                        } else if (currentPage <= 4) {
                          pageNum = i + 1
                        } else if (currentPage >= tp - 3) {
                          pageNum = tp - 6 + i
                        } else {
                          pageNum = currentPage - 3 + i
                        }
                        return (
                          <Button
                            key={pageNum}
                            variant={pageNum === currentPage ? "default" : "outline"}
                            size="icon"
                            className="size-7 text-xs"
                            onClick={() => table.setPageIndex(pageNum - 1)}
                          >
                            {pageNum}
                          </Button>
                        )
                      })}
                      <Button variant="outline" size="icon" className="size-7" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
                        <ChevronRightIcon className="size-3.5" />
                      </Button>
                    </div>
                  )}
                </div>

                {/* Right: selection + bulk actions */}
                <div className="flex items-center gap-3">
                  {table.getSelectedRowModel().rows.length > 0 && (
                    <>
                      <div className="flex items-center gap-1.5">
                        <FileText className="size-3.5 text-muted-foreground" />
                        <span className="text-sm font-medium">{table.getSelectedRowModel().rows.length} selected</span>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => table.resetRowSelection()} className="h-7 gap-1 text-xs">
                        Clear
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setBulkChangeStatusOpen(true)} className="gap-1.5">
                        <ArrowRightLeft className="size-3.5" />
                        Change Status
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setBulkExportOpen(true)} className="gap-1.5">
                        <Download className="size-3.5" />
                        Export
                      </Button>
                      {(userRole === "owner" || userRole === "admin") && (
                        <Button size="sm" variant="outline" className="gap-1.5 text-destructive hover:text-destructive" onClick={() => setBulkDeleteOpen(true)}>
                          <Trash2 className="size-3.5" />
                          Delete
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Grid View */}
          {viewMode === "grid" && (
            <InvoiceGridView
              invoices={table.getFilteredRowModel().rows.map(r => r.original)}
              onPreview={(id) => setPreviewInvoiceId(id)}
              onDuplicate={handleDuplicate}
              onChangeStatus={handleChangeStatus}
              onDownloadPdf={handleDownloadPdf}
              onPrint={handlePrint}
              onSendEmail={handleSendEmail}
              onDelete={(id) => setDeleteInvoiceId(id)}
              selectedIds={selectedInvoiceIds}
              onSelectionChange={handleGridSelectionChange}
              onBulkChangeStatus={() => setBulkChangeStatusOpen(true)}
              onBulkExport={() => setBulkExportOpen(true)}
              onBulkDelete={() => setBulkDeleteOpen(true)}
              canDelete={userRole === "owner" || userRole === "admin"}
            />
          )}
        </div>
      </section>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteInvoiceId} onOpenChange={(open) => !open && setDeleteInvoiceId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Invoice</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this invoice? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="px-4 bg-destructive hover:bg-destructive/90"
              onClick={async () => {
                if (!deleteInvoiceId) return
                try {
                  const response = await fetch(`/api/invoices/${deleteInvoiceId}`, { method: "DELETE" })
                  if (response.ok) {
                    setInvoices(prev => prev.filter(inv => inv.id !== deleteInvoiceId))
                    setTotalCount(prev => prev - 1)
                    toast.success("Invoice deleted")
                  } else {
                    toast.error("Failed to delete invoice")
                  }
                } catch (error) {
                  console.error("Error deleting invoice:", error)
                  toast.error("Failed to delete invoice")
                } finally {
                  setDeleteInvoiceId(null)
                }
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Change Status Dialog */}
      <AlertDialog open={!!statusChangeInvoice} onOpenChange={(open) => !open && setStatusChangeInvoice(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change Invoice Status</AlertDialogTitle>
            <AlertDialogDescription>
              Select a new status for invoice <span className="font-medium">{statusChangeInvoice?.invoice_number}</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4 space-y-4">
            <Select value={selectedNewStatusId} onValueChange={(val) => { setSelectedNewStatusId(val); setRestockOnRefund(false) }}>
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {invoiceStatuses.map(status => (
                  <SelectItem key={status.id} value={status.id}>
                    <div className="flex items-center gap-2">
                      <div className="size-2 rounded-full" style={{ backgroundColor: status.color }} />
                      {status.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(() => {
              const selectedStatus = invoiceStatuses.find(s => s.id === selectedNewStatusId)
              if (selectedStatus && selectedStatus.name.toLowerCase() === "refunded") {
                return (
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="restock-checkbox"
                      checked={restockOnRefund}
                      onCheckedChange={(checked) => setRestockOnRefund(!!checked)}
                    />
                    <Label htmlFor="restock-checkbox" className="text-sm cursor-pointer">
                      Restock items back to inventory
                    </Label>
                  </div>
                )
              }
              return null
            })()}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
            className="px-4"
              onClick={confirmChangeStatus}
              disabled={isChangingStatus || !selectedNewStatusId || selectedNewStatusId === statusChangeInvoice?.status_id}
            >
              {isChangingStatus ? "Updating..." : "Update Status"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Duplicate Confirmation Dialog */}
      <DuplicateInvoiceDialog
        open={!!duplicateInvoice}
        onOpenChange={(open) => !open && setDuplicateInvoice(null)}
        invoiceNumber={duplicateInvoice?.invoice_number || ""}
        onConfirm={confirmDuplicate}
      />

      {/* Invoice Preview Drawer */}
      <InvoicePreviewDrawer
        open={!!previewInvoiceId}
        onOpenChange={(open) => !open && setPreviewInvoiceId(null)}
        invoiceId={previewInvoiceId}
        onEdit={(id) => router.push(`/invoices/${id}/edit`)}
        onDownloadPdf={(id) => {
          setPdfPrintMode("pdf")
          setPdfPrintInvoiceId(id)
        }}
        onPrint={(id) => {
          setPdfPrintMode("print")
          setPdfPrintInvoiceId(id)
        }}
      />


      {/* Bulk Delete Dialog */}
      <BulkDeleteInvoicesDialog
        open={bulkDeleteOpen}
        onOpenChange={(open) => {
          setBulkDeleteOpen(open)
          if (!open) { fetchInvoices(); table.resetRowSelection() }
        }}
        invoiceNumbers={table.getSelectedRowModel().rows.map(r => r.original.invoice_number)}
        onConfirm={async () => {
          const ids = table.getSelectedRowModel().rows.map(r => r.original.id)
          const res = await fetch("/api/invoices/bulk", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "delete", invoiceIds: ids }),
          })
          return res.json()
        }}
      />

      {/* Bulk Change Status Dialog */}
      <BulkChangeStatusDialog
        open={bulkChangeStatusOpen}
        onOpenChange={(open) => {
          setBulkChangeStatusOpen(open)
          if (!open) { fetchInvoices(); table.resetRowSelection() }
        }}
        invoiceCount={table.getSelectedRowModel().rows.length}
        statuses={invoiceStatuses}
        onConfirm={async (statusId, restock) => {
          const ids = table.getSelectedRowModel().rows.map(r => r.original.id)
          const res = await fetch("/api/invoices/bulk", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "change_status", invoiceIds: ids, statusId, restock }),
          })
          return res.json()
        }}
      />

      {/* Bulk Export Dialog */}
      <BulkExportInvoicesDialog
        open={bulkExportOpen}
        onOpenChange={setBulkExportOpen}
        invoiceIds={table.getSelectedRowModel().rows.map(r => r.original.id)}
        invoiceCount={table.getSelectedRowModel().rows.length}
        onExport={async (ids) => {
          const res = await fetch("/api/invoices/bulk", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "export", invoiceIds: ids }),
          })
          return res.json()
        }}
      />

      {/* PDF / Print Dialog */}
      <InvoicePdfDialog
        open={!!pdfPrintInvoiceId}
        onOpenChange={(open) => { if (!open) setPdfPrintInvoiceId(null) }}
        invoiceId={pdfPrintInvoiceId}
        mode={pdfPrintMode}
      />

      {/* Advanced Filters Sheet */}
      <InvoiceAdvancedFiltersSheet
        open={advancedFiltersOpen}
        onOpenChange={setAdvancedFiltersOpen}
        filters={advancedFilters}
        onApply={setAdvancedFilters}
        clients={filterClients}
        creators={filterCreators}
        statuses={invoiceStatuses}
        currencies={filterCurrencies}
        paymentMethods={filterPaymentMethods}
        products={filterProducts}
        invoiceYears={invoiceYears}
      />
    </div>
  )
}
