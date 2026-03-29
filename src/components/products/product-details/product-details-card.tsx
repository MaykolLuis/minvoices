"use client"

import * as React from "react"
import {
  Package,
  Wrench,
  Download,
  Receipt,
  FolderOpen,
  Ruler,
  DollarSign,
  Percent,
  Hash,
  Boxes,
  AlertTriangle,
  FileText,
  HardDrive,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

interface Product {
  id: string
  name: string
  type: "physical" | "product" | "service" | "digital" | "fee"
  category_name?: string | null
  parent_category_name?: string | null
  unit_name?: string | null
  unit_abbreviation?: string | null
  default_unit_price: number
  currency_code: string
  tax_rate_name?: string | null
  tax_rate?: number | null
  sku?: string | null
  cost_price?: number | null
  track_inventory?: number | boolean
  stock_on_hand?: number | null
  low_stock_threshold?: number | null
  file_name?: string | null
  file_type?: string | null
  file_size?: number | null
}

interface ProductDetailsCardProps {
  product: Product
  className?: string
}

function formatCurrency(amount: number, currencyCode: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode,
  }).format(amount)
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes"
  const k = 1024
  const sizes = ["Bytes", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
}

const typeLabels: Record<string, string> = {
  physical: "Physical Product",
  product: "Physical Product", // Legacy
  service: "Service",
  digital: "Digital Product",
  fee: "Fee / Charge",
}

const typeIcons: Record<string, React.ElementType> = {
  physical: Package,
  product: Package, // Legacy
  service: Wrench,
  digital: Download,
  fee: Receipt,
}

interface DetailRowProps {
  icon: React.ElementType
  label: string
  value: React.ReactNode
  className?: string
}

function DetailRow({ icon: Icon, label, value, className }: DetailRowProps) {
  return (
    <div className={cn("flex items-start gap-3 py-2", className)}>
      <div className="rounded-md bg-muted p-1.5 mt-0.5">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium truncate">{value}</p>
      </div>
    </div>
  )
}

export function ProductDetailsCard({ product, className }: ProductDetailsCardProps) {
  const TypeIcon = typeIcons[product.type] || Package
  const trackInventory = product.track_inventory === 1 || product.track_inventory === true
  const isLowStock = trackInventory && 
    product.stock_on_hand != null && 
    product.low_stock_threshold != null &&
    (product.stock_on_hand ?? 0) <= (product.low_stock_threshold ?? 0)

  const categoryDisplay = product.parent_category_name 
    ? `${product.parent_category_name} → ${product.category_name}`
    : product.category_name

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Details</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        <DetailRow
          icon={TypeIcon}
          label="Type"
          value={typeLabels[product.type]}
        />

        {product.category_name && (
          <DetailRow
            icon={FolderOpen}
            label="Category"
            value={categoryDisplay}
          />
        )}

        {product.unit_name && (
          <DetailRow
            icon={Ruler}
            label="Unit"
            value={`${product.unit_name}${product.unit_abbreviation ? ` (${product.unit_abbreviation})` : ""}`}
          />
        )}

        <Separator className="my-2" />

        <DetailRow
          icon={DollarSign}
          label="Default Price"
          value={formatCurrency(product.default_unit_price, product.currency_code)}
        />

        {product.cost_price !== null && product.cost_price !== undefined && (
          <DetailRow
            icon={DollarSign}
            label="Cost Price"
            value={formatCurrency(product.cost_price, product.currency_code)}
          />
        )}

        {product.tax_rate_name && (
          <DetailRow
            icon={Percent}
            label="Tax Rate"
            value={`${product.tax_rate ?? 0}% (${product.tax_rate_name})`}
          />
        )}

        {product.sku && (
          <>
            <Separator className="my-2" />
            <DetailRow
              icon={Hash}
              label="SKU"
              value={product.sku}
            />
          </>
        )}

        {trackInventory && (
          <>
            <Separator className="my-2" />
            <DetailRow
              icon={isLowStock ? AlertTriangle : Boxes}
              label="Stock on Hand"
              value={
                <span className={cn(isLowStock && "text-orange-600 dark:text-orange-400")}>
                  {product.stock_on_hand ?? 0} units
                  {isLowStock && " (Low stock)"}
                </span>
              }
            />
          </>
        )}

        {product.type === "digital" && (product.file_name || product.file_type || product.file_size) && (
          <>
            <Separator className="my-2" />
            {product.file_name && (
              <DetailRow
                icon={FileText}
                label="File Name"
                value={product.file_name}
              />
            )}
            {product.file_type && (
              <DetailRow
                icon={FileText}
                label="File Type"
                value={product.file_type.toUpperCase()}
              />
            )}
            {product.file_size && (
              <DetailRow
                icon={HardDrive}
                label="File Size"
                value={formatFileSize(product.file_size)}
              />
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
