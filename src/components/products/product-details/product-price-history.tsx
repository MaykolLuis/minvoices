"use client"

import * as React from "react"
import { TrendingUp, Loader2, DollarSign, ChevronLeft, ChevronRight } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { PageLoader } from "@/components/ui/page-loader"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface PriceHistoryEntry {
  id: string
  product_id: string
  business_id: string
  price: number
  currency_code: string
  cost_price: number | null
  tax_rate_id: string | null
  tax_rate_name?: string | null
  tax_rate?: number | null
  effective_from: string
  created_by: string | null
  user_name?: string | null
  user_email?: string | null
  created_at: string
}

interface ProductPriceHistoryProps {
  productId: string
  currentPrice?: number
  currencyCode?: string
  className?: string
}

export function ProductPriceHistory({ productId, currentPrice, currencyCode = "CZK", className }: ProductPriceHistoryProps) {
  const [history, setHistory] = React.useState<PriceHistoryEntry[]>([])
  const [loading, setLoading] = React.useState(true)
  const [page, setPage] = React.useState(1)
  const pageSize = 10

  const fetchHistory = React.useCallback(async () => {
    try {
      const response = await fetch(`/api/products/${productId}/price-history`)
      if (response.ok) {
        const data = await response.json()
        setHistory(data.history || [])
      }
    } catch (err) {
      console.error("Failed to fetch price history:", err)
    } finally {
      setLoading(false)
    }
  }, [productId])

  React.useEffect(() => {
    fetchHistory()
  }, [fetchHistory])

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const formatPrice = (price: number, currency: string) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency,
      minimumFractionDigits: 2,
    }).format(price)
  }

  const getPriceChange = (currentEntry: PriceHistoryEntry, index: number, fullHistory: PriceHistoryEntry[]) => {
    if (index >= fullHistory.length - 1) return null
    const previousEntry = fullHistory[index + 1]
    const diff = currentEntry.price - previousEntry.price
    const percentChange = previousEntry.price > 0 ? ((diff / previousEntry.price) * 100) : 0
    return { diff, percentChange, previousPrice: previousEntry.price }
  }

  const paginatedHistory = React.useMemo(() => {
    const start = (page - 1) * pageSize
    return history.slice(start, start + pageSize)
  }, [history, page])

  const totalPages = Math.ceil(history.length / pageSize)

  return (
    <Card className={className}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-muted-foreground" />
          Price History
          {history.length > 0 && (
            <span className="text-xs text-muted-foreground font-normal">({history.length} changes)</span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <PageLoader message="Loading price history..." />
        ) : history.length === 0 ? (
          <div className="text-center py-6">
            <DollarSign className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" />
            <p className="text-sm text-muted-foreground">No price changes recorded yet.</p>
            {currentPrice !== undefined && (
              <p className="text-xs text-muted-foreground mt-1">
                Current price: {formatPrice(currentPrice, currencyCode)}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Price</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Change</TableHead>
                    <TableHead>Changed By</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedHistory.map((entry, paginatedIndex) => {
                    const actualIndex = (page - 1) * pageSize + paginatedIndex
                    const change = getPriceChange(entry, actualIndex, history)
                    const isLatest = actualIndex === 0
                    
                    return (
                      <TableRow key={entry.id} className={cn(isLatest && "bg-primary/5")}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">
                              {formatPrice(entry.price, entry.currency_code)}
                            </span>
                            {isLatest && (
                              <Badge variant="secondary" className="text-xs">Current</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground">
                            {entry.cost_price !== null ? formatPrice(entry.cost_price, entry.currency_code) : "-"}
                          </span>
                        </TableCell>
                        <TableCell>
                          {change ? (
                            <Badge 
                              variant="outline" 
                              className={cn(
                                "text-xs",
                                change.diff > 0 ? "text-green-600 border-green-200 bg-green-50" : 
                                change.diff < 0 ? "text-red-600 border-red-200 bg-red-50" : ""
                              )}
                            >
                              {change.diff > 0 ? "+" : ""}{change.percentChange.toFixed(1)}%
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">Initial</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">{entry.user_name || "System"}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground whitespace-nowrap">
                            {formatDate(entry.effective_from)}
                          </span>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Page {page} of {totalPages} ({history.length} changes)
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
