"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { 
  TrendingUp, 
  TrendingDown,
  BarChart3,
  Loader2,
  DollarSign,
  Package,
  ArrowUpRight,
  ArrowDownRight
} from "lucide-react"

interface SalesData {
  period: string
  revenue: number
  units: number
}

interface ProductSalesChartProps {
  productId: string
  productName: string
  currencyCode: string
}

export function ProductSalesChart({ productId, productName, currencyCode }: ProductSalesChartProps) {
  const [salesData, setSalesData] = useState<SalesData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [period, setPeriod] = useState("30d")
  const [totalRevenue, setTotalRevenue] = useState(0)
  const [totalUnits, setTotalUnits] = useState(0)
  const [revenueChange, setRevenueChange] = useState<number | null>(null)

  const fetchSalesData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      // TODO: Replace with actual API endpoint when available
      // const response = await fetch(`/api/products/${productId}/sales-stats?period=${period}`)
      
      // For now, simulate empty state
      await new Promise(resolve => setTimeout(resolve, 500))
      setSalesData([])
      setTotalRevenue(0)
      setTotalUnits(0)
      setRevenueChange(null)
    } catch (err) {
      console.error("Failed to fetch sales data:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch sales data")
    } finally {
      setLoading(false)
    }
  }, [productId, period])

  useEffect(() => {
    fetchSalesData()
  }, [fetchSalesData])

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price)
  }

  const formatCompactPrice = (price: number) => {
    if (price >= 1000000) {
      return `${(price / 1000000).toFixed(1)}M`
    }
    if (price >= 1000) {
      return `${(price / 1000).toFixed(1)}K`
    }
    return price.toString()
  }

  // Calculate max value for chart scaling
  const maxRevenue = Math.max(...salesData.map(d => d.revenue), 1)

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="flex items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            <span className="text-muted-foreground">Loading insights...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <div className="text-center">
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" size="sm" onClick={fetchSalesData} className="mt-4">
              Try again
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Revenue</p>
                <p className="text-2xl font-bold mt-1">
                  {totalRevenue > 0 ? formatPrice(totalRevenue) : "—"}
                </p>
                {revenueChange !== null && (
                  <div className={`flex items-center gap-1 mt-1 text-sm ${revenueChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {revenueChange >= 0 ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : (
                      <ArrowDownRight className="h-4 w-4" />
                    )}
                    <span>{Math.abs(revenueChange).toFixed(1)}% vs last period</span>
                  </div>
                )}
              </div>
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-primary" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Units Sold</p>
                <p className="text-2xl font-bold mt-1">
                  {totalUnits > 0 ? totalUnits.toLocaleString() : "—"}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {period === "7d" ? "Last 7 days" : 
                   period === "30d" ? "Last 30 days" : 
                   period === "90d" ? "Last 90 days" : 
                   period === "1y" ? "Last year" : "All time"}
                </p>
              </div>
              <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center">
                <Package className="h-6 w-6 text-blue-500" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Chart Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Sales Trend
              </CardTitle>
              <CardDescription>
                Revenue over time for this product
              </CardDescription>
            </div>
            
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Period" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7d">Last 7 Days</SelectItem>
                <SelectItem value="30d">Last 30 Days</SelectItem>
                <SelectItem value="90d">Last 90 Days</SelectItem>
                <SelectItem value="1y">Last Year</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {salesData.length === 0 ? (
            <div className="text-center py-12">
              <BarChart3 className="h-12 w-12 mx-auto text-muted-foreground/50" />
              <h3 className="mt-4 text-lg font-semibold">No sales data yet</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
                Sales insights will appear here once this product has been sold. 
                Create invoices to start tracking sales performance.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Simple Bar Chart */}
              <div className="h-64 flex items-end gap-1">
                {salesData.map((data, index) => (
                  <div 
                    key={index}
                    className="flex-1 flex flex-col items-center gap-1"
                  >
                    <div 
                      className="w-full bg-primary/80 hover:bg-primary rounded-t transition-colors cursor-pointer"
                      style={{ 
                        height: `${(data.revenue / maxRevenue) * 100}%`,
                        minHeight: data.revenue > 0 ? '4px' : '0'
                      }}
                      title={`${data.period}: ${formatPrice(data.revenue)}`}
                    />
                  </div>
                ))}
              </div>
              
              {/* X-axis labels */}
              <div className="flex gap-1 text-xs text-muted-foreground">
                {salesData.map((data, index) => (
                  <div key={index} className="flex-1 text-center truncate">
                    {data.period}
                  </div>
                ))}
              </div>

              {/* Legend */}
              <div className="flex items-center justify-center gap-6 pt-4 border-t">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded bg-primary" />
                  <span className="text-sm text-muted-foreground">Revenue</span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Additional Insights */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Performance Insights
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <p className="text-sm text-muted-foreground">
              Performance insights will be available once there's enough sales data to analyze.
            </p>
            <p className="text-xs text-muted-foreground mt-2">
              Learn more about{" "}
              <a href="#" className="text-primary hover:underline">
                Product management
              </a>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
