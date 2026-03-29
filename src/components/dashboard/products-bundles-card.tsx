"use client"

import * as React from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import {
  Package, Layers, ChevronRight, Box, Wrench, Monitor,
  AlertTriangle, PackageMinus, FolderTree,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface ProductStats {
  total: number
  physical: number
  services: number
  digital: number
  out_of_stock: number
  low_stock: number
  archived: number
}

interface BundleStats {
  total: number
  active: number
  inactive: number
}

interface TopCategory {
  name: string
  product_count: number
}

interface ProductsBundlesCardProps {
  productStats: ProductStats
  bundleStats: BundleStats
  topCategories: TopCategory[]
  className?: string
}

export function ProductsBundlesCard({
  productStats,
  bundleStats,
  topCategories,
  className,
}: ProductsBundlesCardProps) {
  const typeBreakdown = [
    { label: "Physical", count: productStats.physical, icon: Box, color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-500" },
    { label: "Services", count: productStats.services, icon: Wrench, color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-500" },
    { label: "Digital", count: productStats.digital, icon: Monitor, color: "text-violet-600 dark:text-violet-400", bg: "bg-violet-500" },
  ].filter(t => t.count > 0)

  const maxCategoryCount = topCategories.length > 0 ? topCategories[0].product_count : 1

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Package className="size-4 text-primary" />
            Products & Bundles
          </CardTitle>
          <Link
            href="/products"
            className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-0.5"
          >
            View all <ChevronRight className="size-3" />
          </Link>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Product summary row */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-2xl font-bold">{productStats.total}</p>
            <p className="text-[11px] text-muted-foreground">Active products</p>
          </div>
          <div className="flex gap-1.5">
            {productStats.low_stock > 0 && (
              <Link href="/inventory/stock?filter=low-stock">
                <Badge variant="secondary" className="gap-1 text-[10px] px-1.5 py-0 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-colors cursor-pointer">
                  <PackageMinus className="size-2.5" />
                  {productStats.low_stock} low
                </Badge>
              </Link>
            )}
            {productStats.out_of_stock > 0 && (
              <Link href="/inventory/stock?filter=out-of-stock">
                <Badge variant="secondary" className="gap-1 text-[10px] px-1.5 py-0 bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20 transition-colors cursor-pointer">
                  <AlertTriangle className="size-2.5" />
                  {productStats.out_of_stock} out
                </Badge>
              </Link>
            )}
          </div>
        </div>

        {/* Type breakdown bar */}
        {typeBreakdown.length > 0 && (
          <div className="space-y-1.5">
            <div className="h-2 rounded-full bg-muted overflow-hidden flex">
              {typeBreakdown.map((t, i) => (
                <div
                  key={i}
                  className={cn("h-full transition-all", t.bg)}
                  style={{ width: `${(t.count / productStats.total) * 100}%` }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-0.5">
              {typeBreakdown.map((t, i) => (
                <div key={i} className="flex items-center gap-1">
                  <div className={cn("size-1.5 rounded-full", t.bg)} />
                  <span className="text-[10px] text-muted-foreground">{t.label} ({t.count})</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Bundles row */}
        <Link
          href="/products-management/bundles"
          className="flex items-center justify-between rounded-md border px-3 py-2 hover:bg-accent/50 transition-colors group"
        >
          <div className="flex items-center gap-2">
            <div className="flex size-7 items-center justify-center rounded-md bg-indigo-500/10">
              <Layers className="size-3.5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <p className="text-xs font-medium">{bundleStats.total} Bundles / Kits</p>
              <p className="text-[10px] text-muted-foreground">
                {bundleStats.active} active{bundleStats.inactive > 0 ? ` · ${bundleStats.inactive} inactive` : ""}
              </p>
            </div>
          </div>
          <ChevronRight className="size-3.5 text-muted-foreground/40 group-hover:text-foreground transition-colors" />
        </Link>

        {/* Top Categories */}
        {topCategories.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <FolderTree className="size-3 text-muted-foreground" />
              <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Top Categories</span>
            </div>
            <div className="space-y-1">
              {topCategories.map((cat, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="text-[11px] min-w-0 flex-1 truncate">{cat.name}</span>
                  <div className="w-16 shrink-0">
                    <Progress value={(cat.product_count / maxCategoryCount) * 100} className="h-1.5" />
                  </div>
                  <span className="text-[10px] text-muted-foreground tabular-nums w-5 text-right">{cat.product_count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
