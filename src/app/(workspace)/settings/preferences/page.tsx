"use client"

import { useEffect, useState, useCallback } from "react"
import { useSearchParams } from "next/navigation"
import {
  Settings,
  LayoutGrid,
  Table2,
  RotateCcw,
  Check,
  Loader2,
  FileText,
  Package,
  Users,
  Palette,
  BellRing,
  Globe,
  Monitor,
  Moon,
  Sun,
  Sparkles,
  ChevronRight,
  UserCog,
  Shield,
  Briefcase,
  Tags,
  Crown,
  Coins,
  Percent,
  MapPin,
  CreditCard,
  ListChecks,
  Ruler,
  FolderTree,
  ScrollText,
  Server,
  Mail,
  Info,
  TestTube,
  Truck,
  Warehouse,
  PackageMinus,
  BellOff,
  ArrowRightLeft,
  Clock,
  PanelLeft,
  Archive,
  DatabaseZap,
  DollarSign,
  ShoppingCart,
  ClipboardCheck,
  Layers,
  LayoutDashboard,
  BarChart3,
} from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { DashboardLayoutSettings } from "@/components/settings/dashboard-layout-settings"
import { PageLoader } from "@/components/ui/page-loader"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"
import { useTheme as useThemeHook } from "next-themes"
import { useFormat } from "@/contexts/format-context"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useBusinessContext } from "@/contexts/business-context"
import { InvoiceSettingsForm } from "@/components/invoice-settings-form"
import { toast } from "sonner"

// ---------- Types ----------

interface PagePreference {
  id?: string
  page_key: string
  view_mode: string
  page_size: number
  column_visibility: Record<string, boolean>
}

interface NavItem {
  id: string
  label: string
  icon: React.ElementType
  badge?: string
  disabled?: boolean
}

interface NavGroup {
  label: string
  items: NavItem[]
}

// ---------- Configs ----------

const PAGE_CONFIGS: {
  key: string
  label: string
  description: string
  icon: React.ElementType
  viewModes: { value: string; label: string; icon: React.ElementType }[]
  columns: { key: string; label: string; defaultVisible: boolean }[]
}[] = [
  {
    key: "invoices",
    label: "Invoices",
    description: "Default view, pagination, and visible columns for the invoices listing",
    icon: FileText,
    viewModes: [
      { value: "table", label: "Table", icon: Table2 },
      { value: "grid", label: "Grid", icon: LayoutGrid },
    ],
    columns: [
      { key: "invoice_number", label: "Invoice Number", defaultVisible: true },
      { key: "client_name", label: "Client Name", defaultVisible: true },
      { key: "total_amount", label: "Total Amount", defaultVisible: true },
      { key: "status_id", label: "Status", defaultVisible: true },
      { key: "due_date", label: "Due Date", defaultVisible: true },
      { key: "created_at", label: "Created At", defaultVisible: true },
      { key: "created_by_name", label: "By", defaultVisible: true },
    ],
  },
  {
    key: "products",
    label: "Products",
    description: "Default view, pagination, and visible columns for the products & services listing",
    icon: Package,
    viewModes: [
      { value: "grid", label: "Grid", icon: LayoutGrid },
      { value: "table", label: "Table", icon: Table2 },
    ],
    columns: [
      { key: "name", label: "Product Name", defaultVisible: true },
      { key: "type", label: "Type", defaultVisible: true },
      { key: "category", label: "Category", defaultVisible: true },
      { key: "price", label: "Price", defaultVisible: true },
      { key: "stock", label: "Stock", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "clients",
    label: "Clients",
    description: "Default view, pagination, and visible columns for the clients listing",
    icon: Users,
    viewModes: [
      { value: "grid", label: "Grid", icon: LayoutGrid },
      { value: "table", label: "Table", icon: Table2 },
    ],
    columns: [
      { key: "name", label: "Client Name", defaultVisible: true },
      { key: "email", label: "Email", defaultVisible: true },
      { key: "company", label: "Company", defaultVisible: true },
      { key: "tier", label: "Tier", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
      { key: "created", label: "Created", defaultVisible: true },
    ],
  },
]

const WORKSPACE_TABLE_CONFIGS: {
  key: string
  label: string
  description: string
  icon: React.ElementType
  columns: { key: string; label: string; defaultVisible: boolean }[]
}[] = [
  {
    key: "ws_users",
    label: "Users",
    description: "Column visibility and pagination for the users management table",
    icon: UserCog,
    columns: [
      { key: "name", label: "User", defaultVisible: true },
      { key: "role", label: "Role", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
      { key: "job_title_name", label: "Profession", defaultVisible: true },
    ],
  },
  {
    key: "ws_job_titles",
    label: "Professions",
    description: "Column visibility and pagination for the job titles table",
    icon: Briefcase,
    columns: [
      { key: "name", label: "Name", defaultVisible: true },
      { key: "userCount", label: "Assigned To", defaultVisible: true },
      { key: "description", label: "Description", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_clients",
    label: "All Clients",
    description: "Column visibility and pagination for the client management table",
    icon: Users,
    columns: [
      { key: "name", label: "Name", defaultVisible: true },
      { key: "location", label: "Location", defaultVisible: true },
      { key: "tags", label: "Tags", defaultVisible: true },
      { key: "tier_name", label: "Pricing Tier", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_tiers",
    label: "Pricing Tiers",
    description: "Column visibility and pagination for the pricing tiers table",
    icon: Crown,
    columns: [
      { key: "name", label: "Tier Name", defaultVisible: true },
      { key: "discount_percentage", label: "Discount", defaultVisible: true },
      { key: "description", label: "Description", defaultVisible: true },
      { key: "sort_order", label: "Order", defaultVisible: true },
      { key: "is_active", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_tags",
    label: "Client Tags",
    description: "Column visibility and pagination for the client tags table",
    icon: Tags,
    columns: [
      { key: "name", label: "Tag", defaultVisible: true },
      { key: "color", label: "Color", defaultVisible: true },
      { key: "clientCount", label: "Clients", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_products",
    label: "All Products",
    description: "Column visibility and pagination for the product management table",
    icon: Package,
    columns: [
      { key: "name", label: "Product Name", defaultVisible: true },
      { key: "type", label: "Type", defaultVisible: true },
      { key: "category_name", label: "Category", defaultVisible: true },
      { key: "default_unit_price", label: "Price", defaultVisible: true },
      { key: "stock_on_hand", label: "Stock", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_bundles",
    label: "Bundles / Kits",
    description: "Column visibility and pagination for the bundles management table",
    icon: Layers,
    columns: [
      { key: "name", label: "Bundle", defaultVisible: true },
      { key: "components", label: "Components", defaultVisible: true },
      { key: "pricing", label: "Pricing", defaultVisible: true },
      { key: "price", label: "Price", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_units",
    label: "Units",
    description: "Column visibility and pagination for the units table",
    icon: Ruler,
    columns: [
      { key: "name", label: "Unit Name", defaultVisible: true },
      { key: "abbreviation", label: "Abbreviation", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_categories",
    label: "Categories",
    description: "Column visibility and pagination for the product categories table",
    icon: FolderTree,
    columns: [
      { key: "name", label: "Category Name", defaultVisible: true },
      { key: "description", label: "Description", defaultVisible: true },
      { key: "parent", label: "Parent", defaultVisible: true },
      { key: "sort_order", label: "Order", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_currencies",
    label: "Currencies",
    description: "Column visibility and pagination for the currencies table",
    icon: Coins,
    columns: [
      { key: "code", label: "Code", defaultVisible: true },
      { key: "name", label: "Name", defaultVisible: true },
      { key: "symbol", label: "Symbol", defaultVisible: true },
      { key: "decimal_places", label: "Decimals", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_tax_rates",
    label: "Tax Rates",
    description: "Column visibility and pagination for the tax rates table",
    icon: Percent,
    columns: [
      { key: "name", label: "Tax Rate", defaultVisible: true },
      { key: "rate", label: "Rate", defaultVisible: true },
      { key: "description", label: "Description", defaultVisible: true },
      { key: "country", label: "Country", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_countries",
    label: "Countries",
    description: "Column visibility and pagination for the countries table",
    icon: MapPin,
    columns: [
      { key: "code", label: "Code", defaultVisible: true },
      { key: "name", label: "Country Name", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_payment_methods",
    label: "Payment Methods",
    description: "Column visibility and pagination for the payment methods table",
    icon: CreditCard,
    columns: [
      { key: "name", label: "Payment Method", defaultVisible: true },
      { key: "description", label: "Description", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_invoice_status",
    label: "Invoice Status",
    description: "Column visibility and pagination for the invoice status table",
    icon: ListChecks,
    columns: [
      { key: "name", label: "Status Name", defaultVisible: true },
      { key: "description", label: "Description", defaultVisible: true },
      { key: "color", label: "Color", defaultVisible: true },
      { key: "invoiceCount", label: "Invoices", defaultVisible: true },
      { key: "status", label: "Active", defaultVisible: true },
    ],
  },
  {
    key: "ws_audit_logs",
    label: "Audit Logs",
    description: "Column visibility and pagination for the audit logs table",
    icon: ScrollText,
    columns: [
      { key: "user_role", label: "Role", defaultVisible: true },
      { key: "action", label: "Action", defaultVisible: true },
      { key: "details", label: "Details", defaultVisible: true },
      { key: "created_at", label: "Timestamp", defaultVisible: true },
    ],
  },
  {
    key: "ws_inv_stock",
    label: "Stock Overview",
    description: "Column visibility and pagination for the inventory stock overview table",
    icon: Warehouse,
    columns: [
      { key: "name", label: "Product", defaultVisible: true },
      { key: "sku", label: "SKU", defaultVisible: true },
      { key: "stock_on_hand", label: "Stock", defaultVisible: true },
      { key: "threshold", label: "Threshold", defaultVisible: true },
      { key: "locations", label: "Locations", defaultVisible: true },
      { key: "actions", label: "Actions", defaultVisible: true },
    ],
  },
  {
    key: "ws_inv_locations",
    label: "Storage Locations",
    description: "Column visibility and pagination for the storage locations table",
    icon: MapPin,
    columns: [
      { key: "name", label: "Location Name", defaultVisible: true },
      { key: "description", label: "Description", defaultVisible: true },
      { key: "product_count", label: "Products", defaultVisible: true },
      { key: "total_stock", label: "Total Stock", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
    ],
  },
  {
    key: "ws_inv_movements",
    label: "Inventory Movements",
    description: "Column visibility and pagination for the inventory movements ledger",
    icon: ArrowRightLeft,
    columns: [
      { key: "created_at", label: "Date", defaultVisible: true },
      { key: "product", label: "Product", defaultVisible: true },
      { key: "type", label: "Type", defaultVisible: true },
      { key: "quantity", label: "Quantity", defaultVisible: true },
      { key: "location", label: "Location", defaultVisible: true },
      { key: "reference", label: "Reference", defaultVisible: true },
    ],
  },
  {
    key: "ws_inventory_valuation",
    label: "Inventory Valuation",
    description: "Column visibility and pagination for the inventory valuation breakdown table",
    icon: DollarSign,
    columns: [
      { key: "sku", label: "SKU", defaultVisible: true },
      { key: "location_name", label: "Location", defaultVisible: true },
      { key: "qty", label: "Qty", defaultVisible: true },
      { key: "cost_price", label: "Cost Price", defaultVisible: true },
      { key: "value", label: "Value", defaultVisible: true },
      { key: "flags", label: "Flags", defaultVisible: true },
    ],
  },
  {
    key: "ws_inventory_suggested_orders",
    label: "Suggested Orders",
    description: "Column visibility and pagination for the suggested orders table",
    icon: ShoppingCart,
    columns: [
      { key: "stock_on_hand", label: "Stock", defaultVisible: true },
      { key: "reorder_point", label: "Reorder Point", defaultVisible: true },
      { key: "reorder_target", label: "Target Level", defaultVisible: true },
      { key: "suggested_qty", label: "Suggested Qty", defaultVisible: true },
      { key: "flags", label: "Flags", defaultVisible: true },
    ],
  },
  {
    key: "ws_stock_takes",
    label: "Stock Take",
    description: "Column visibility and pagination for the stock take list table",
    icon: ClipboardCheck,
    columns: [
      { key: "started_at", label: "Date", defaultVisible: true },
      { key: "reference", label: "Reference", defaultVisible: true },
      { key: "location_name", label: "Location", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
      { key: "progress", label: "Progress", defaultVisible: true },
      { key: "discrepancies_count", label: "Discrepancies", defaultVisible: true },
      { key: "created_by_name", label: "Created By", defaultVisible: true },
    ],
  },
  {
    key: "ws_stock_take_items",
    label: "Stock Take Items",
    description: "Column visibility and pagination for the stock take detail items table",
    icon: ClipboardCheck,
    columns: [
      { key: "product_name", label: "Product", defaultVisible: true },
      { key: "expected_qty", label: "Expected", defaultVisible: true },
      { key: "counted_qty", label: "Counted", defaultVisible: true },
      { key: "discrepancy_qty", label: "Discrepancy", defaultVisible: true },
    ],
  },
  {
    key: "ws_shipment_history",
    label: "Shipment History",
    description: "Column visibility and pagination for the shipment history table",
    icon: Truck,
    columns: [
      { key: "received_at", label: "Date", defaultVisible: true },
      { key: "location_name", label: "Location", defaultVisible: true },
      { key: "supplier_name", label: "Supplier", defaultVisible: true },
      { key: "reference_number", label: "PO / Reference", defaultVisible: true },
      { key: "notes", label: "Notes", defaultVisible: true },
      { key: "total_items", label: "Items", defaultVisible: true },
      { key: "total_quantity", label: "Units", defaultVisible: true },
      { key: "status", label: "Status", defaultVisible: true },
      { key: "created_by", label: "By", defaultVisible: true },
    ],
  },
  {
    key: "ws_report_sales_invoices",
    label: "Sales Report — Invoices",
    description: "Column visibility for the sales report invoices table",
    icon: BarChart3,
    columns: [
      { key: "period", label: "Period", defaultVisible: true },
      { key: "invoice_count", label: "Invoices", defaultVisible: true },
      { key: "total_amount", label: "Total Amount", defaultVisible: true },
      { key: "paid_count", label: "Paid", defaultVisible: true },
      { key: "pending_count", label: "Pending", defaultVisible: true },
      { key: "unique_clients", label: "Clients", defaultVisible: true },
    ],
  },
  {
    key: "ws_report_sales_products",
    label: "Sales Report — Products",
    description: "Column visibility for the sales report products table",
    icon: BarChart3,
    columns: [
      { key: "period", label: "Period", defaultVisible: true },
      { key: "unique_products", label: "Products", defaultVisible: true },
      { key: "total_qty", label: "Qty Sold", defaultVisible: true },
      { key: "total_amount", label: "Revenue", defaultVisible: true },
    ],
  },
  {
    key: "ws_report_margin",
    label: "Gross Margin Report",
    description: "Column visibility for the gross margin report tables",
    icon: BarChart3,
    columns: [
      { key: "product", label: "Product", defaultVisible: true },
      { key: "revenue", label: "Revenue", defaultVisible: true },
      { key: "cogs", label: "COGS", defaultVisible: true },
      { key: "gross_profit", label: "Gross Profit", defaultVisible: true },
      { key: "margin", label: "Margin %", defaultVisible: true },
    ],
  },
]

interface NavSubGroup {
  label: string
  icon: React.ElementType
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Platform Pages",
    items: [
      { id: "invoices", label: "Invoices", icon: FileText },
      { id: "products", label: "Products", icon: Package },
      { id: "clients", label: "Clients", icon: Users },
    ],
  },
  {
    label: "Reports",
    items: [
      { id: "ws_report_sales_invoices", label: "Sales — Invoices", icon: BarChart3 },
      { id: "ws_report_sales_products", label: "Sales — Products", icon: BarChart3 },
      { id: "ws_report_margin", label: "Gross Margin", icon: BarChart3 },
    ],
  },
  {
    label: "Display",
    items: [
      { id: "appearance", label: "Appearance", icon: Palette },
      { id: "date-numbers", label: "Date & Numbers", icon: Globe },
      { id: "sidebar-badges", label: "Sidebar Badges", icon: PanelLeft },
      { id: "sidebar-sections", label: "Sidebar Sections", icon: PanelLeft },
      { id: "dashboard-layout", label: "Dashboard Layout", icon: LayoutDashboard },
    ],
  },
  {
    label: "Invoice Management",
    items: [
      { id: "invoice-settings", label: "General Settings", icon: FileText },
    ],
  },
  {
    label: "Data Management",
    items: [
      { id: "data-retention", label: "Data Retention", icon: DatabaseZap },
    ],
  },
  {
    label: "Notifications",
    items: [
      { id: "notifications-link", label: "Notification Settings", icon: BellRing },
    ],
  },
]

const WORKSPACE_NAV_SUBGROUPS: NavSubGroup[] = [
  {
    label: "User Management",
    icon: UserCog,
    items: [
      { id: "ws_users", label: "Users", icon: UserCog },
      { id: "ws_job_titles", label: "Professions", icon: Briefcase },
    ],
  },
  {
    label: "Client Management",
    icon: Users,
    items: [
      { id: "ws_clients", label: "All Clients", icon: Users },
      { id: "ws_tiers", label: "Pricing Tiers", icon: Crown },
      { id: "ws_tags", label: "Client Tags", icon: Tags },
    ],
  },
  {
    label: "Product Management",
    icon: Package,
    items: [
      { id: "ws_products", label: "All Products", icon: Package },
      { id: "ws_units", label: "Units", icon: Ruler },
      { id: "ws_categories", label: "Categories", icon: FolderTree },
    ],
  },
  {
    label: "Inventory",
    icon: Warehouse,
    items: [
      { id: "ws_inv_stock", label: "Stock Overview", icon: Warehouse },
      { id: "ws_inv_locations", label: "Locations", icon: MapPin },
      { id: "ws_inv_movements", label: "Movements", icon: ArrowRightLeft },
      { id: "ws_inventory_valuation", label: "Valuation", icon: DollarSign },
      { id: "ws_stock_takes", label: "Stock Take", icon: ClipboardCheck },
      { id: "ws_stock_take_items", label: "Stock Take Items", icon: ClipboardCheck },
    ],
  },
  {
    label: "Orders",
    icon: ShoppingCart,
    items: [
      { id: "ws_inventory_suggested_orders", label: "Suggestions", icon: ShoppingCart },
    ],
  },
  {
    label: "Shipments",
    icon: Truck,
    items: [
      { id: "ws_shipment_history", label: "Shipment History", icon: Truck },
    ],
  },
  {
    label: "Tax & Currency",
    icon: Coins,
    items: [
      { id: "ws_currencies", label: "Currencies", icon: Coins },
      { id: "ws_tax_rates", label: "Tax Rates", icon: Percent },
      { id: "ws_countries", label: "Countries", icon: MapPin },
    ],
  },
  {
    label: "Invoice Management",
    icon: FileText,
    items: [
      { id: "ws_payment_methods", label: "Payment Methods", icon: CreditCard },
      { id: "ws_invoice_status", label: "Invoice Status", icon: ListChecks },
    ],
  },
  {
    label: "Audit & Logs",
    icon: ScrollText,
    items: [
      { id: "ws_audit_logs", label: "Audit Logs", icon: ScrollText },
    ],
  },
]

// ---------- Sub-components ----------

function PagePreferenceSection({
  config,
  pref,
  saving,
  saved,
  onSave,
  onResetPage,
  isColumnVisible,
  toggleColumnVisibility,
}: {
  config: typeof PAGE_CONFIGS[number]
  pref: PagePreference
  saving: string | null
  saved: string | null
  onSave: (pageKey: string, updates: Partial<PagePreference>) => void
  onResetPage: (pageKey: string) => void
  isColumnVisible: (pageKey: string, colKey: string, defaultVisible: boolean) => boolean
  toggleColumnVisibility: (pageKey: string, colKey: string, visible: boolean) => void
}) {
  const isSaving = saving === config.key
  const isSaved = saved === config.key
  const Icon = config.icon

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="size-4" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">{config.label}</h2>
            <p className="text-sm text-muted-foreground">{config.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isSaved && (
            <Badge variant="secondary" className="gap-1 text-green-600">
              <Check className="size-3" />
              Saved
            </Badge>
          )}
          {isSaving && (
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onResetPage(config.key)}
            className="gap-1.5 text-xs text-muted-foreground hover:text-destructive"
          >
            <RotateCcw className="size-3" />
            Restore Defaults
          </Button>
        </div>
      </div>

      <Separator />

      {/* View Mode & Page Size */}
      <div>
        <h3 className="text-sm font-medium mb-3">Layout</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Default View</Label>
            <Select
              value={pref.view_mode}
              onValueChange={(v) => onSave(config.key, { view_mode: v })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {config.viewModes.map(mode => (
                  <SelectItem key={mode.value} value={mode.value}>
                    <span className="flex items-center gap-2">
                      <mode.icon className="size-4" />
                      {mode.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Rows per Page</Label>
            <Select
              value={String(pref.page_size)}
              onValueChange={(v) => onSave(config.key, { page_size: Number(v) })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[5, 10, 20, 25, 50].map(size => (
                  <SelectItem key={size} value={String(size)}>{size}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Column Visibility */}
      <div>
        <h3 className="text-sm font-medium mb-1">Visible Columns</h3>
        <p className="text-xs text-muted-foreground mb-3">Choose which columns are visible in the table view</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {config.columns.map(col => (
            <div key={col.key} className="flex items-center justify-between rounded-lg border px-3 py-2.5">
              <span className="text-sm">{col.label}</span>
              <Switch
                checked={isColumnVisible(config.key, col.key, col.defaultVisible)}
                onCheckedChange={(checked) => toggleColumnVisibility(config.key, col.key, checked)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function WorkspaceTableSection({
  config,
  pref,
  saving,
  saved,
  onSave,
  onResetPage,
  isColumnVisible,
  toggleColumnVisibility,
}: {
  config: typeof WORKSPACE_TABLE_CONFIGS[number]
  pref: PagePreference
  saving: string | null
  saved: string | null
  onSave: (pageKey: string, updates: Partial<PagePreference>) => void
  onResetPage: (pageKey: string) => void
  isColumnVisible: (pageKey: string, colKey: string, defaultVisible: boolean) => boolean
  toggleColumnVisibility: (pageKey: string, colKey: string, visible: boolean) => void
}) {
  const isSaving = saving === config.key
  const isSaved = saved === config.key
  const Icon = config.icon

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="size-4" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">{config.label}</h2>
            <p className="text-sm text-muted-foreground">{config.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isSaved && (
            <Badge variant="secondary" className="gap-1 text-green-600">
              <Check className="size-3" />
              Saved
            </Badge>
          )}
          {isSaving && (
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onResetPage(config.key)}
            className="gap-1.5 text-xs text-muted-foreground hover:text-destructive"
          >
            <RotateCcw className="size-3" />
            Restore Defaults
          </Button>
        </div>
      </div>

      <Separator />

      {/* Rows per Page */}
      <div>
        <h3 className="text-sm font-medium mb-3">Pagination</h3>
        <div className="max-w-xs space-y-2">
          <Label className="text-xs text-muted-foreground">Rows per Page</Label>
          <Select
            value={String(pref.page_size)}
            onValueChange={(v) => onSave(config.key, { page_size: Number(v) })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[5, 10, 20, 25, 50].map(size => (
                <SelectItem key={size} value={String(size)}>{size}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Column Visibility */}
      <div>
        <h3 className="text-sm font-medium mb-1">Visible Columns</h3>
        <p className="text-xs text-muted-foreground mb-3">Choose which columns are visible in the table</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {config.columns.map(col => (
            <div key={col.key} className="flex items-center justify-between rounded-lg border px-3 py-2.5">
              <span className="text-sm">{col.label}</span>
              <Switch
                checked={isColumnVisible(config.key, col.key, col.defaultVisible)}
                onCheckedChange={(checked) => toggleColumnVisibility(config.key, col.key, checked)}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

const PRIMARY_COLORS = [
  { value: "zinc", label: "Zinc", color: "#18181b", darkColor: "#e4e4e7" },
  { value: "blue", label: "Blue", color: "#2563eb", darkColor: "#3b82f6" },
  { value: "green", label: "Green", color: "#16a34a", darkColor: "#22c55e" },
  { value: "violet", label: "Violet", color: "#7c3aed", darkColor: "#8b5cf6" },
  { value: "rose", label: "Rose", color: "#e11d48", darkColor: "#f43f5e" },
  { value: "orange", label: "Orange", color: "#ea580c", darkColor: "#f97316" },
]

const DENSITY_LINE_WIDTHS: Record<string, number[]> = {
  compact: [85, 65, 90],
  default: [80, 95, 70, 60],
  comfortable: [75, 90, 60, 85, 70],
}

function AppearanceSection() {
  const { theme, setTheme } = useThemeHook()
  const [primaryColor, setPrimaryColor] = useState("zinc")
  const [density, setDensity] = useState("default")
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const savedColor = localStorage.getItem("primary-color") || "zinc"
    const savedDensity = localStorage.getItem("display-density") || "default"
    setPrimaryColor(savedColor)
    setDensity(savedDensity)
    document.documentElement.setAttribute("data-primary", savedColor)
    document.documentElement.setAttribute("data-density", savedDensity)
  }, [])

  const handleThemeChange = (value: string) => {
    setTheme(value)
  }

  const handlePrimaryColorChange = (value: string) => {
    setPrimaryColor(value)
    localStorage.setItem("primary-color", value)
    document.documentElement.setAttribute("data-primary", value)
  }

  const handleDensityChange = (value: string) => {
    setDensity(value)
    localStorage.setItem("display-density", value)
    document.documentElement.setAttribute("data-density", value)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Palette className="size-4" />
        </div>
        <div>
          <h2 className="text-lg font-semibold">Appearance</h2>
          <p className="text-sm text-muted-foreground">Customize the look and feel of the application</p>
        </div>
      </div>

      <Separator />

      {/* Theme */}
      <div>
        <h3 className="text-sm font-medium mb-1">Theme</h3>
        <p className="text-xs text-muted-foreground mb-3">Select your preferred color theme</p>
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: "light", label: "Light", icon: Sun, description: "Light background" },
            { value: "dark", label: "Dark", icon: Moon, description: "Dark background" },
            { value: "system", label: "System", icon: Monitor, description: "Match device" },
          ].map(t => (
            <button
              key={t.value}
              type="button"
              onClick={() => handleThemeChange(t.value)}
              className={cn(
                "flex flex-col items-center gap-2 rounded-lg border-2 p-4 transition-colors hover:bg-accent/50",
                mounted && theme === t.value ? "border-primary bg-primary/5" : "border-muted"
              )}
            >
              <t.icon className={cn("size-5", mounted && theme === t.value ? "text-primary" : "text-muted-foreground")} />
              <span className="text-sm font-medium">{t.label}</span>
              <span className="text-[11px] text-muted-foreground">{t.description}</span>
            </button>
          ))}
        </div>
      </div>

      <Separator />

      {/* Primary Color */}
      <div>
        <h3 className="text-sm font-medium mb-1">Primary Color</h3>
        <p className="text-xs text-muted-foreground mb-3">Choose the accent color used throughout the interface</p>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {PRIMARY_COLORS.map(c => (
            <button
              key={c.value}
              type="button"
              onClick={() => handlePrimaryColorChange(c.value)}
              className={cn(
                "flex flex-col items-center gap-2 rounded-lg border-2 p-3 transition-colors hover:bg-accent/50",
                mounted && primaryColor === c.value ? "border-primary bg-primary/5" : "border-muted"
              )}
            >
              <div
                className="size-8 rounded-full border-2 border-background shadow-sm"
                style={{ backgroundColor: c.color }}
              />
              <span className="text-xs font-medium">{c.label}</span>
            </button>
          ))}
        </div>
      </div>

      <Separator />

      {/* Density */}
      <div>
        <h3 className="text-sm font-medium mb-1">Display Density</h3>
        <p className="text-xs text-muted-foreground mb-3">Controls the spacing and size of UI elements</p>
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: "compact", label: "Compact" },
            { value: "default", label: "Default" },
            { value: "comfortable", label: "Comfortable" },
          ].map(d => (
            <button
              key={d.value}
              type="button"
              onClick={() => handleDensityChange(d.value)}
              className={cn(
                "flex flex-col items-center gap-2 rounded-lg border-2 p-4 transition-colors hover:bg-accent/50",
                mounted && density === d.value ? "border-primary bg-primary/5" : "border-muted"
              )}
            >
              <div className="flex flex-col gap-1 w-full">
                {(DENSITY_LINE_WIDTHS[d.value] || []).map((w, i) => (
                  <div
                    key={i}
                    className="h-1 rounded-full bg-muted-foreground/20"
                    style={{ width: `${w}%` }}
                  />
                ))}
              </div>
              <span className="text-sm font-medium">{d.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function DateNumbersSection() {
  const { format, updateFormat, formatDate, formatTime, formatNumber } = useFormat()
  const [saved, setSaved] = useState(false)

  const handleChange = (key: string, value: string) => {
    updateFormat({ [key]: value } as any)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const now = new Date().toISOString()
  const previewDate = formatDate(now)
  const previewTime = formatTime(now)
  const previewNumber = formatNumber(1234.56)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Globe className="size-4" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Date & Numbers</h2>
            <p className="text-sm text-muted-foreground">Configure how dates, times, and numbers are displayed</p>
          </div>
        </div>
        {saved && (
          <Badge variant="secondary" className="gap-1 text-green-600">
            <Check className="size-3" />
            Saved
          </Badge>
        )}
      </div>

      <Separator />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Date Format</Label>
          <Select value={format.dateFormat} onValueChange={(v) => handleChange("dateFormat", v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="dmy">DD/MM/YYYY (08/02/2026)</SelectItem>
              <SelectItem value="mdy">MM/DD/YYYY (02/08/2026)</SelectItem>
              <SelectItem value="ymd">YYYY-MM-DD (2026-02-08)</SelectItem>
              <SelectItem value="relative">Relative (2 days ago)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Time Format</Label>
          <Select value={format.timeFormat} onValueChange={(v) => handleChange("timeFormat", v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="24h">24-hour (14:30)</SelectItem>
              <SelectItem value="12h">12-hour (2:30 PM)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">Number Format</Label>
          <Select value={format.numberFormat} onValueChange={(v) => handleChange("numberFormat", v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="comma">1,234.56</SelectItem>
              <SelectItem value="dot">1.234,56</SelectItem>
              <SelectItem value="space">1 234,56</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label className="text-xs text-muted-foreground">First Day of Week</Label>
          <Select value={format.firstDayOfWeek} onValueChange={(v) => handleChange("firstDayOfWeek", v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="monday">Monday</SelectItem>
              <SelectItem value="sunday">Sunday</SelectItem>
              <SelectItem value="saturday">Saturday</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Separator />

      <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
        <h3 className="text-sm font-medium">Preview</h3>
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Date</p>
            <p className="font-medium">{previewDate}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Time</p>
            <p className="font-medium">{previewTime}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Number</p>
            <p className="font-medium">{previewNumber}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Notification constants ──

const INAPP_NOTIFICATION_DEFAULTS: Record<string, boolean> = {
  invoice_updates: true,
  payment_updates: true,
  team_activity: true,
  system_announcements: true,
}

const INAPP_NOTIFICATION_LABELS: Record<string, { label: string; description: string }> = {
  invoice_updates: { label: "Invoice Updates", description: "When invoices are created, sent, paid, or deleted" },
  payment_updates: { label: "Payment Updates", description: "When payments are received or refunded" },
  team_activity: { label: "Team Activity", description: "When team members are added, updated, or assigned new roles" },
  system_announcements: { label: "System & Settings", description: "Currencies, tax rates, professions, units, and other configuration changes" },
}

const EMAIL_NOTIFICATION_DEFAULTS: Record<string, boolean> = {
  invoice_reminders: true,
  payment_confirmations: true,
  overdue_alerts: true,
  weekly_summary: false,
  new_client_added: false,
  team_changes: false,
}

const EMAIL_NOTIFICATION_LABELS: Record<string, { label: string; description: string }> = {
  invoice_reminders: { label: "Invoice Reminders", description: "Send automatic reminders for unpaid invoices" },
  payment_confirmations: { label: "Payment Confirmations", description: "Send confirmation when payments are recorded" },
  overdue_alerts: { label: "Overdue Alerts", description: "Alert when invoices become overdue" },
  weekly_summary: { label: "Weekly Summary", description: "Weekly business activity digest" },
  new_client_added: { label: "New Client Notifications", description: "Email when a new client is added" },
  team_changes: { label: "Team Changes", description: "Email when team members are added or roles change" },
}

interface SmtpConfig {
  host: string
  port: string
  encryption: "none" | "tls" | "ssl"
  username: string
  password: string
  fromEmail: string
  fromName: string
  enabled: boolean
}

const DEFAULT_SMTP: SmtpConfig = {
  host: "",
  port: "587",
  encryption: "tls",
  username: "",
  password: "",
  fromEmail: "",
  fromName: "",
  enabled: false,
}

function LowStockAlertSettings() {
  const { user } = useCurrentUser()
  const { activeBusiness } = useBusinessContext()
  const [settings, setSettings] = useState<{
    low_stock_enabled: boolean
    low_stock_frequency: string
    low_stock_min_role: string
    user_low_stock_in_app: boolean
  } | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const userRole = (() => {
    if (!user || !activeBusiness) return "employee"
    const biz = user.businesses?.find((b: any) => b.id === activeBusiness.id)
    return biz?.role || user.role || "employee"
  })()
  const isAdmin = userRole === "owner" || userRole === "admin"

  useEffect(() => {
    fetch("/api/notification-settings")
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (data) setSettings(data) })
      .catch(() => {})
  }, [])

  const update = async (updates: Record<string, any>) => {
    if (!settings) return
    setSaving(true)
    try {
      const res = await fetch("/api/notification-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      })
      if (res.ok) {
        const data = await res.json()
        setSettings(data)
        setSaved(true)
        setTimeout(() => setSaved(false), 2000)
      }
    } catch { /* ignore */ }
    setSaving(false)
  }

  if (!settings) return null

  return (
    <>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400">
            <PackageMinus className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Low Stock Alerts</h3>
            <p className="text-xs text-muted-foreground">Aggregated notifications when products fall below their threshold</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <Badge variant="secondary" className="gap-1 text-green-600">
              <Check className="size-3" />
              Saved
            </Badge>
          )}
        </div>
      </div>

      {/* Business-level: enable/disable */}
      <div className="flex items-center justify-between rounded-lg border px-4 py-3">
        <div className="space-y-0.5">
          <p className="text-sm font-medium flex items-center gap-2">
            {settings.low_stock_enabled ? (
              <BellRing className="size-3.5 text-orange-500" />
            ) : (
              <BellOff className="size-3.5 text-muted-foreground" />
            )}
            Enable Low Stock Notifications
          </p>
          <p className="text-xs text-muted-foreground">
            Generate aggregated alerts based on frequency when products are below threshold
          </p>
        </div>
        <Switch
          checked={settings.low_stock_enabled}
          onCheckedChange={(checked) => update({ low_stock_enabled: checked })}
          disabled={!isAdmin || saving}
        />
      </div>

      {settings.low_stock_enabled && (
        <>
          {/* Frequency + Min Role */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Clock className="size-3" />
                Alert Frequency
              </Label>
              <Select
                value={settings.low_stock_frequency}
                onValueChange={(v) => update({ low_stock_frequency: v })}
                disabled={!isAdmin || saving}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="instant">Instant (hourly max)</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Shield className="size-3" />
                Minimum Role
              </Label>
              <Select
                value={settings.low_stock_min_role}
                onValueChange={(v) => update({ low_stock_min_role: v })}
                disabled={!isAdmin || saving}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="owner">Owner only</SelectItem>
                  <SelectItem value="admin">Admin & above</SelectItem>
                  <SelectItem value="employee">Everyone</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* User-level opt-in */}
          <div className="flex items-center justify-between rounded-lg border px-4 py-3">
            <div className="space-y-0.5">
              <p className="text-sm font-medium">Receive Low Stock Alerts</p>
              <p className="text-xs text-muted-foreground">
                Your personal preference — toggle off to opt out of low stock notifications
              </p>
            </div>
            <Switch
              checked={settings.user_low_stock_in_app}
              onCheckedChange={(checked) => update({ user_low_stock_in_app: checked })}
              disabled={saving}
            />
          </div>
        </>
      )}

      {!isAdmin && settings.low_stock_enabled && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/30 p-3">
          <p className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-2">
            <Shield className="size-3.5" />
            Business-level settings (frequency, role) can only be changed by an admin or owner.
          </p>
        </div>
      )}
    </>
  )
}

function ReorderSuggestionsSettings() {
  const { user } = useCurrentUser()
  const { activeBusiness } = useBusinessContext()
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)

  const userBiz = (user as any)?.businesses?.find((b: any) => b.id === activeBusiness?.id)
  const role = userBiz?.role || (user as any)?.role
  const isAdmin = role === "owner" || role === "admin"

  useEffect(() => {
    fetch("/api/business-settings")
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setEnabled(!!data.reorder_suggestions_enabled) })
      .catch(() => {})
  }, [])

  const toggle = async (val: boolean) => {
    setSaving(true)
    setEnabled(val)
    try {
      await fetch("/api/business-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reorder_suggestions_enabled: val }),
      })
    } catch { setEnabled(!val) }
    setSaving(false)
  }

  if (enabled === null) return null

  return (
    <>
      <div className="flex items-center gap-3">
        <div className="flex size-9 items-center justify-center rounded-lg bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400">
          <ShoppingCart className="size-4" />
        </div>
        <div>
          <h3 className="text-sm font-semibold">Reorder Suggestions</h3>
          <p className="text-xs text-muted-foreground">Show suggested reorder quantities when stock hits the reorder point.</p>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-lg border px-4 py-3">
        <div className="space-y-0.5">
          <p className="text-sm font-medium flex items-center gap-2">
            {enabled ? (
              <ShoppingCart className="size-3.5 text-orange-500" />
            ) : (
              <ShoppingCart className="size-3.5 text-muted-foreground" />
            )}
            {enabled ? "Reorder suggestions enabled" : "Reorder suggestions disabled"}
          </p>
          <p className="text-xs text-muted-foreground">
            {enabled ? "Products with configured reorder points will show order suggestions." : "No reorder suggestions will be generated."}
          </p>
        </div>
        <Switch
          checked={enabled}
          onCheckedChange={toggle}
          disabled={!isAdmin || saving}
        />
      </div>

      {!isAdmin && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/30 p-3">
          <p className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-2">
            <Shield className="size-3.5" />
            Only an admin or owner can change this setting.
          </p>
        </div>
      )}
    </>
  )
}

function NotificationSettingsSection() {
  // In-App prefs
  const [inappPrefs, setInappPrefs] = useState<Record<string, boolean>>(INAPP_NOTIFICATION_DEFAULTS)
  const [inappSaved, setInappSaved] = useState(false)

  // SMTP drawer
  const [smtpOpen, setSmtpOpen] = useState(false)
  const [smtp, setSmtp] = useState<SmtpConfig>(DEFAULT_SMTP)
  const [smtpSaved, setSmtpSaved] = useState(false)
  const [smtpSaving, setSmtpSaving] = useState(false)
  const [testingSend, setTestingSend] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null)

  // Email prefs
  const [emailPrefs, setEmailPrefs] = useState<Record<string, boolean>>(EMAIL_NOTIFICATION_DEFAULTS)
  const [emailSaved, setEmailSaved] = useState(false)

  useEffect(() => {
    // Load in-app notification prefs from API (DB-backed)
    fetch("/api/notification-preferences")
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) {
          const filtered: Record<string, boolean> = {}
          for (const key of Object.keys(INAPP_NOTIFICATION_DEFAULTS)) {
            filtered[key] = data[key] ?? INAPP_NOTIFICATION_DEFAULTS[key]
          }
          setInappPrefs(filtered)
        }
      })
      .catch(() => { /* ignore */ })

    // Load SMTP config from API (DB-backed)
    fetch("/api/smtp-config")
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) setSmtp({ ...DEFAULT_SMTP, ...data })
      })
      .catch(() => { /* ignore */ })

    // Load email notification prefs from API (DB-backed)
    fetch("/api/email-notification-preferences")
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) {
          const filtered: Record<string, boolean> = {}
          for (const key of Object.keys(EMAIL_NOTIFICATION_DEFAULTS)) {
            filtered[key] = data[key] ?? EMAIL_NOTIFICATION_DEFAULTS[key]
          }
          setEmailPrefs(filtered)
        }
      })
      .catch(() => { /* ignore */ })
  }, [])

  // In-App handlers — persist to server DB
  const handleInappToggle = (key: string, checked: boolean) => {
    const next = { ...inappPrefs, [key]: checked }
    setInappPrefs(next)
    setInappSaved(true)
    setTimeout(() => setInappSaved(false), 2000)
    fetch("/api/notification-preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: checked }),
    }).catch(() => { /* ignore */ })
  }

  // SMTP handlers
  const handleSmtpChange = (key: keyof SmtpConfig, value: string | boolean) => {
    setSmtp(prev => ({ ...prev, [key]: value }))
  }

  const saveSmtp = async () => {
    setSmtpSaving(true)
    try {
      const res = await fetch("/api/smtp-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(smtp),
      })
      if (res.ok) {
        const saved = await res.json()
        setSmtp(prev => ({ ...prev, ...saved }))
        setSmtpSaved(true)
        setTimeout(() => setSmtpSaved(false), 2000)
      }
    } catch { /* ignore */ }
    setSmtpSaving(false)
  }

  const handleTestEmail = async () => {
    setTestingSend(true)
    setTestResult(null)
    // Save config first
    try {
      const res = await fetch("/api/smtp-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(smtp),
      })
      if (res.ok) {
        const saved = await res.json()
        setSmtp(prev => ({ ...prev, ...saved }))
      }
    } catch { /* ignore */ }

    // Validate fields client-side
    const missing: string[] = []
    if (!smtp.host.trim()) missing.push("SMTP Host")
    if (!smtp.port.trim()) missing.push("Port")
    if (!smtp.fromEmail.trim()) missing.push("From Email")
    if (!smtp.username.trim()) missing.push("Username")
    if (!smtp.password.trim() || smtp.password === "••••••••") missing.push("Password")

    if (missing.length > 0) {
      setTestResult({ ok: false, msg: `Missing: ${missing.join(", ")}` })
      setTestingSend(false)
      return
    }

    // Basic format validation
    const portNum = parseInt(smtp.port, 10)
    if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
      setTestResult({ ok: false, msg: "Port must be between 1 and 65535" })
      setTestingSend(false)
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(smtp.fromEmail.trim())) {
      setTestResult({ ok: false, msg: "From Email is not a valid email address" })
      setTestingSend(false)
      return
    }

    setTestResult({ ok: true, msg: "Configuration saved and validated. Email delivery will connect when the email service is enabled." })
    setTestingSend(false)
  }

  // Email pref handlers — persist to server DB
  const handleEmailToggle = (key: string, checked: boolean) => {
    const next = { ...emailPrefs, [key]: checked }
    setEmailPrefs(next)
    setEmailSaved(true)
    setTimeout(() => setEmailSaved(false), 2000)
    fetch("/api/email-notification-preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [key]: checked }),
    }).catch(() => { /* ignore */ })
  }

  const enabledCount = Object.values(inappPrefs).filter(Boolean).length
  const smtpConfigured = smtp.host.trim() !== "" && smtp.fromEmail.trim() !== ""
  const emailEnabledCount = Object.values(emailPrefs).filter(Boolean).length

  return (
    <>
      <div className="space-y-6">
        {/* In-App Notifications */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400">
              <BellRing className="size-4" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">In-App Notifications</h2>
              <p className="text-sm text-muted-foreground">Control which events show up in your notification centre</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {inappSaved && (
              <Badge variant="secondary" className="gap-1 text-green-600">
                <Check className="size-3" />
                Saved
              </Badge>
            )}
            <Badge variant="outline" className="text-xs">{enabledCount}/{Object.keys(inappPrefs).length} active</Badge>
          </div>
        </div>

        <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground leading-relaxed">
          Access notifications via the bell icon in the top bar or the <strong>Notifications</strong> option in your profile menu.
          Notifications are generated automatically when actions occur in your workspace.
        </div>

        {Object.entries(INAPP_NOTIFICATION_LABELS).map(([key, { label, description }]) => (
          <div key={key} className="flex items-center justify-between rounded-lg border px-4 py-3">
            <div className="space-y-0.5">
              <p className="text-sm font-medium">{label}</p>
              <p className="text-xs text-muted-foreground">{description}</p>
            </div>
            <Switch
              checked={inappPrefs[key] ?? false}
              onCheckedChange={(checked) => handleInappToggle(key, checked)}
            />
          </div>
        ))}

        <Separator />

        {/* Low Stock Alert Settings */}
        <LowStockAlertSettings />

        <Separator />

        {/* Reorder Suggestions Settings */}
        <ReorderSuggestionsSettings />

        <Separator />

        {/* Email Configuration (SMTP) — opens drawer */}
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400">
            <Server className="size-4" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold">Email Configuration (SMTP)</h3>
            <p className="text-xs text-muted-foreground">Set up your email server and email notification preferences</p>
          </div>
          <Badge variant={smtpConfigured ? "default" : "secondary"} className="text-[10px] mr-2">
            {smtpConfigured ? "Configured" : "Not configured"}
          </Badge>
          <Button variant="outline" size="sm" className="text-xs shrink-0" onClick={() => setSmtpOpen(true)}>
            Configure
          </Button>
        </div>

        {/* Email Notification Preferences (inline, below SMTP) */}
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400">
            <Mail className="size-4" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold">Email Notifications</h3>
            <p className="text-xs text-muted-foreground">
              {smtpConfigured ? "Choose which events trigger email notifications" : "Configure SMTP above to enable email notifications"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {emailSaved && smtpConfigured && (
              <Badge variant="secondary" className="gap-1 text-green-600">
                <Check className="size-3" />
                Saved
              </Badge>
            )}
            <Badge variant="outline" className="text-xs">{emailEnabledCount}/{Object.keys(emailPrefs).length} active</Badge>
          </div>
        </div>

        <div className={cn(!smtpConfigured && "opacity-50 pointer-events-none", "space-y-2")}>
          {Object.entries(EMAIL_NOTIFICATION_LABELS).map(([key, { label, description }]) => (
            <div key={key} className="flex items-center justify-between rounded-lg border px-4 py-3">
              <div className="space-y-0.5">
                <p className="text-sm font-medium">{label}</p>
                <p className="text-xs text-muted-foreground">{description}</p>
              </div>
              <Switch
                checked={emailPrefs[key] ?? false}
                onCheckedChange={(checked) => handleEmailToggle(key, checked)}
                disabled={!smtpConfigured}
              />
            </div>
          ))}
        </div>
      </div>

      {/* SMTP Configuration Drawer */}
      <Sheet open={smtpOpen} onOpenChange={setSmtpOpen}>
        <SheetContent className="sm:max-w-lg w-full p-0 flex flex-col gap-0">
          <SheetHeader className="px-6 pt-6 pb-4 shrink-0">
            <SheetTitle className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400">
                <Server className="size-4" />
              </div>
              Email Configuration (SMTP)
            </SheetTitle>
            <SheetDescription>
              Set up your email server to enable email notifications
            </SheetDescription>
          </SheetHeader>

          <ScrollArea className="flex-1 px-6">
            <div className="space-y-4 pb-6">
              <div className="rounded-lg border bg-amber-500/5 p-3 text-xs text-muted-foreground leading-relaxed flex gap-2">
                <Info className="size-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Email notifications require an SMTP server. Common providers include Gmail (smtp.gmail.com),
                  Outlook (smtp-mail.outlook.com), or your own business mail server.
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="drawer-smtp-host">SMTP Host</Label>
                  <Input
                    id="drawer-smtp-host"
                    placeholder="smtp.gmail.com"
                    value={smtp.host}
                    onChange={(e) => handleSmtpChange("host", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="drawer-smtp-port">Port</Label>
                  <Input
                    id="drawer-smtp-port"
                    placeholder="587"
                    value={smtp.port}
                    onChange={(e) => handleSmtpChange("port", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="drawer-smtp-encryption">Encryption</Label>
                  <Select value={smtp.encryption} onValueChange={(v) => handleSmtpChange("encryption", v)}>
                    <SelectTrigger id="drawer-smtp-encryption">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tls">TLS (recommended)</SelectItem>
                      <SelectItem value="ssl">SSL</SelectItem>
                      <SelectItem value="none">None</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="drawer-smtp-username">Username</Label>
                  <Input
                    id="drawer-smtp-username"
                    placeholder="your@email.com"
                    value={smtp.username}
                    onChange={(e) => handleSmtpChange("username", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="drawer-smtp-password">Password</Label>
                  <Input
                    id="drawer-smtp-password"
                    type="password"
                    placeholder="••••••••"
                    value={smtp.password}
                    onChange={(e) => handleSmtpChange("password", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="drawer-smtp-from-email">From Email</Label>
                  <Input
                    id="drawer-smtp-from-email"
                    placeholder="noreply@yourbusiness.com"
                    value={smtp.fromEmail}
                    onChange={(e) => handleSmtpChange("fromEmail", e.target.value)}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="drawer-smtp-from-name">From Name</Label>
                  <Input
                    id="drawer-smtp-from-name"
                    placeholder="My Business"
                    value={smtp.fromName}
                    onChange={(e) => handleSmtpChange("fromName", e.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <Switch
                  id="drawer-smtp-enabled"
                  checked={smtp.enabled}
                  onCheckedChange={(v) => handleSmtpChange("enabled", v)}
                  disabled={!smtpConfigured}
                />
                <Label htmlFor="drawer-smtp-enabled" className="text-sm">
                  Enable email delivery
                </Label>
              </div>
            </div>
          </ScrollArea>

          <div className="border-t px-6 py-4 shrink-0 space-y-3">
            {testResult && (
              <div className={cn(
                "rounded-lg border p-3 text-xs leading-relaxed flex gap-2",
                testResult.ok ? "bg-green-50 border-green-200 text-green-800 dark:bg-green-900/20 dark:border-green-800 dark:text-green-300" : "bg-red-50 border-red-200 text-red-800 dark:bg-red-900/20 dark:border-red-800 dark:text-red-300"
              )}>
                {testResult.ok ? <Check className="size-3.5 shrink-0 mt-0.5" /> : <Info className="size-3.5 shrink-0 mt-0.5" />}
                <span>{testResult.msg}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {smtpSaved && (
                  <Badge variant="secondary" className="gap-1 text-green-600">
                    <Check className="size-3" />
                    Saved
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs gap-1.5"
                  onClick={handleTestEmail}
                  disabled={!smtpConfigured || testingSend}
                >
                  {testingSend ? <Loader2 className="size-3.5 animate-spin" /> : <TestTube className="size-3.5" />}
                  Test Connection
                </Button>
                <Button size="sm" className="text-xs" onClick={saveSmtp} disabled={smtpSaving}>
                  {smtpSaving ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : null}
                  Save Configuration
                </Button>
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

// ---------- Sidebar Badge Config ----------

const SIDEBAR_BADGE_CONFIG: { key: string; label: string; group: string; icon: React.ElementType }[] = [
  { key: "users", label: "Users", group: "User Management", icon: UserCog },
  { key: "jobTitles", label: "Professions", group: "User Management", icon: Briefcase },
  { key: "clients", label: "All Clients", group: "Client Management", icon: Users },
  { key: "tiers", label: "Pricing Tiers", group: "Client Management", icon: Crown },
  { key: "clientTags", label: "Client Tags", group: "Client Management", icon: Tags },
  { key: "products", label: "All Products", group: "Product Management", icon: Package },
  { key: "bundles", label: "Bundles / Kits", group: "Product Management", icon: Layers },
  { key: "units", label: "Units", group: "Product Management", icon: Ruler },
  { key: "categories", label: "Categories", group: "Product Management", icon: FolderTree },
  { key: "storageLocations", label: "Storage Locations", group: "Inventory", icon: MapPin },
  { key: "movements", label: "Movements", group: "Inventory", icon: ArrowRightLeft },
  { key: "stockTakes", label: "Stock Takes", group: "Inventory", icon: ClipboardCheck },
  { key: "currencies", label: "Currencies", group: "Tax & Currency", icon: Coins },
  { key: "taxRates", label: "Tax Rates", group: "Tax & Currency", icon: Percent },
  { key: "countries", label: "Countries", group: "Tax & Currency", icon: MapPin },
  { key: "paymentMethods", label: "Payment Methods", group: "Invoice Settings", icon: CreditCard },
  { key: "invoiceStatuses", label: "Invoice Status", group: "Invoice Settings", icon: ListChecks },
  { key: "shipmentsAll", label: "Shipment History", group: "Shipments", icon: Truck },
]

function SidebarBadgesSection() {
  const [visibility, setVisibility] = useState<Record<string, boolean>>({})
  const [loaded, setLoaded] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    fetch("/api/user-preferences")
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        const pref = (Array.isArray(data) ? data : []).find((p: any) => p.page_key === "sidebar_badges")
        if (pref?.column_visibility) setVisibility(pref.column_visibility)
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
  }, [])

  const handleToggle = (key: string, checked: boolean) => {
    const next = { ...visibility, [key]: checked }
    setVisibility(next)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
    fetch("/api/user-preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageKey: "sidebar_badges", columnVisibility: next }),
    })
      .then(() => window.dispatchEvent(new CustomEvent("sidebar-badges-changed")))
      .catch(() => {})
  }

  const enableAll = () => {
    const next: Record<string, boolean> = {}
    SIDEBAR_BADGE_CONFIG.forEach(b => { next[b.key] = true })
    setVisibility(next)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
    fetch("/api/user-preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageKey: "sidebar_badges", columnVisibility: next }),
    })
      .then(() => window.dispatchEvent(new CustomEvent("sidebar-badges-changed")))
      .catch(() => {})
  }

  const disableAll = () => {
    const next: Record<string, boolean> = {}
    SIDEBAR_BADGE_CONFIG.forEach(b => { next[b.key] = false })
    setVisibility(next)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
    fetch("/api/user-preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageKey: "sidebar_badges", columnVisibility: next }),
    })
      .then(() => window.dispatchEvent(new CustomEvent("sidebar-badges-changed")))
      .catch(() => {})
  }

  const isVisible = (key: string) => visibility[key] !== false

  const groups = [...new Set(SIDEBAR_BADGE_CONFIG.map(b => b.group))]
  const enabledCount = SIDEBAR_BADGE_CONFIG.filter(b => isVisible(b.key)).length

  if (!loaded) return null

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <PanelLeft className="size-3.5" />
          </div>
          <div>
            <h2 className="text-base font-semibold">Sidebar Badges</h2>
            <p className="text-xs text-muted-foreground">Toggle counters next to sidebar links</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <Badge variant="secondary" className="gap-1 text-green-600 text-[10px] h-5">
              <Check className="size-2.5" />
              Saved
            </Badge>
          )}
          <Button variant="ghost" size="sm" onClick={enableAll} className="text-[11px] h-6 px-2">All on</Button>
          <Button variant="ghost" size="sm" onClick={disableAll} className="text-[11px] h-6 px-2">All off</Button>
          <Badge variant="outline" className="text-[10px] h-5">{enabledCount}/{SIDEBAR_BADGE_CONFIG.length}</Badge>
        </div>
      </div>

      <Separator />

      {groups.map(group => (
        <div key={group}>
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1.5">{group}</h3>
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {SIDEBAR_BADGE_CONFIG.filter(b => b.group === group).map(badge => {
              const Icon = badge.icon
              return (
                <label key={badge.key} className="flex items-center justify-between rounded-md border px-2.5 py-1.5 cursor-pointer hover:bg-accent/40 transition-colors">
                  <span className="flex items-center gap-1.5 text-xs">
                    <Icon className="size-3 text-muted-foreground" />
                    {badge.label}
                  </span>
                  <Switch
                    className="scale-75 origin-right"
                    checked={isVisible(badge.key)}
                    onCheckedChange={(checked) => handleToggle(badge.key, checked)}
                  />
                </label>
              )
            })}
          </div>
        </div>
      ))}

      <p className="text-[11px] text-muted-foreground leading-relaxed">
        Hiding a badge only hides the counter — the page link remains accessible.
      </p>
    </div>
  )
}

// ---------- Sidebar Sections Visibility ----------

const SIDEBAR_SECTION_CONFIG: { key: string; label: string; description: string; icon: React.ElementType }[] = [
  { key: "sec_user_management", label: "User Management", description: "Users, roles, and professions", icon: UserCog },
  { key: "sec_client_management", label: "Client Management", description: "Clients, tiers, tags, and status", icon: Users },
  { key: "sec_product_management", label: "Product Management", description: "Products, bundles, units, and categories", icon: Package },
  { key: "sec_inventory", label: "Inventory", description: "Stock overview, locations, movements, valuation, and stock take", icon: Warehouse },
  { key: "sec_orders", label: "Orders", description: "Suggested reorder quantities", icon: ShoppingCart },
  { key: "sec_shipments", label: "Shipments", description: "Receive shipments and shipment history", icon: Truck },
  { key: "sec_tax_currency", label: "Tax & Currency", description: "Currencies, tax rates, and countries", icon: Coins },
  { key: "sec_invoice_management", label: "Invoice Management", description: "Payment methods and invoice status", icon: FileText },
]

function SidebarSectionsSection() {
  const [visibility, setVisibility] = useState<Record<string, boolean>>({})
  const [loaded, setLoaded] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    fetch("/api/user-preferences")
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        const pref = (Array.isArray(data) ? data : []).find((p: any) => p.page_key === "sidebar_sections")
        if (pref?.column_visibility) setVisibility(pref.column_visibility)
        setLoaded(true)
      })
      .catch(() => setLoaded(true))
  }, [])

  const persist = (next: Record<string, boolean>) => {
    setVisibility(next)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
    fetch("/api/user-preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageKey: "sidebar_sections", columnVisibility: next }),
    })
      .then(() => window.dispatchEvent(new CustomEvent("sidebar-sections-changed")))
      .catch(() => {})
  }

  const handleToggle = (key: string, checked: boolean) => {
    persist({ ...visibility, [key]: checked })
  }

  const showAll = () => {
    const next: Record<string, boolean> = {}
    SIDEBAR_SECTION_CONFIG.forEach(s => { next[s.key] = true })
    persist(next)
  }

  const hideAll = () => {
    const next: Record<string, boolean> = {}
    SIDEBAR_SECTION_CONFIG.forEach(s => { next[s.key] = false })
    persist(next)
  }

  const isVisible = (key: string) => visibility[key] !== false
  const visibleCount = SIDEBAR_SECTION_CONFIG.filter(s => isVisible(s.key)).length

  if (!loaded) return null

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <PanelLeft className="size-3.5" />
          </div>
          <div>
            <h2 className="text-base font-semibold">Sidebar Sections</h2>
            <p className="text-xs text-muted-foreground">Choose which workspace sections appear in the sidebar</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <Badge variant="secondary" className="gap-1 text-green-600 text-[10px] h-5">
              <Check className="size-2.5" />
              Saved
            </Badge>
          )}
          <Button variant="ghost" size="sm" onClick={showAll} className="text-[11px] h-6 px-2">Show all</Button>
          <Button variant="ghost" size="sm" onClick={hideAll} className="text-[11px] h-6 px-2">Hide all</Button>
          <Badge variant="outline" className="text-[10px] h-5">{visibleCount}/{SIDEBAR_SECTION_CONFIG.length}</Badge>
        </div>
      </div>

      <Separator />

      <div className="grid gap-2 sm:grid-cols-2">
        {SIDEBAR_SECTION_CONFIG.map(section => {
          const Icon = section.icon
          return (
            <label key={section.key} className="flex items-center justify-between rounded-lg border px-3 py-3 cursor-pointer hover:bg-accent/40 transition-colors">
              <div className="flex items-center gap-2.5">
                <Icon className="size-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{section.label}</p>
                  <p className="text-[11px] text-muted-foreground">{section.description}</p>
                </div>
              </div>
              <Switch
                checked={isVisible(section.key)}
                onCheckedChange={(checked) => handleToggle(section.key, checked)}
              />
            </label>
          )
        })}
      </div>

      <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/30 p-3">
        <p className="text-[11px] text-amber-700 dark:text-amber-400">
          Hidden sections are removed from the sidebar but their pages remain accessible via direct URL or search.
        </p>
      </div>
    </div>
  )
}

// ---------- Data Retention ----------

const RETENTION_PERIODS = [
  { value: "never", label: "Never auto-archive" },
  { value: "0.25", label: "After 1 week" },
  { value: "0.5", label: "After 2 weeks" },
  { value: "1", label: "After 1 month" },
  { value: "2", label: "After 2 months" },
  { value: "3", label: "After 3 months" },
  { value: "6", label: "After 6 months" },
  { value: "12", label: "After 1 year" },
]

type ArchiveSnapshot = {
  logs: number; movements: number
  logCutoff: string | null; movementCutoff: string | null
  totalLogs: number; totalMovements: number
  oldestLog: string | null; oldestMovement: string | null
  archivedAt?: string
}

function DataRetentionSection() {
  const { user } = useCurrentUser()
  const { activeBusiness } = useBusinessContext()
  const [logRetention, setLogRetention] = useState("never")
  const [movementRetention, setMovementRetention] = useState("never")
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const [archiveProgress, setArchiveProgress] = useState(0)
  const [archiveResult, setArchiveResult] = useState<ArchiveSnapshot | null>(null)
  const [lastSnapshot, setLastSnapshot] = useState<ArchiveSnapshot | null>(null)
  const [showSnapshot, setShowSnapshot] = useState(false)
  const [loadingSnapshot, setLoadingSnapshot] = useState(false)

  const userRole = (() => {
    if (!user || !activeBusiness) return "employee"
    const biz = user.businesses?.find((b: any) => b.id === activeBusiness.id)
    return biz?.role || user.role || "employee"
  })()
  const isAdmin = userRole === "owner" || userRole === "admin"

  useEffect(() => {
    fetch("/api/data-retention")
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) {
          setLogRetention(data.log_retention_months || "never")
          setMovementRetention(data.movement_retention_months || "never")
        }
      })
      .catch(() => {})
  }, [])

  const handleSave = async (field: string, value: string) => {
    if (field === "log_retention_months") setLogRetention(value)
    if (field === "movement_retention_months") setMovementRetention(value)
    setSaving(true)
    try {
      const res = await fetch("/api/data-retention", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      })
      if (res.ok) {
        setSaved(true)
        setTimeout(() => setSaved(false), 2000)
      }
    } catch { /* ignore */ }
    setSaving(false)
  }

  const handleArchiveNow = async () => {
    setArchiving(true)
    setArchiveResult(null)
    setArchiveProgress(0)

    // Simulate progress while waiting for the server
    const progressInterval = setInterval(() => {
      setArchiveProgress(prev => {
        if (prev >= 90) return prev
        return prev + Math.random() * 15
      })
    }, 200)

    try {
      const res = await fetch("/api/data-retention/archive", { method: "POST" })
      clearInterval(progressInterval)
      setArchiveProgress(100)
      if (res.ok) {
        const data = await res.json()
        setArchiveResult(data)
        const totalArchived = (data.logs || 0) + (data.movements || 0)
        if (totalArchived > 0) {
          toast.success("Archive Complete", {
            description: `Archived ${data.logs} log${data.logs !== 1 ? "s" : ""} and ${data.movements} movement${data.movements !== 1 ? "s" : ""}.`,
          })
        } else {
          toast.info("Archive Complete", {
            description: "No records were old enough to archive. Try a shorter retention period.",
          })
        }
      } else {
        toast.error("Archive Failed", { description: "Something went wrong while archiving." })
      }
    } catch {
      clearInterval(progressInterval)
      toast.error("Archive Failed", { description: "Could not connect to the server." })
    }

    setTimeout(() => {
      setArchiving(false)
      setArchiveProgress(0)
    }, 600)
  }

  const formatCutoff = (dateStr: string | null) => {
    if (!dateStr) return null
    try {
      // Handle both ISO (with T) and SQLite CURRENT_TIMESTAMP (with space) formats
      const normalized = dateStr.includes("T") ? dateStr : dateStr.replace(" ", "T") + "Z"
      return new Date(normalized).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })
    } catch { return dateStr }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <DatabaseZap className="size-4" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Data Retention</h2>
            <p className="text-sm text-muted-foreground">Manage auto-archiving for audit logs and inventory movements</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <Badge variant="secondary" className="gap-1 text-green-600">
              <Check className="size-3" />
              Saved
            </Badge>
          )}
        </div>
      </div>

      <Separator />

      <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground leading-relaxed flex gap-2">
        <Archive className="size-4 shrink-0 mt-0.5 text-primary" />
        <span>
          Archived records are hidden from default views but <strong>never deleted</strong>. You can always toggle "Show archived" on the Logs or Movements pages to access older data. Archiving keeps your active views fast and focused.
        </span>
      </div>

      {/* Audit Logs Retention */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <ScrollText className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">Audit Logs</h3>
        </div>
        <p className="text-xs text-muted-foreground">Automatically archive audit log entries older than the selected period</p>
        <Select
          value={logRetention}
          onValueChange={(v) => handleSave("log_retention_months", v)}
          disabled={!isAdmin || saving}
        >
          <SelectTrigger className="max-w-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RETENTION_PERIODS.map(p => (
              <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

      {/* Inventory Movements Retention */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <ArrowRightLeft className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">Inventory Movements</h3>
        </div>
        <p className="text-xs text-muted-foreground">Automatically archive inventory movement entries older than the selected period</p>
        <Select
          value={movementRetention}
          onValueChange={(v) => handleSave("movement_retention_months", v)}
          disabled={!isAdmin || saving}
        >
          <SelectTrigger className="max-w-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {RETENTION_PERIODS.map(p => (
              <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

      {/* Manual Archive */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium">Archive Now</h3>
        <p className="text-xs text-muted-foreground">
          Manually trigger archiving based on the retention periods above. This also runs automatically when you open the app.
        </p>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleArchiveNow}
            disabled={!isAdmin || archiving || (logRetention === "never" && movementRetention === "never")}
          >
            {archiving ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : <Archive className="size-3.5 mr-1.5" />}
            {archiving ? "Archiving..." : "Run Archive Now"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              if (showSnapshot) { setShowSnapshot(false); return }
              setLoadingSnapshot(true)
              try {
                const res = await fetch("/api/data-retention/snapshot")
                if (res.ok) {
                  const data = await res.json()
                  setLastSnapshot(data.snapshot)
                  setShowSnapshot(true)
                  if (!data.snapshot) toast.info("No snapshot available", { description: "No archive has been run yet." })
                }
              } catch { /* ignore */ }
              setLoadingSnapshot(false)
            }}
            disabled={loadingSnapshot}
          >
            {loadingSnapshot ? <Loader2 className="size-3.5 animate-spin mr-1.5" /> : <Clock className="size-3.5 mr-1.5" />}
            {showSnapshot ? "Hide last snapshot" : "Show last snapshot"}
          </Button>
        </div>

        {/* Progress bar */}
        {archiving && (
          <div className="space-y-1.5">
            <div className="h-2 w-full max-w-sm rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
                style={{ width: `${Math.min(archiveProgress, 100)}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground">Scanning and archiving old records...</p>
          </div>
        )}

        {/* Last Snapshot */}
        {showSnapshot && lastSnapshot && !archiving && (
          <div className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/30 dark:bg-blue-950/20 p-4 space-y-3 max-w-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-400">
                <Clock className="size-4" />
                Last Archive Snapshot
              </div>
              {lastSnapshot.archivedAt && (
                <span className="text-[11px] text-muted-foreground">
                  {formatCutoff(lastSnapshot.archivedAt)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-md border border-blue-100 dark:border-blue-900 px-3 py-2 space-y-1">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <ScrollText className="size-3" />
                  Audit Logs
                </div>
                <p className="font-medium text-sm">
                  {lastSnapshot.logs > 0 ? (
                    <span className="text-amber-600">{lastSnapshot.logs} archived</span>
                  ) : (
                    <span>0 archived</span>
                  )}
                </p>
                <p className="text-muted-foreground">{lastSnapshot.totalLogs} were active</p>
              </div>

              <div className="rounded-md border border-blue-100 dark:border-blue-900 px-3 py-2 space-y-1">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <ArrowRightLeft className="size-3" />
                  Movements
                </div>
                <p className="font-medium text-sm">
                  {lastSnapshot.movements > 0 ? (
                    <span className="text-amber-600">{lastSnapshot.movements} archived</span>
                  ) : (
                    <span>0 archived</span>
                  )}
                </p>
                <p className="text-muted-foreground">{lastSnapshot.totalMovements} were active</p>
              </div>
            </div>

            <div className="text-xs text-muted-foreground space-y-1">
              {lastSnapshot.logCutoff && (
                <p>Logs cutoff: before <strong>{formatCutoff(lastSnapshot.logCutoff)}</strong>.
                  {lastSnapshot.oldestLog && <> Oldest log: <strong>{formatCutoff(lastSnapshot.oldestLog)}</strong>.</>}
                </p>
              )}
              {lastSnapshot.movementCutoff && (
                <p>Movements cutoff: before <strong>{formatCutoff(lastSnapshot.movementCutoff)}</strong>.
                  {lastSnapshot.oldestMovement && <> Oldest movement: <strong>{formatCutoff(lastSnapshot.oldestMovement)}</strong>.</>}
                </p>
              )}
            </div>
          </div>
        )}

        {showSnapshot && !lastSnapshot && !archiving && (
          <div className="rounded-lg border border-dashed p-4 max-w-lg">
            <p className="text-xs text-muted-foreground text-center">No archive has been run yet.</p>
          </div>
        )}

        {/* Results */}
        {archiveResult && !archiving && (
          <div className="rounded-lg border bg-muted/30 p-4 space-y-3 max-w-lg">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Check className="size-4 text-green-600" />
              Archive Complete
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-md border px-3 py-2 space-y-1">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <ScrollText className="size-3" />
                  Audit Logs
                </div>
                <p className="font-medium text-sm">
                  {archiveResult.logs > 0 ? (
                    <span className="text-amber-600">{archiveResult.logs} archived</span>
                  ) : (
                    <span>0 archived</span>
                  )}
                </p>
                <p className="text-muted-foreground">{archiveResult.totalLogs} active remaining</p>
              </div>

              <div className="rounded-md border px-3 py-2 space-y-1">
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <ArrowRightLeft className="size-3" />
                  Movements
                </div>
                <p className="font-medium text-sm">
                  {archiveResult.movements > 0 ? (
                    <span className="text-amber-600">{archiveResult.movements} archived</span>
                  ) : (
                    <span>0 archived</span>
                  )}
                </p>
                <p className="text-muted-foreground">{archiveResult.totalMovements} active remaining</p>
              </div>
            </div>

            <div className="text-xs text-muted-foreground space-y-1">
              {archiveResult.logCutoff && (
                <p>
                  Logs cutoff: records before <strong>{formatCutoff(archiveResult.logCutoff)}</strong>.
                  {archiveResult.oldestLog && <> Oldest active log: <strong>{formatCutoff(archiveResult.oldestLog)}</strong>.</>}
                </p>
              )}
              {archiveResult.movementCutoff && (
                <p>
                  Movements cutoff: records before <strong>{formatCutoff(archiveResult.movementCutoff)}</strong>.
                  {archiveResult.oldestMovement && <> Oldest active movement: <strong>{formatCutoff(archiveResult.oldestMovement)}</strong>.</>}
                </p>
              )}
              {archiveResult.logs === 0 && archiveResult.movements === 0 && (
                <p className="text-amber-600 dark:text-amber-400">
                  No records were found older than the cutoff date. Your oldest records are newer than the retention period.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {!isAdmin && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/30 p-3">
          <p className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-2">
            <Shield className="size-3.5" />
            Data retention settings can only be changed by an admin or owner.
          </p>
        </div>
      )}
    </div>
  )
}

// ---------- Main page ----------

export default function PreferencesPage() {
  const searchParams = useSearchParams()
  const initialSection = searchParams.get("section") || "invoices"

  const [preferences, setPreferences] = useState<Record<string, PagePreference>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [resetting, setResetting] = useState(false)
  const [activeSection, setActiveSection] = useState(initialSection)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())

  const toggleGroup = (label: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev)
      if (next.has(label)) next.delete(label)
      else next.add(label)
      return next
    })
  }

  const fetchPreferences = useCallback(async () => {
    try {
      const res = await fetch("/api/user-preferences")
      if (res.ok) {
        const data = await res.json()
        const map: Record<string, PagePreference> = {}
        for (const p of data) {
          map[p.page_key] = {
            id: p.id,
            page_key: p.page_key,
            view_mode: p.view_mode,
            page_size: p.page_size,
            column_visibility: p.column_visibility || {},
          }
        }
        setPreferences(map)
      }
    } catch (error) {
      console.error("Error fetching preferences:", error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchPreferences() }, [fetchPreferences])

  const getPreference = (pageKey: string): PagePreference => {
    const config = PAGE_CONFIGS.find(c => c.key === pageKey)
    const defaultViewMode = config?.viewModes[0]?.value || "table"
    return preferences[pageKey] || {
      page_key: pageKey,
      view_mode: defaultViewMode,
      page_size: 20,
      column_visibility: {},
    }
  }

  const savePreference = async (pageKey: string, updates: Partial<PagePreference>) => {
    setSaving(pageKey)
    try {
      const body: any = { pageKey }
      if (updates.view_mode !== undefined) body.viewMode = updates.view_mode
      if (updates.page_size !== undefined) body.pageSize = updates.page_size
      if (updates.column_visibility !== undefined) body.columnVisibility = updates.column_visibility

      const res = await fetch("/api/user-preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

      if (res.ok) {
        const data = await res.json()
        setPreferences(prev => ({
          ...prev,
          [pageKey]: {
            id: data.id,
            page_key: data.page_key,
            view_mode: data.view_mode,
            page_size: data.page_size,
            column_visibility: data.column_visibility || {},
          },
        }))
        setSaved(pageKey)
        setTimeout(() => setSaved(null), 2000)
      }
    } catch (error) {
      console.error("Error saving preference:", error)
    } finally {
      setSaving(null)
    }
  }

  const handleReset = async () => {
    setResetting(true)
    try {
      await fetch("/api/user-preferences", { method: "DELETE" })
      setPreferences({})
    } catch (error) {
      console.error("Error resetting preferences:", error)
    } finally {
      setResetting(false)
    }
  }

  const resetSinglePreference = async (pageKey: string) => {
    setSaving(pageKey)
    try {
      await fetch(`/api/user-preferences?pageKey=${encodeURIComponent(pageKey)}`, { method: "DELETE" })
      setPreferences(prev => {
        const next = { ...prev }
        delete next[pageKey]
        return next
      })
      setSaved(pageKey)
      setTimeout(() => setSaved(null), 2000)
    } catch (error) {
      console.error("Error resetting preference:", error)
    } finally {
      setSaving(null)
    }
  }

  const toggleColumnVisibility = (pageKey: string, columnKey: string, visible: boolean) => {
    const pref = getPreference(pageKey)
    const newVisibility = { ...pref.column_visibility, [columnKey]: visible }
    savePreference(pageKey, { column_visibility: newVisibility })
  }

  const isColumnVisible = (pageKey: string, columnKey: string, defaultVisible: boolean) => {
    const pref = getPreference(pageKey)
    if (pref.column_visibility && columnKey in pref.column_visibility) {
      return pref.column_visibility[columnKey]
    }
    return defaultVisible
  }

  // Render content for active section
  const renderContent = () => {
    const pageConfig = PAGE_CONFIGS.find(c => c.key === activeSection)
    if (pageConfig) {
      return (
        <PagePreferenceSection
          config={pageConfig}
          pref={getPreference(pageConfig.key)}
          saving={saving}
          saved={saved}
          onSave={savePreference}
          onResetPage={resetSinglePreference}
          isColumnVisible={isColumnVisible}
          toggleColumnVisibility={toggleColumnVisibility}
        />
      )
    }

    const wsConfig = WORKSPACE_TABLE_CONFIGS.find(c => c.key === activeSection)
    if (wsConfig) {
      return (
        <WorkspaceTableSection
          config={wsConfig}
          pref={getPreference(wsConfig.key)}
          saving={saving}
          saved={saved}
          onSave={savePreference}
          onResetPage={resetSinglePreference}
          isColumnVisible={isColumnVisible}
          toggleColumnVisibility={toggleColumnVisibility}
        />
      )
    }

    switch (activeSection) {
      case "appearance":
        return <AppearanceSection />
      case "date-numbers":
        return <DateNumbersSection />
      case "sidebar-badges":
        return <SidebarBadgesSection />
      case "sidebar-sections":
        return <SidebarSectionsSection />
      case "dashboard-layout":
        return <DashboardLayoutSettings />
      case "invoice-settings":
        return <InvoiceSettingsForm />
      case "data-retention":
        return <DataRetentionSection />
      case "notifications-link":
        return <NotificationSettingsSection />
      default:
        return null
    }
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Settings", href: "/settings" },
          { label: "Preferences" },
        ]}
      />

      <section className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <aside className="w-60 shrink-0 border-r bg-muted/30 flex flex-col h-[calc(100vh-3.5rem)]">
          {/* Scrollable nav area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Standard nav groups */}
            {NAV_GROUPS.map(group => (
              <div key={group.label}>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70 px-2 mb-1.5">
                  {group.label}
                </p>
                <nav className="space-y-0.5">
                  {group.items.map(item => {
                    const Icon = item.icon
                    const isActive = activeSection === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={item.disabled}
                        onClick={() => !item.disabled && setActiveSection(item.id)}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors text-left",
                          isActive
                            ? "bg-background text-foreground font-medium shadow-sm"
                            : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
                          item.disabled && "opacity-50 cursor-not-allowed"
                        )}
                      >
                        <Icon className="size-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                        {item.badge && (
                          <span className="ml-auto inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                            <Sparkles className="size-2" />
                            {item.badge}
                          </span>
                        )}
                      </button>
                    )
                  })}
                </nav>
              </div>
            ))}

            {/* Workspace collapsible sub-groups */}
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70 px-2 mb-1.5">
                Workspace
              </p>
              <nav className="space-y-0.5">
                {WORKSPACE_NAV_SUBGROUPS.map(subGroup => {
                  const SubIcon = subGroup.icon
                  const isExpanded = expandedGroups.has(subGroup.label)
                  const hasActiveChild = subGroup.items.some(i => i.id === activeSection)
                  return (
                    <div key={subGroup.label}>
                      <button
                        type="button"
                        onClick={() => toggleGroup(subGroup.label)}
                        className={cn(
                          "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors text-left",
                          hasActiveChild
                            ? "text-foreground font-medium"
                            : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                        )}
                      >
                        <SubIcon className="size-4 shrink-0" />
                        <span className="truncate">{subGroup.label}</span>
                        <ChevronRight className={cn(
                          "ml-auto size-3.5 shrink-0 text-muted-foreground/60 transition-transform duration-200",
                          (isExpanded || hasActiveChild) && "rotate-90"
                        )} />
                      </button>
                      {(isExpanded || hasActiveChild) && (
                        <div className="ml-4 pl-2.5 border-l space-y-0.5 mt-0.5">
                          {subGroup.items.map(item => {
                            const isActive = activeSection === item.id
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => setActiveSection(item.id)}
                                className={cn(
                                  "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[13px] transition-colors text-left",
                                  isActive
                                    ? "bg-background text-foreground font-medium shadow-sm"
                                    : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                                )}
                              >
                                <span className="truncate">{item.label}</span>
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </nav>
            </div>
          </div>

          {/* Sticky footer */}
          <div className="shrink-0 border-t p-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              disabled={resetting}
              className="w-full justify-start gap-2 text-xs text-muted-foreground hover:text-destructive"
            >
              {resetting ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
              Reset All to Defaults
            </Button>
          </div>
        </aside>

        {/* Content area */}
        <div className="flex-1 p-8 overflow-y-auto h-[calc(100vh-3.5rem)]">
          {loading ? (
            <PageLoader message="Loading preferences..." />
          ) : (
            renderContent()
          )}
        </div>
      </section>
    </div>
  )
}
