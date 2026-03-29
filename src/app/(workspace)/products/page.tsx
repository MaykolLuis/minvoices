"use client"

import React, { useState, useEffect, useCallback, useMemo } from "react"
import { useSearchParams } from "next/navigation"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useBusinessContext } from "@/contexts/business-context"
import { Loader2, Search, ExternalLink, X, Package, Plus, Filter, SlidersHorizontal, PackageCheck, PackageX, PackageMinus } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import Link from "next/link"
import { ProductsListView } from "@/components/products/products-list-view"
import { ProductsTableView } from "@/components/products/products-table-view"
import { ViewModeSwitcher, type ViewMode } from "@/components/ui/view-mode-switcher"
import { SearchableSelect } from "@/components/ui/searchable-select"
import {
  ProductAdvancedFiltersSheet,
  type ProductAdvancedFilters,
  isEmptyProductFilters,
  countActiveProductFilters,
  getProductFilterChips,
} from "@/components/ui/product-advanced-filters-sheet"
import { cn } from "@/lib/utils"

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
  is_active: number
  category_id?: string | null
  category_name?: string | null
  unit_name?: string | null
  sku?: string | null
  status?: "active" | "inactive" | "archived"
  created_at?: string
  tax_rate?: number | null
  track_inventory?: number
  low_stock_threshold?: number | null
  low_stock_enabled?: number
  reorder_quantity?: number | null
}

interface Bundle {
  id: string
  name: string
  code?: string | null
  description?: string | null
  pricing_mode: 'fixed_total' | 'components_plus_labor'
  computed_price: number | null
  currency_code: string
  status: 'active' | 'archived'
  components: any[]
  tax_rate?: number | null
  tax_rate_name?: string | null
  effective_tax_rate?: number | null
  created_at?: string
}

type ProductOrBundle = (Product & { itemType: 'product' }) | (Bundle & { itemType: 'bundle' })

interface Category {
  id: string
  name: string
}

export default function ProductsPage() {
  const { user } = useCurrentUser()
  const { activeBusiness } = useBusinessContext()
  const searchParams = useSearchParams()
  
  const [products, setProducts] = useState<Product[]>([])
  const [bundles, setBundles] = useState<Bundle[]>([])
  const [filteredProducts, setFilteredProducts] = useState<ProductOrBundle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  
  // Filter states
  const [categories, setCategories] = useState<Category[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [selectedType, setSelectedType] = useState<string>("all")
  const [stockFilter, setStockFilter] = useState<string>("all")
  const [staleProductIds, setStaleProductIds] = useState<Set<string> | null>(null)
  const [staleFilterActive, setStaleFilterActive] = useState(false)

  // Sync filters from URL search params (sidebar links)
  useEffect(() => {
    const categoryFromUrl = searchParams.get("category")
    const typeFromUrl = searchParams.get("type")
    const filterFromUrl = searchParams.get("filter")
    if (categoryFromUrl) {
      setSelectedCategory(categoryFromUrl)
    }
    if (typeFromUrl) {
      setSelectedType(typeFromUrl)
    }
    if (filterFromUrl === "stale") {
      setStaleFilterActive(true)
      // Fetch stale product IDs from inventory dashboard
      fetch("/api/dashboard/inventory?days=30")
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data?.staleProducts) {
            setStaleProductIds(new Set(data.staleProducts.map((p: any) => p.id)))
          }
        })
        .catch(() => {})
    } else {
      setStaleFilterActive(false)
      setStaleProductIds(null)
    }
  }, [searchParams])

  // View mode
  const [viewMode, setViewMode] = useState<ViewMode>("grid")
  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode)
    fetch("/api/user-preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageKey: "products", viewMode: mode }),
    }).catch(() => {})
  }, [])

  // Shared selection state across views
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set())

  // Advanced filters
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState<ProductAdvancedFilters>({})
  const [currencies, setCurrencies] = useState<{ code: string; name: string; symbol: string }[]>([])

  // Fetch products and bundles
  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      
      const [productsRes, bundlesRes] = await Promise.all([
        fetch("/api/products"),
        fetch("/api/bundles")
      ])
      
      if (!productsRes.ok) {
        throw new Error("Failed to fetch products")
      }
      
      const productsData = await productsRes.json()
      const productsList = productsData.products || []
      setProducts(productsList)
      
      let bundlesList: Bundle[] = []
      if (bundlesRes.ok) {
        const bundlesData = await bundlesRes.json()
        bundlesList = bundlesData.bundles || []
        setBundles(bundlesList)
      }
      
      // Combine products and bundles with itemType marker
      const combined: ProductOrBundle[] = [
        ...productsList.map((p: Product) => ({ ...p, itemType: 'product' as const })),
        ...bundlesList.map((b: Bundle) => ({ ...b, itemType: 'bundle' as const }))
      ]
      setFilteredProducts(combined)
    } catch (err) {
      console.error("Failed to fetch products:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch products")
    } finally {
      setLoading(false)
    }
  }, [])

  // Fetch categories for filters
  const fetchCategories = useCallback(async () => {
    try {
      const response = await fetch("/api/product-categories")
      if (response.ok) {
        const data = await response.json()
        setCategories(data.categories || [])
      }
    } catch (err) {
      console.error("Failed to fetch categories:", err)
    }
  }, [])

  // Fetch currencies for advanced filter
  const fetchCurrencies = useCallback(async () => {
    try {
      const response = await fetch("/api/currencies")
      if (response.ok) {
        const data = await response.json()
        setCurrencies(Array.isArray(data) ? data : (data.currencies || []))
      }
    } catch (err) {
      console.error("Failed to fetch currencies:", err)
    }
  }, [])

  // Load saved preferences
  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const res = await fetch("/api/user-preferences")
        if (res.ok) {
          const prefs = await res.json()
          const productsPref = prefs.find((p: any) => p.page_key === "products")
          if (productsPref?.view_mode) {
            setViewMode(productsPref.view_mode as ViewMode)
          }
        }
      } catch (err) {
        console.error("Failed to load preferences:", err)
      }
    }
    loadPreferences()
  }, [])

  useEffect(() => {
    fetchProducts()
    fetchCategories()
    fetchCurrencies()
  }, [fetchProducts, fetchCategories, fetchCurrencies, activeBusiness])

  // Apply filters
  useEffect(() => {
    // Combine products and bundles
    const combined: ProductOrBundle[] = [
      ...products.map((p: Product) => ({ ...p, itemType: 'product' as const })),
      ...bundles.map((b: Bundle) => ({ ...b, itemType: 'bundle' as const }))
    ]
    let result = [...combined]
    
    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      result = result.filter(
        (item) =>
          item.name.toLowerCase().includes(query) ||
          item.description?.toLowerCase().includes(query) ||
          (item.itemType === 'product' && item.category_name?.toLowerCase().includes(query)) ||
          (item.itemType === 'product' && item.sku?.toLowerCase().includes(query)) ||
          (item.itemType === 'bundle' && item.code?.toLowerCase().includes(query))
      )
    }
    
    // Category filter (only applies to products)
    if (selectedCategory !== "all") {
      result = result.filter((item) => item.itemType === 'product' && item.category_id === selectedCategory)
    }
    
    // Type filter
    if (selectedType === "bundle") {
      result = result.filter((item) => item.itemType === 'bundle')
    } else if (selectedType !== "all") {
      result = result.filter((item) => item.itemType === 'product' && item.type === selectedType)
    }
    
    // Stock status filter (only applies to products)
    if (stockFilter === "in_stock") {
      result = result.filter((item) => 
        item.itemType === 'bundle' || 
        (item.itemType === 'product' && ((item.type !== 'physical' && item.type !== 'product') || (item.stock_on_hand ?? 0) > 0))
      )
    } else if (stockFilter === "low_stock") {
      result = result.filter((item) =>
        item.itemType === 'product' &&
        (item.type === 'physical' || item.type === 'product') &&
        item.track_inventory === 1 &&
        item.low_stock_enabled === 1 &&
        item.low_stock_threshold != null &&
        (item.stock_on_hand ?? 0) <= item.low_stock_threshold
      )
    } else if (stockFilter === "out_of_stock") {
      result = result.filter((item) =>
        item.itemType === 'product' &&
        (item.type === 'physical' || item.type === 'product') &&
        (item.stock_on_hand ?? 0) <= 0
      )
    }

    // Stale products filter (from URL ?filter=stale)
    if (staleFilterActive && staleProductIds) {
      result = result.filter(item => item.itemType === 'product' && staleProductIds.has(item.id))
    }

    // Advanced filters
    if (advancedFilters.status) {
      result = result.filter(item => item.status === advancedFilters.status)
    }
    if (advancedFilters.type) {
      result = result.filter(item => item.itemType === 'product' && item.type === advancedFilters.type)
    }
    if (advancedFilters.categoryId) {
      result = result.filter(item => item.itemType === 'product' && item.category_id === advancedFilters.categoryId)
    }
    if (advancedFilters.currencyCode) {
      result = result.filter(item => item.currency_code === advancedFilters.currencyCode)
    }
    if (advancedFilters.stockStatus === "in_stock") {
      result = result.filter(item => item.itemType === 'product' && (item.stock_on_hand ?? 0) > 0)
    } else if (advancedFilters.stockStatus === "out_of_stock") {
      result = result.filter(item => item.itemType === 'product' && (item.type === 'physical' || item.type === 'product') && (item.stock_on_hand ?? 0) <= 0)
    } else if (advancedFilters.stockStatus === "low_stock") {
      result = result.filter(item =>
        item.itemType === 'product' &&
        (item.type === 'physical' || item.type === 'product') &&
        item.track_inventory === 1 &&
        item.low_stock_enabled === 1 &&
        item.low_stock_threshold != null &&
        (item.stock_on_hand ?? 0) <= item.low_stock_threshold
      )
    }
    if (advancedFilters.priceMin) {
      const min = parseFloat(advancedFilters.priceMin)
      if (!isNaN(min)) {
        result = result.filter(item => 
          (item.itemType === 'product' && item.default_unit_price >= min) ||
          (item.itemType === 'bundle' && (item.computed_price ?? 0) >= min)
        )
      }
    }
    if (advancedFilters.priceMax) {
      const max = parseFloat(advancedFilters.priceMax)
      if (!isNaN(max)) {
        result = result.filter(item => 
          (item.itemType === 'product' && item.default_unit_price <= max) ||
          (item.itemType === 'bundle' && (item.computed_price ?? 0) <= max)
        )
      }
    }
    if (advancedFilters.hasSku === "yes") {
      result = result.filter(item => 
        (item.itemType === 'product' && item.sku && item.sku.trim().length > 0) ||
        (item.itemType === 'bundle' && item.code && item.code.trim().length > 0)
      )
    } else if (advancedFilters.hasSku === "no") {
      result = result.filter(item => 
        (item.itemType === 'product' && (!item.sku || item.sku.trim().length === 0)) ||
        (item.itemType === 'bundle' && (!item.code || item.code.trim().length === 0))
      )
    }
    if (advancedFilters.hasTaxRate === "yes") {
      result = result.filter(item => item.tax_rate != null && item.tax_rate > 0)
    } else if (advancedFilters.hasTaxRate === "no") {
      result = result.filter(item => item.tax_rate == null || item.tax_rate === 0)
    }
    
    setFilteredProducts(result)
  }, [products, bundles, searchQuery, selectedCategory, selectedType, stockFilter, staleFilterActive, staleProductIds, advancedFilters])

  const clearFilters = () => {
    setSearchQuery("")
    setSelectedCategory("all")
    setSelectedType("all")
    setStockFilter("all")
    setStaleFilterActive(false)
    setStaleProductIds(null)
    setAdvancedFilters({})
  }

  const lowStockCount = useMemo(() =>
    products.filter(p =>
      (p.type === 'physical' || p.type === 'product') &&
      p.track_inventory === 1 &&
      p.low_stock_enabled === 1 &&
      p.low_stock_threshold != null &&
      (p.stock_on_hand ?? 0) <= p.low_stock_threshold
    ).length,
    [products]
  )

  const hasActiveFilters = searchQuery || selectedCategory !== "all" || selectedType !== "all" || stockFilter !== "all" || !isEmptyProductFilters(advancedFilters)
  const advancedFilterCount = countActiveProductFilters(advancedFilters)
  const advancedChips = getProductFilterChips(advancedFilters, { categories, currencies })

  const handleRemoveAdvancedChip = (key: keyof ProductAdvancedFilters) => {
    const paired: Record<string, (keyof ProductAdvancedFilters)[]> = {
      priceMin: ["priceMin", "priceMax"],
    }
    const keysToRemove = paired[key] || [key]
    const next = { ...advancedFilters }
    for (const k of keysToRemove) delete next[k]
    setAdvancedFilters(next)
  }

  if (loading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Platform" },
            { label: "Products" },
          ]}
        />
        <PageLoader message="Loading products..." />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Platform" },
            { label: "Products" },
          ]}
        />
        <section className="space-y-6 p-6">
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Platform" },
          { label: "Products" },
        ]}
      />
      <section className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Products & Services</h1>
            <p className="text-sm text-muted-foreground">
              Browse your products and services. Select an item to view details or add to invoice.
            </p>
          </div>
          {(user?.role === "owner" || user?.role === "admin") && (
            <Button variant="outline" asChild>
              <Link href="/products-management/products">
                <ExternalLink className="h-4 w-4 mr-2" />
                Manage Products
              </Link>
            </Button>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:flex-wrap">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, description, SKU, or category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Category Filter */}
          <SearchableSelect
            options={[
              { value: "all", label: "All Categories" },
              ...categories.filter(c => c.id).map((category) => ({
                value: category.id,
                label: category.name
              }))
            ]}
            value={selectedCategory}
            onValueChange={setSelectedCategory}
            placeholder="All Categories"
            searchPlaceholder="Search categories..."
            emptyMessage="No categories found."
            className="w-[200px]"
          />

          {/* Type Filter */}
          <Select value={selectedType} onValueChange={setSelectedType}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="All Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="bundle">Bundles / Kits</SelectItem>
              <SelectItem value="physical">Physical</SelectItem>
              <SelectItem value="service">Services</SelectItem>
              <SelectItem value="digital">Digital</SelectItem>
              <SelectItem value="fee">Fees</SelectItem>
            </SelectContent>
          </Select>

          {/* Advanced Filters */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAdvancedFiltersOpen(true)}
            className={cn(advancedFilterCount > 0 && "border-primary/50 bg-primary/5")}
          >
            <SlidersHorizontal aria-hidden="true" className="-ms-1 opacity-60" size={16} />
            Advanced
            {advancedFilterCount > 0 && (
              <Badge className="ml-1 min-w-5 px-1 h-5 bg-primary text-primary-foreground">
                {advancedFilterCount}
              </Badge>
            )}
          </Button>

          {/* Stock Status Filter */}
          <Select value={stockFilter} onValueChange={setStockFilter}>
            <SelectTrigger className={cn(
              "w-[170px]",
              stockFilter !== "all" && "border-primary/50 bg-primary/5"
            )}>
              <SelectValue placeholder="Stock Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stock</SelectItem>
              <SelectItem value="in_stock">
                <span className="flex items-center gap-2">
                  <PackageCheck className="size-3.5 text-green-600" />
                  In Stock
                </span>
              </SelectItem>
              <SelectItem value="low_stock">
                <span className="flex items-center gap-2">
                  <PackageMinus className="size-3.5 text-amber-600" />
                  Low Stock
                  {lowStockCount > 0 && (
                    <Badge variant="secondary" className="ml-1 min-w-5 px-1 h-4 text-[10px] bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                      {lowStockCount}
                    </Badge>
                  )}
                </span>
              </SelectItem>
              <SelectItem value="out_of_stock">
                <span className="flex items-center gap-2">
                  <PackageX className="size-3.5 text-red-600" />
                  Out of Stock
                </span>
              </SelectItem>
            </SelectContent>
          </Select>

          {/* Clear Filters */}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="gap-1 text-muted-foreground"
            >
              <X className="h-4 w-4" />
              Clear filters
            </Button>
          )}

          {/* View Switcher - right aligned */}
          <div className="ml-auto">
            <ViewModeSwitcher
              value={viewMode}
              onValueChange={handleViewModeChange}
              modes={["grid", "table"]}
            />
          </div>
        </div>

        {/* Advanced filter chips */}
        {advancedChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {advancedChips.map(chip => (
              <Badge key={chip.key} variant="secondary" className="gap-1 pr-1">
                {chip.label}
                <button
                  type="button"
                  onClick={() => handleRemoveAdvancedChip(chip.key)}
                  className="ml-0.5 rounded-full hover:bg-black/10 p-0.5"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
            <button
              type="button"
              onClick={() => setAdvancedFilters({})}
              className="text-xs text-muted-foreground hover:text-foreground underline"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Products Views */}
        {viewMode === "grid" && (
          <ProductsListView 
            products={filteredProducts} 
            onRefresh={fetchProducts}
            selectedIds={selectedProductIds}
            onSelectionChange={setSelectedProductIds}
          />
        )}
        {viewMode === "table" && (
          <ProductsTableView
            products={filteredProducts}
            onRefresh={fetchProducts}
            selectedIds={selectedProductIds}
            onSelectionChange={setSelectedProductIds}
          />
        )}

        {/* Advanced Filters Sheet */}
        <ProductAdvancedFiltersSheet
          open={advancedFiltersOpen}
          onOpenChange={setAdvancedFiltersOpen}
          filters={advancedFilters}
          onApply={setAdvancedFilters}
          categories={categories}
          currencies={currencies}
        />

        {filteredProducts.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 px-6">
            <div className="flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-6">
              {hasActiveFilters ? (
                <Filter className="h-8 w-8 text-muted-foreground" />
              ) : (
                <Package className="h-8 w-8 text-muted-foreground" />
              )}
            </div>
            
            <div className="text-center space-y-3 max-w-md">
              <h3 className="text-lg font-semibold text-foreground">
                {hasActiveFilters ? "No products found" : "No products yet"}
              </h3>
              
              <p className="text-sm text-muted-foreground">
                {hasActiveFilters 
                  ? "Try adjusting your search or filters to find the products you're looking for."
                  : "Start building your product catalog by adding your first product. You can add physical products, services, digital items, or fees."
                }
              </p>
              
              <div className="flex flex-col sm:flex-row gap-3 justify-center items-center pt-2">
                {hasActiveFilters ? (
                  <>
                    <Button onClick={clearFilters} className="gap-2">
                      <X className="h-4 w-4" />
                      Clear all filters
                    </Button>
                    <Button variant="outline" onClick={() => setSearchQuery("")} className="gap-2">
                      <Search className="h-4 w-4" />
                      Clear search
                    </Button>
                  </>
                ) : (
                  (user?.role === "owner" || user?.role === "admin") ? (
                    <Button asChild className="gap-2">
                      <Link href="/products-management/products">
                        <Plus className="h-4 w-4" />
                        Add your first product
                      </Link>
                    </Button>
                  ) : (
                    <div className="text-center space-y-2">
                      <p className="text-sm text-muted-foreground">
                        Contact your business owner or administrator to add products.
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
