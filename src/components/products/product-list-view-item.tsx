"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { 
  MoreVertical, 
  Package, 
  ChevronRight, 
  ShoppingCart,
  TrendingUp,
  Eye,
  Hash,
  FolderTree,
  Folder,
  FolderOpen
} from "lucide-react"
import { StatusBadge } from "@/components/ui/status-badge"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import Link from "next/link"
import { priceInclTax } from "@/lib/vat"

interface Product {
  id: string
  name: string
  description?: string | null
  default_unit_price: number
  currency_code: string
  type: 'physical' | 'product' | 'service' | 'digital' | 'fee'
  thumbnail_path?: string | null
  image_path?: string | null
  stock_on_hand?: number | null
  category_name?: string | null
  parent_category_name?: string | null
  sku?: string | null
  status?: "active" | "inactive" | "archived"
  tax_rate?: number | null
}

interface ProductListViewItemProps {
  product: Product
  onAddToInvoice?: (product: Product) => void
  onViewSalesHistory?: (product: Product) => void
}

export function ProductListViewItem({
  product,
  onAddToInvoice,
  onViewSalesHistory,
}: ProductListViewItemProps) {
  const formatPrice = (price: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
    }).format(price)
  }

  const imageUrl = product.thumbnail_path || product.image_path

  return (
    <Card className="hover:shadow-md transition-shadow h-full">
      <CardContent className="p-4 h-full flex flex-col">
        {/* Header with Image and Actions */}
        <div className="flex items-start gap-3">
          {/* Thumbnail/Image - Responsive size */}
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={product.name}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg object-cover flex-shrink-0 border border-border"
            />
          ) : (
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
              <Package className="h-5 w-5 text-muted-foreground" />
            </div>
          )}

          {/* Name and Info */}
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-sm truncate">{product.name}</h3>
            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
              <Package className="h-3 w-3 flex-shrink-0" />
              <span className="truncate capitalize">{product.type || 'Unknown'}</span>
            </div>
            {product.sku && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                <Hash className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">{product.sku}</span>
              </div>
            )}
            {product.category_name && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                <Folder className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">{product.category_name}</span>
              </div>
            )}
          </div>

          {/* Actions Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0 -mt-1 -mr-1">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => onAddToInvoice?.(product)} disabled>
                <ShoppingCart className="mr-2 h-4 w-4" />
                Add to invoice
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onViewSalesHistory?.(product)} disabled>
                <TrendingUp className="mr-2 h-4 w-4" />
                Sales history
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/products/${product.id}`}>
                  <Eye className="mr-2 h-4 w-4" />
                  View details
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Spacer to push footer to bottom */}
        <div className="flex-1 min-h-2" />

        {/* Status Badge */}
        {product.status && (
          <div className="flex justify-end mt-2">
            <StatusBadge status={product.status} />
          </div>
        )}

        {/* Divider */}
        <div className="border-t mt-3 mb-3" />

        {/* Footer: Price and See Details */}
        <div className="flex items-center justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-1">
            <span className="text-sm font-semibold">
              {formatPrice(
                product.tax_rate 
                  ? priceInclTax(product.default_unit_price, product.tax_rate)
                  : product.default_unit_price, 
                product.currency_code
              )}
            </span>
            {(product.type === 'physical' || product.type === 'product') && product.stock_on_hand != null && (
              <span className={`text-xs ${product.stock_on_hand > 0 ? 'text-green-600' : 'text-red-600'}`}>
                {product.stock_on_hand > 0 ? `${product.stock_on_hand} in stock` : 'Out of stock'}
              </span>
            )}
          </div>

          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs text-primary font-medium cursor-pointer"
            asChild
          >
            <Link href={`/products/${product.id}`}>
              See details
              <ChevronRight className="h-3 w-3 ml-0.5" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
