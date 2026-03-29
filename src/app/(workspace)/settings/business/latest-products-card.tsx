"use client"

import { Package, Calendar, DollarSign, Box } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"

interface LatestProduct {
  id: string
  name: string
  description?: string
  price: number
  currency_code: string
  stock_quantity?: number
  created_at: string
  category?: string
  thumbnail_path?: string | null
}

interface LatestProductsCardProps {
  products: LatestProduct[]
  currentUserRole?: "owner" | "admin" | "employee"
}

export function LatestProductsCard({ products, currentUserRole }: LatestProductsCardProps) {
  const router = useRouter()

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffTime = Math.abs(now.getTime() - date.getTime())
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
    
    if (diffDays === 0) return "Today"
    if (diffDays === 1) return "Yesterday"
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
    return `${Math.floor(diffDays / 30)} months ago`
  }

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2
    }).format(amount)
  }

  const getStockColor = (quantity?: number) => {
    if (!quantity) return "text-gray-600 dark:text-gray-400"
    if (quantity === 0) return "text-red-600 dark:text-red-400"
    if (quantity < 10) return "text-amber-600 dark:text-amber-400"
    return "text-green-600 dark:text-green-400"
  }

  if (!products || products.length === 0) {
    return (
      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Latest products</h2>
            <p className="text-sm text-muted-foreground">
              Recent products added to this business.
            </p>
          </div>
          {(currentUserRole === "owner" || currentUserRole === "admin") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/products-management/products")}
              className="text-xs h-8 px-3 text-primary hover:text-primary/80"
            >
              View all
            </Button>
          )}
        </div>
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <Package className="h-10 w-10 text-muted-foreground/50 mb-2" />
          <p className="text-xs text-muted-foreground">No products yet</p>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold">Latest products</h2>
          <p className="text-xs text-muted-foreground">
            Recent products added to this business.
          </p>
        </div>
        {(currentUserRole === "owner" || currentUserRole === "admin") && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/products-management/products")}
            className="text-xs h-8 px-3 text-primary hover:text-primary/80"
          >
            View all
          </Button>
        )}
      </div>

      <div className="space-y-1">
        {products.map((product) => (
          <div
            key={product.id}
            className="flex items-center gap-2 p-2 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors"
          >
            {product.thumbnail_path ? (
              <img
                src={product.thumbnail_path}
                alt={product.name}
                className="w-7 h-7 rounded-lg object-cover flex-shrink-0"
              />
            ) : (
              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-primary/10 flex-shrink-0">
                <Package className="h-3.5 w-3.5 text-primary" />
              </div>
            )}
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-0.5">
                <p className="text-sm font-medium truncate">{product.name}</p>
                {product.category && (
                  <span className="text-xs bg-muted px-1.5 py-0.5 rounded-full flex-shrink-0">
                    {product.category}
                  </span>
                )}
              </div>
              {product.description && (
                <p className="text-xs text-muted-foreground truncate">{product.description}</p>
              )}
            </div>
            
            <div className="text-right flex-shrink-0">
              <p className="text-sm font-medium">{formatCurrency(product.price, product.currency_code)}</p>
              <div className="flex items-center gap-1 text-xs">
                <Box className="h-3 w-3" />
                <span className={getStockColor(product.stock_quantity)}>
                  {product.stock_quantity !== undefined ? `${product.stock_quantity} in stock` : "No stock info"}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {products.length > 0 && (
        <div className="mt-3 pt-3 border-t">
          <p className="text-xs text-muted-foreground text-center">
            Latest {products.length} products
          </p>
        </div>
      )}
    </div>
  )
}
