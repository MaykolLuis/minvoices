"use client"

import { Button } from "@/components/ui/button"
import { Download, Upload, PlusIcon } from "lucide-react"
import { useState } from "react"
import { ProductAddDrawer } from "./product-add-drawer"
import { ProductImportDialog } from "./product-import-dialog"
import { exportToCsv } from "@/lib/export-csv"

interface ProductsPageHeaderProps {
  userRole: string
  onRefresh?: () => void
  products?: any[]
}

export function ProductsPageHeader({ userRole, onRefresh, products = [] }: ProductsPageHeaderProps) {
  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState(false)
  const [isImportOpen, setIsImportOpen] = useState(false)
  const canManageProducts = userRole === "owner" || userRole === "admin"

  const handleSuccess = () => {
    onRefresh?.()
  }

  const handleExportCsv = () => {
    if (products.length === 0) return
    exportToCsv("products", products, [
      { key: "name", header: "name", accessor: (p: any) => p.name },
      { key: "type", header: "type", accessor: (p: any) => p.type },
      { key: "sku", header: "sku", accessor: (p: any) => p.sku },
      { key: "description", header: "description", accessor: (p: any) => p.description },
      { key: "unit_price", header: "unit_price", accessor: (p: any) => p.default_unit_price ?? p.price },
      { key: "cost_price", header: "cost_price", accessor: (p: any) => p.cost_price },
      { key: "currency_code", header: "currency_code", accessor: (p: any) => p.currency_code },
      { key: "category", header: "category", accessor: (p: any) => p.category_name },
      { key: "unit", header: "unit", accessor: (p: any) => p.unit_abbreviation || p.unit_name },
      { key: "tax_rate", header: "tax_rate", accessor: (p: any) => p.tax_rate_name },
      { key: "track_inventory", header: "track_inventory", accessor: (p: any) => p.track_inventory ? "true" : "false" },
      { key: "opening_stock_qty", header: "opening_stock_qty", accessor: (p: any) => p.stock_on_hand },
      { key: "opening_stock_location", header: "opening_stock_location", accessor: () => "" },
      { key: "is_active", header: "is_active", accessor: (p: any) => p.is_active ? "true" : "false" },
    ])
  }

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" className="gap-2" onClick={handleExportCsv}>
        <Download className="h-4 w-4" />
        Export CSV
      </Button>
      {canManageProducts && (
        <>
          <Button variant="outline" size="sm" className="gap-2" onClick={() => setIsImportOpen(true)}>
            <Upload className="h-4 w-4" />
            Import CSV
          </Button>
          <Button size="sm" onClick={() => setIsAddDrawerOpen(true)}>
            <PlusIcon className="mr-2 h-4 w-4" />
            Add Product
          </Button>
          <ProductAddDrawer
            open={isAddDrawerOpen}
            onOpenChange={setIsAddDrawerOpen}
            onSuccess={handleSuccess}
          />
          <ProductImportDialog
            open={isImportOpen}
            onOpenChange={setIsImportOpen}
            onSuccess={handleSuccess}
          />
        </>
      )}
    </div>
  )
}
