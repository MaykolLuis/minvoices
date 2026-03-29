import {
  DollarSign, AlertTriangle, TrendingUp, Package, ShieldAlert, Warehouse,
  Users, FileText, ShoppingBag, Star, CreditCard, BarChart3, Clock, Layers,
  Zap, PieChart, Calendar, ArrowUpDown, Archive, type LucideIcon,
} from "lucide-react"

export type DashboardSection = "overview" | "financial" | "inventory"

export interface DashboardGadget {
  id: string
  name: string
  description: string
  icon: LucideIcon
  defaultVisible: boolean
  section: DashboardSection
  /** Which grid row this gadget belongs to by default */
  row: number
  /** How many columns this gadget spans (out of 4) */
  colSpan: number
}

export interface DashboardSectionMeta {
  id: DashboardSection
  label: string
  description: string
  href: string
}

export const DASHBOARD_SECTIONS: DashboardSectionMeta[] = [
  { id: "overview", label: "Overview", description: "Main dashboard with KPIs, invoices, clients, and activity", href: "/dashboard" },
  { id: "financial", label: "Financial", description: "Revenue trends, profit margins, and client revenue breakdown", href: "/dashboard/financial" },
  { id: "inventory", label: "Inventory", description: "Stock levels, movements chart, low stock, and stale products", href: "/dashboard/inventory" },
]

export const DASHBOARD_GADGETS: DashboardGadget[] = [
  // ─── Overview ────────────────────────────────────────────────
  // Row 1: KPI cards (4 columns)
  { id: "kpi_unpaid", name: "Unpaid Invoices", description: "Total unpaid invoice amount with count", icon: DollarSign, defaultVisible: true, section: "overview", row: 1, colSpan: 1 },
  { id: "kpi_overdue", name: "Overdue", description: "Total overdue invoice amount with count", icon: AlertTriangle, defaultVisible: true, section: "overview", row: 1, colSpan: 1 },
  { id: "kpi_income", name: "Income This Month", description: "Income for the current month vs last month", icon: TrendingUp, defaultVisible: true, section: "overview", row: 1, colSpan: 1 },
  { id: "kpi_yoy", name: "YoY Change", description: "Year-over-year income comparison", icon: TrendingUp, defaultVisible: true, section: "overview", row: 1, colSpan: 1 },
  // Row 2: More KPI cards
  { id: "kpi_inventory", name: "Inventory Value", description: "Total value of physical inventory at cost", icon: Warehouse, defaultVisible: true, section: "overview", row: 2, colSpan: 1 },
  { id: "kpi_low_stock", name: "Low Stock", description: "Products below their low stock threshold", icon: Package, defaultVisible: true, section: "overview", row: 2, colSpan: 1 },
  { id: "kpi_out_of_stock", name: "Out of Stock", description: "Products with zero stock on hand", icon: ShieldAlert, defaultVisible: true, section: "overview", row: 2, colSpan: 1 },
  { id: "kpi_clients", name: "Clients", description: "Total active clients with product/invoice counts", icon: Users, defaultVisible: true, section: "overview", row: 2, colSpan: 1 },
  // Row 3: Summary cards
  { id: "invoice_summary", name: "Invoice Summary", description: "Quick overview of all invoices with unpaid/overdue badges", icon: FileText, defaultVisible: true, section: "overview", row: 3, colSpan: 2 },
  { id: "products_bundles", name: "Products & Bundles", description: "Product type breakdown, bundle stats, and top categories", icon: Layers, defaultVisible: true, section: "overview", row: 3, colSpan: 2 },
  // Row 4: Overdue + Cashflow + Quick Actions
  { id: "overdue_clients", name: "Top Overdue Clients", description: "Clients with the highest overdue amounts", icon: AlertTriangle, defaultVisible: true, section: "overview", row: 4, colSpan: 2 },
  { id: "cashflow", name: "Cashflow Forecast", description: "Expected vs overdue incoming payments (30 days)", icon: Clock, defaultVisible: true, section: "overview", row: 4, colSpan: 1 },
  { id: "quick_actions", name: "Quick Actions", description: "Shortcuts to create invoices, add products, etc.", icon: Zap, defaultVisible: true, section: "overview", row: 4, colSpan: 1 },
  // Row 5: Tables
  { id: "recent_invoices", name: "Recent Invoices", description: "Latest invoices with quick status change actions", icon: FileText, defaultVisible: true, section: "overview", row: 5, colSpan: 2 },
  { id: "best_products", name: "Best Selling Products", description: "Top products by sales volume with period filter", icon: ShoppingBag, defaultVisible: true, section: "overview", row: 5, colSpan: 2 },
  // Row 6: Analytics
  { id: "best_clients", name: "Best Clients", description: "Top clients by revenue with period filter", icon: Star, defaultVisible: true, section: "overview", row: 6, colSpan: 1 },
  { id: "payment_methods", name: "Payment Methods", description: "Invoice distribution by payment method (donut chart)", icon: CreditCard, defaultVisible: true, section: "overview", row: 6, colSpan: 1 },
  { id: "recent_activity", name: "Recent Activity", description: "Latest audit log entries", icon: BarChart3, defaultVisible: true, section: "overview", row: 6, colSpan: 1 },

  // ─── Financial ───────────────────────────────────────────────
  { id: "fin_kpi_total_revenue", name: "Total Revenue", description: "All-time revenue from paid invoices", icon: DollarSign, defaultVisible: true, section: "financial", row: 1, colSpan: 1 },
  { id: "fin_kpi_avg_invoice", name: "Avg Invoice", description: "Average value per paid invoice", icon: BarChart3, defaultVisible: true, section: "financial", row: 1, colSpan: 1 },
  { id: "fin_kpi_gross_profit", name: "Gross Profit", description: "Monthly revenue minus cost of goods", icon: TrendingUp, defaultVisible: true, section: "financial", row: 1, colSpan: 1 },
  { id: "fin_kpi_profit_margin", name: "Profit Margin", description: "Gross profit as a percentage of revenue", icon: PieChart, defaultVisible: true, section: "financial", row: 1, colSpan: 1 },
  { id: "fin_period_summary", name: "Period Summary", description: "Revenue for this week, month, quarter, and year", icon: Calendar, defaultVisible: true, section: "financial", row: 2, colSpan: 4 },
  { id: "fin_revenue_by_month", name: "Revenue by Month", description: "Monthly revenue bar chart with year comparison", icon: BarChart3, defaultVisible: true, section: "financial", row: 3, colSpan: 2 },
  { id: "fin_revenue_by_year", name: "Revenue by Year", description: "Yearly revenue bar chart", icon: BarChart3, defaultVisible: true, section: "financial", row: 3, colSpan: 2 },
  { id: "fin_revenue_by_client", name: "Revenue by Client", description: "Top 10 clients by revenue with share percentages", icon: Users, defaultVisible: true, section: "financial", row: 4, colSpan: 4 },

  // ─── Inventory ───────────────────────────────────────────────
  { id: "inv_kpi_value", name: "Inventory Value", description: "Total inventory value at cost with product/unit counts", icon: Warehouse, defaultVisible: true, section: "inventory", row: 1, colSpan: 1 },
  { id: "inv_kpi_low_stock", name: "Low Stock Count", description: "Number of products below their stock threshold", icon: AlertTriangle, defaultVisible: true, section: "inventory", row: 1, colSpan: 1 },
  { id: "inv_kpi_stale", name: "Stale Products", description: "Products with no sales in 90+ days", icon: Archive, defaultVisible: true, section: "inventory", row: 1, colSpan: 1 },
  { id: "inv_movements_chart", name: "Stock Movements", description: "In/out stock movement chart with time range selector", icon: ArrowUpDown, defaultVisible: true, section: "inventory", row: 2, colSpan: 4 },
  { id: "inv_low_stock_table", name: "Low Stock Products", description: "Products below threshold with quick actions", icon: AlertTriangle, defaultVisible: true, section: "inventory", row: 3, colSpan: 2 },
  { id: "inv_top_movers", name: "Top Moving Products", description: "Most sold and received products in the period", icon: TrendingUp, defaultVisible: true, section: "inventory", row: 3, colSpan: 2 },
  { id: "inv_stale_products", name: "Stale Products Table", description: "Products not sold in 90+ days with tied-up value", icon: Archive, defaultVisible: true, section: "inventory", row: 4, colSpan: 4 },
]

export function getGadgetsForSection(section: DashboardSection): DashboardGadget[] {
  return DASHBOARD_GADGETS.filter(g => g.section === section)
}

export function getDefaultOrder(section: DashboardSection): string[] {
  return getGadgetsForSection(section).map(g => g.id)
}

export function getGadgetById(id: string): DashboardGadget | undefined {
  return DASHBOARD_GADGETS.find(g => g.id === id)
}

// Legacy compat for overview
export const DEFAULT_GADGET_ORDER = getDefaultOrder("overview")
