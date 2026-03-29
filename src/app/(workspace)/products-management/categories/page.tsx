"use client"

import * as React from "react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useBusinessContext } from "@/contexts/business-context"
import { Button } from "@/components/ui/button"
import { CategoriesTable } from "@/components/categories/categories-table"
import { CategoryDialog } from "@/components/categories/category-dialog"
import { DeleteCategoryDialog } from "@/components/categories/delete-category-dialog"
import { ChangeSortOrderDialog } from "@/components/categories/change-sort-order-dialog"
import { ToggleCategoryDialog } from "@/components/categories/toggle-category-dialog"
import { Plus } from "lucide-react"
import { toast } from "sonner"

interface Category {
  id: string
  name: string
  description: string | null
  parent_id: string | null
  sort_order: number
  is_active: number
  created_at: string
}

export default function CategoriesPage() {
  const { user } = useCurrentUser()
  const { activeBusiness } = useBusinessContext()
  
  const [categories, setCategories] = React.useState<Category[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  
  // Dialog states
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false)
  const [isSortOrderDialogOpen, setIsSortOrderDialogOpen] = React.useState(false)
  const [isToggleDialogOpen, setIsToggleDialogOpen] = React.useState(false)
  const [selectedCategory, setSelectedCategory] = React.useState<Category | null>(null)

  const canManage = user?.role === "owner" || user?.role === "admin"

  // Fetch categories
  const fetchCategories = React.useCallback(async () => {
    try {
      const response = await fetch("/api/product-categories?includeInactive=true")
      if (response.ok) {
        const data = await response.json()
        setCategories(data.categories || [])
      }
    } catch (error) {
      console.error("Error fetching categories:", error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchCategories()
  }, [fetchCategories, activeBusiness])

  const seedCategories = async () => {
    try {
      const response = await fetch("/api/product-categories/seed", { method: "POST" })
      if (response.ok) {
        await fetchCategories()
        window.dispatchEvent(new CustomEvent("categories-changed"))
        toast.success("Default categories seeded")
      }
    } catch (error) {
      console.error("Error seeding categories:", error)
      toast.error("Failed to seed categories")
    }
  }

  const handleBulkToggle = async (categoriesToToggle: Category[]) => {
    try {
      for (const category of categoriesToToggle) {
        await fetch(`/api/product-categories/${category.id}`, { method: "PATCH" })
      }
      await fetchCategories()
      window.dispatchEvent(new CustomEvent("categories-changed"))
      toast.success(`${categoriesToToggle.length} categor${categoriesToToggle.length > 1 ? "ies" : "y"} toggled`)
    } catch (error) {
      console.error("Error toggling categories:", error)
      toast.error("Failed to toggle categories")
    }
  }

  const handleBulkDelete = async (categoriesToDelete: Category[]) => {
    try {
      for (const category of categoriesToDelete) {
        await fetch(`/api/product-categories/${category.id}`, { method: "DELETE" })
      }
      await fetchCategories()
      window.dispatchEvent(new CustomEvent("categories-changed"))
      toast.success(`${categoriesToDelete.length} categor${categoriesToDelete.length > 1 ? "ies" : "y"} deleted`)
    } catch (error) {
      console.error("Error deleting categories:", error)
      toast.error("Failed to delete categories")
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Product Management", href: "/products-management/products" }, { label: "Categories" }]} />
        <PageLoader message="Loading categories..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Product Management", href: "/products-management/products" }, { label: "Categories" }]} />
      
      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Product Categories</h1>
            <p className="text-sm text-muted-foreground">
              Organize your products into categories for easier management.
            </p>
          </div>
          {canManage && (
            <Button onClick={() => setIsAddDialogOpen(true)}>
              <Plus className="mr-2 size-4" />
              Add Category
            </Button>
          )}
        </div>

        <CategoriesTable 
          categories={categories} 
          userRole={user?.role || ""}
          onAddCategory={() => setIsAddDialogOpen(true)}
          onEditCategory={(category) => {
            setSelectedCategory(category)
            setIsEditDialogOpen(true)
          }}
          onDeleteCategory={(category) => {
            setSelectedCategory(category)
            setIsDeleteDialogOpen(true)
          }}
          onToggleCategory={(category) => {
            setSelectedCategory(category)
            setIsToggleDialogOpen(true)
          }}
          onChangeSortOrder={(category) => {
            setSelectedCategory(category)
            setIsSortOrderDialogOpen(true)
          }}
          onBulkToggle={handleBulkToggle}
          onBulkDelete={handleBulkDelete}
          onSeedCategories={seedCategories}
        />
      </section>

      {/* Dialogs */}
      <CategoryDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        category={null}
        allCategories={categories}
        onSuccess={fetchCategories}
      />
      <CategoryDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        category={selectedCategory}
        allCategories={categories}
        onSuccess={fetchCategories}
      />
      <DeleteCategoryDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        category={selectedCategory}
        onSuccess={fetchCategories}
      />
      <ChangeSortOrderDialog
        open={isSortOrderDialogOpen}
        onOpenChange={setIsSortOrderDialogOpen}
        category={selectedCategory}
        allCategories={categories}
        onSuccess={fetchCategories}
      />
      <ToggleCategoryDialog
        open={isToggleDialogOpen}
        onOpenChange={setIsToggleDialogOpen}
        category={selectedCategory}
        onSuccess={fetchCategories}
      />
    </div>
  )
}
