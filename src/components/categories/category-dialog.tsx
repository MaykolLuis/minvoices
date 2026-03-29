"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Loader2 } from "lucide-react"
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

interface CategoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  category: Category | null
  allCategories: Category[]
  onSuccess?: () => void
}

export function CategoryDialog({ open, onOpenChange, category, allCategories, onSuccess }: CategoryDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [formData, setFormData] = React.useState({
    name: "",
    description: "",
    parent_id: "",
  })

  React.useEffect(() => {
    if (category && open) {
      setFormData({
        name: category.name,
        description: category.description || "",
        parent_id: category.parent_id || "",
      })
    } else if (!category && open) {
      setFormData({
        name: "",
        description: "",
        parent_id: "",
      })
    }
    setError(null)
  }, [category, open])

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  // Get available parent categories (exclude self for edit)
  const getAvailableParents = () => {
    if (!category) return allCategories.filter(c => c.is_active)
    return allCategories.filter(c => c.id !== category.id && c.is_active)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.name.trim()) {
      setError("Name is required")
      return
    }

    setIsLoading(true)
    setError(null)
    
    try {
      const url = category ? `/api/product-categories/${category.id}` : "/api/product-categories"
      const method = category ? "PUT" : "POST"

      const payload = {
        name: formData.name,
        description: formData.description || null,
        parent_id: formData.parent_id || null,
      }

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to save category")
      }

      toast.success(category ? "Category updated" : "Category created", { description: `"${formData.name}" has been ${category ? "updated" : "created"}.` })
      onOpenChange(false)
      onSuccess?.()
      // Dispatch event to refresh sidebar
      window.dispatchEvent(new CustomEvent("categories-changed"))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save category")
      toast.error("Failed to save category", { description: err instanceof Error ? err.message : undefined })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>{category ? "Edit Category" : "Add New Category"}</DialogTitle>
          <DialogDescription>
            {category 
              ? "Update the category information. Click save when you're done."
              : "Create a new product category. Click save when you're done."
            }
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
              {error}
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              placeholder="e.g., Services, Parts, Digital"
              value={formData.name}
              onChange={(e) => handleChange("name", e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description <span className="text-muted-foreground text-xs">(optional)</span></Label>
            <Textarea
              id="description"
              placeholder="Brief description of this category"
              value={formData.description}
              onChange={(e) => handleChange("description", e.target.value)}
              rows={2}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="parent">Parent Category <span className="text-muted-foreground text-xs">(optional)</span></Label>
            <Select
              value={formData.parent_id}
              onValueChange={(value) => handleChange("parent_id", value === "__none__" ? "" : value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select parent category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">No parent (root category)</SelectItem>
                {getAvailableParents().map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Nest this category under another for hierarchical organization.
            </p>
          </div>
          <DialogFooter>
            <Button 
              type="button" 
              variant="outline" 
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {category ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
