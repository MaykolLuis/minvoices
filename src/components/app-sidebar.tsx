"use client"

import * as React from "react"
import {
  AlertTriangle,
  BookOpen,
  Box,
  CircleUser,
  Clock,
  ClipboardList,
  Coins,
  FileText,
  Layers,
  LucideUserCircle,
  Package,
  SquareTerminal,
  UserCircle,
  Users,
  Users2,
  UsersRound,
  Wallet,
  Truck,
  Warehouse,
  ShoppingCart,
  ClipboardCheck,
  BarChart3,
} from "lucide-react"

import { NavMain } from "@/components/nav-main"
import { NavWorkspace, type WorkspaceNavItem } from "@/components/nav-workspace"
import { NavUser } from "@/components/nav-user"
import { BusinessSwitcher } from "@/components/business-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"

interface WorkspaceCounts {
  users: number
  jobTitles: number
  clients: number
  tiers: number
  clientTags: number
  clientStatuses: number
  products: number
  units: number
  categories: number
  currencies: number
  taxRates: number
  countries: number
  paymentMethods: number
  invoiceStatuses: number
  storageLocations: number
  movements: number
  shipments: number
  shipmentsAll: number
  stockTakes: number
  bundles: number
}

function buildWorkspaceNav(counts: WorkspaceCounts, lowStockCount: number = 0, outOfStockCount: number = 0, badgeVisibility: Record<string, boolean> = {}, reorderSuggestionsEnabled: boolean = false): WorkspaceNavItem[] {
  const b = (key: string, value: number) => badgeVisibility[key] === false ? undefined : value
  return [
    {
      name: "User Management",
      url: "/users",
      icon: Users2,
      items: [
        { title: "Users", url: "/users", badge: b("users", counts.users) },
        { title: "Roles", url: "/users/roles" },
        { title: "Professions", url: "/users/job-titles", badge: b("jobTitles", counts.jobTitles) },
      ],
    },
    {
      name: "Client Management",
      url: "/clients-management",
      icon: CircleUser,
      items: [
        { title: "All Clients", url: "/clients-management/clients", badge: b("clients", counts.clients) },
        { title: "Pricing Tiers", url: "/clients-management/tiers", badge: b("tiers", counts.tiers) },
        { title: "Client Status", url: "/clients-management/status" },
        { title: "Client Tags", url: "/clients-management/tags", badge: b("clientTags", counts.clientTags) },
      ],
    },
    {
      name: "Product Management",
      url: "/products-management",
      icon: Package,
      items: [
        { title: "All Products", url: "/products-management/products", badge: b("products", counts.products) },
        { title: "Bundles / Kits", url: "/products-management/bundles", badge: b("bundles", counts.bundles) },
        { title: "Units", url: "/products-management/units", badge: b("units", counts.units) },
        { title: "Categories", url: "/products-management/categories", badge: b("categories", counts.categories) },
      ],
    },
    {
      name: "Inventory",
      url: "/inventory",
      icon: Warehouse,
      items: [
        { title: "Stock Overview", url: "/inventory/stock" },
        { title: "Stock History", url: "/inventory/stock-history" },
        { title: "Locations", url: "/inventory/locations", badge: b("storageLocations", counts.storageLocations) },
        { title: "Movements", url: "/inventory/movements", badge: b("movements", counts.movements) },
        { title: "Valuation", url: "/inventory/valuation" },
        { title: "Stock Take", url: "/inventory/stock-take", badge: b("stockTakes", counts.stockTakes) },
        ...(lowStockCount > 0 ? [{ title: "Low Stock", url: "/inventory/stock?filter=low-stock", badge: lowStockCount }] : []),
        ...(outOfStockCount > 0 ? [{ title: "Out of Stock", url: "/inventory/stock?filter=out-of-stock", badge: outOfStockCount }] : []),
      ],
    },
    ...(reorderSuggestionsEnabled ? [{
      name: "Orders",
      url: "/inventory/suggested-orders",
      icon: ShoppingCart,
      items: [
        { title: "Suggestions", url: "/inventory/suggested-orders" },
      ],
    }] : []),
    {
      name: "Shipments",
      url: "/inventory/receive",
      icon: Truck,
      items: [
        { title: "Receive Shipment", url: "/inventory/receive" },
        { title: "Shipment History", url: "/inventory/receive/history", badge: b("shipmentsAll", counts.shipmentsAll) },
      ],
    },
    {
      name: "Tax & Currency",
      url: "/finance",
      icon: Coins,
      items: [
        { title: "Currencies", url: "/finance/currencies", badge: b("currencies", counts.currencies) },
        { title: "Tax Rates", url: "/finance/taxes", badge: b("taxRates", counts.taxRates) },
        { title: "Countries", url: "/finance/countries", badge: b("countries", counts.countries) },
      ],
    },
    {
      name: "Invoice Management",
      url: "/finance/payment-methods",
      icon: FileText,
      items: [
        { title: "Payment Methods", url: "/finance/payment-methods", badge: b("paymentMethods", counts.paymentMethods) },
        { title: "Invoice Status", url: "/finance/invoice-status", badge: b("invoiceStatuses", counts.invoiceStatuses) },
      ],
    },
  ]
}

interface ProductCategory {
  id: string
  name: string
  parent_id: string | null
  is_active: number
  productCount?: number
}

function buildCategoryTree(
  categories: ProductCategory[],
  parentId: string | null = null,
  depth: number = 0,
): { title: string; url: string; badge?: number }[] {
  const items: { title: string; url: string; badge?: number }[] = []
  const children = categories
    .filter(c => c.parent_id === parentId && c.is_active === 1)
    .sort((a, b) => a.name.localeCompare(b.name))

  for (const cat of children) {
    const indent = depth > 0 ? "└ " : ""
    items.push({
      title: `${indent}${cat.name}`,
      url: `/products?category=${cat.id}`,
      badge: cat.productCount,
    })
    // Recursively add subcategories
    items.push(...buildCategoryTree(categories, cat.id, depth + 1))
  }
  return items
}

interface ClientTagNav {
  id: string
  name: string
  color: string
  clientCount: number
}

interface InvoiceStatusNav {
  id: string
  name: string
  color: string
  invoiceCount?: number
}

interface SmartFilterCounts {
  overdue: number
  due_soon: number
  unpaid: number
}

type AppSidebarProps = React.ComponentProps<typeof Sidebar> & {
  user: {
    name: string
    email: string
    avatar?: string
  }
  businesses?: {
    id?: string
    name: string
    segment?: string
    logo?: React.ElementType
  }[]
  userRole?: string
  onBusinessCreated?: () => void
  activeBusiness?: { id: string; name: string; segment?: string } | null
  onBusinessSwitch?: (business: { id: string; name: string; segment?: string }) => void
  productCategories?: ProductCategory[]
  clientTags?: ClientTagNav[]
  invoiceStatuses?: InvoiceStatusNav[]
  smartFilterCounts?: SmartFilterCounts
  workspaceCounts?: WorkspaceCounts
  lowStockCount?: number
  outOfStockCount?: number
  reorderSuggestionsEnabled?: boolean
  badgeVisibility?: Record<string, boolean>
  sectionVisibility?: Record<string, boolean>
}

export function AppSidebar({
  user,
  businesses = [],
  userRole,
  onBusinessCreated,
  activeBusiness,
  onBusinessSwitch,
  productCategories = [],
  clientTags = [],
  invoiceStatuses = [],
  smartFilterCounts = { overdue: 0, due_soon: 0, unpaid: 0 },
  workspaceCounts = { users: 0, jobTitles: 0, clients: 0, tiers: 0, clientTags: 0, clientStatuses: 0, products: 0, units: 0, categories: 0, currencies: 0, taxRates: 0, countries: 0, paymentMethods: 0, invoiceStatuses: 0, storageLocations: 0, movements: 0, shipments: 0, shipmentsAll: 0, stockTakes: 0, bundles: 0 },
  lowStockCount = 0,
  outOfStockCount = 0,
  reorderSuggestionsEnabled = false,
  badgeVisibility = {},
  sectionVisibility = {},
  ...props
}: AppSidebarProps) {
  // Build navMain with dynamic invoice statuses + smart filters
  const dynamicNavMain = React.useMemo(() => {
    // Build invoice sub-items: "Browse Invoices" + real statuses + smart filters
    const invoiceItems: { title: string; url: string; color?: string; icon?: string; badge?: number; separator?: boolean }[] = [
      { title: "Browse Invoices", url: "/invoices" },
    ]
    for (const status of invoiceStatuses) {
      invoiceItems.push({
        title: status.name,
        url: `/invoices?status=${status.id}`,
        color: status.color,
        badge: status.invoiceCount,
      })
    }
    // Smart filters separator and items
    if (smartFilterCounts.overdue > 0 || smartFilterCounts.due_soon > 0 || smartFilterCounts.unpaid > 0) {
      invoiceItems.push({ title: "__separator__", url: "", separator: true })
      if (smartFilterCounts.overdue > 0) {
        invoiceItems.push({ title: "Overdue", url: "/invoices?filter=overdue", icon: "overdue", badge: smartFilterCounts.overdue })
      }
      if (smartFilterCounts.due_soon > 0) {
        invoiceItems.push({ title: "Due Soon", url: "/invoices?filter=due_soon", icon: "due_soon", badge: smartFilterCounts.due_soon })
      }
      if (smartFilterCounts.unpaid > 0) {
        invoiceItems.push({ title: "Unpaid", url: "/invoices?filter=unpaid", icon: "unpaid", badge: smartFilterCounts.unpaid })
      }
    }

    return [
      {
        title: "Dashboard",
        url: "/dashboard",
        icon: SquareTerminal,
        items: [
          { title: "Overview", url: "/dashboard" },
          { title: "Financial", url: "/dashboard/financial" },
          { title: "Inventory", url: "/dashboard/inventory" },
        ],
      },
      {
        title: "Clients",
        url: "/clients",
        icon: CircleUser,
        items: [
          { title: "Browse Clients", url: "/clients" },
          ...clientTags.map(tag => ({
            title: tag.name,
            url: `/clients?tag=${tag.id}`,
            color: tag.color,
            badge: tag.clientCount,
          })),
        ],
      },
      {
        title: "Products",
        url: "/products",
        icon: Package,
        items: [
          { title: "Browse Products", url: "/products" },
          { title: "Bundles / Kits", url: "/products?type=bundle", badge: workspaceCounts.bundles },
          ...buildCategoryTree(productCategories),
        ],
      },
      {
        title: "Invoices",
        url: "/invoices",
        icon: ClipboardList,
        items: invoiceItems,
      },
      {
        title: "Reports",
        url: "/reports/revenue",
        icon: BarChart3,
        items: [
          { title: "Revenue", url: "/reports/revenue" },
          { title: "Sales", url: "/reports/sales" },
          { title: "Gross Margin", url: "/reports/margin" },
          { title: "Generate Report", url: "/reports/generate" },
        ],
      },
      {
        title: "Knowledgebase",
        url: "#",
        icon: BookOpen,
        items: [
          { title: "Introduction", url: "#" },
          { title: "Get Started", url: "#" },
          { title: "Changelog", url: "#" },
        ],
      },
    ]
  }, [invoiceStatuses, smartFilterCounts, clientTags, productCategories])

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <BusinessSwitcher
          businesses={businesses}
          canSwitch={businesses.length > 1 || userRole !== "employee"}
          isOwner={userRole === "owner"}
          onBusinessCreated={onBusinessCreated}
          activeBusiness={activeBusiness}
          onBusinessSwitch={onBusinessSwitch}
        />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={dynamicNavMain} />
        {userRole !== "employee" && <NavWorkspace items={buildWorkspaceNav(workspaceCounts, lowStockCount, outOfStockCount, badgeVisibility, reorderSuggestionsEnabled).filter(section => {
          const keyMap: Record<string, string> = {
            "User Management": "sec_user_management",
            "Client Management": "sec_client_management",
            "Product Management": "sec_product_management",
            "Inventory": "sec_inventory",
            "Orders": "sec_orders",
            "Shipments": "sec_shipments",
            "Tax & Currency": "sec_tax_currency",
            "Invoice Management": "sec_invoice_management",
          }
          const sectionKey = keyMap[section.name]
          return !sectionKey || sectionVisibility[sectionKey] !== false
        })} />}
      </SidebarContent>
      <SidebarFooter>
        <NavUser user={user} userRole={userRole} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
