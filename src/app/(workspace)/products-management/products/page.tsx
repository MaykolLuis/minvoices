"use client"

import React, { useState, useEffect, useCallback } from "react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useBusinessContext } from "@/contexts/business-context"
import { ProductsTable } from "@/components/products/products-table"
import { ProductsPageHeader } from "@/components/products/products-page-header"
import { Loader2 } from "lucide-react"
import { useSearchParams } from "next/navigation"

export default function ProductsManagementPage() {
  const { user } = useCurrentUser()
  const { activeBusiness } = useBusinessContext()
  const searchParams = useSearchParams()
  
  const [products, setProducts] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const typeFilter = searchParams.get("type") as 'physical' | 'product' | 'service' | 'digital' | 'fee' | null
  const categoryFilter = searchParams.get("category")

  const fetchProducts = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      
      const params = new URLSearchParams()
      params.set("includeInactive", "true")
      if (typeFilter) {
        params.set("type", typeFilter)
      }
      if (categoryFilter) {
        params.set("categoryId", categoryFilter)
      }
      
      const response = await fetch(`/api/products?${params.toString()}`)
      
      if (!response.ok) {
        throw new Error("Failed to fetch products")
      }
      
      const data = await response.json()
      setProducts(data.products || [])
    } catch (err) {
      console.error("Failed to fetch products:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch products")
    } finally {
      setLoading(false)
    }
  }, [typeFilter, categoryFilter])

  // Fetch categories for subcategory filtering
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

  const refreshProducts = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      params.set("includeInactive", "true")
      if (typeFilter) {
        params.set("type", typeFilter)
      }
      if (categoryFilter) {
        params.set("categoryId", categoryFilter)
      }
      
      const response = await fetch(`/api/products?${params.toString()}`)
      
      if (response.ok) {
        const data = await response.json()
        setProducts(data.products || [])
      }
    } catch (err) {
      console.error("Failed to refresh products:", err)
    }
  }, [typeFilter, categoryFilter])

  useEffect(() => {
    fetchProducts()
    fetchCategories()
  }, [fetchProducts, fetchCategories, activeBusiness])

  // Get current category info if filtering by category
  const currentCategory = categoryFilter ? categories.find(c => c.id === categoryFilter) : null
  const subcategories = categoryFilter ? categories.filter(c => c.parent_id === categoryFilter && c.is_active) : []

  const getPageInfo = () => {
    // If filtering by category, show category info
    if (currentCategory) {
      return {
        title: currentCategory.name,
        description: currentCategory.description || `Products in the ${currentCategory.name} category.`
      }
    }
    
    switch (typeFilter) {
      case "physical":
        return {
          title: "Physical Products",
          description: "Manage your physical products and inventory items."
        }
      case "service":
        return {
          title: "Services",
          description: "Manage your service items like labor and consulting."
        }
      case "digital":
        return {
          title: "Digital Products",
          description: "Manage your digital products and downloadable items."
        }
      case "fee":
        return {
          title: "Fees",
          description: "Manage fees like shipping, handling, and other charges."
        }
      default:
        return {
          title: "Product Management",
          description: "Full management of your products, services, digital items, and fees."
        }
    }
  }

  const pageInfo = getPageInfo()

  if (loading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "Product Management", href: "/products-management/products" },
            { label: "Products" },
            ...(currentCategory ? [{ label: currentCategory.name }] : typeFilter ? [{ label: pageInfo.title }] : [])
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
            { label: "Workspace" },
            { label: "Product Management", href: "/products-management/products" },
            { label: "Products" },
            ...(currentCategory ? [{ label: currentCategory.name }] : typeFilter ? [{ label: pageInfo.title }] : [])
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
          { label: "Workspace" },
          { label: "Product Management", href: "/products-management/products" },
          { label: "Products" },
          ...(currentCategory ? [{ label: currentCategory.name }] : typeFilter ? [{ label: pageInfo.title }] : [])
        ]}
      />
      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">{pageInfo.title}</h1>
            <p className="text-sm text-muted-foreground">
              {pageInfo.description}
            </p>
          </div>
          <ProductsPageHeader userRole={user?.role || ""} onRefresh={refreshProducts} products={products} />
        </div>

        <ProductsTable 
          products={products} 
          userRole={user?.role || ""}
          showTypeFilter={!typeFilter && !categoryFilter}
          subcategories={subcategories}
          currentCategoryId={categoryFilter}
          onRefresh={refreshProducts}
        />
      </section>
    </div>
  )
}
