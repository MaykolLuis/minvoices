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
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Loader2 } from "lucide-react"

interface Category {
  id: string
  name: string
  description: string | null
  parent_id: string | null
  sort_order: number
  is_active: number
  created_at: string
}

interface ChangeSortOrderDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  category: Category | null
  allCategories: Category[]
  onSuccess?: () => void
}

export function ChangeSortOrderDialog({ open, onOpenChange, category, allCategories, onSuccess }: ChangeSortOrderDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)
  const [sortOrder, setSortOrder] = React.useState<string>("")

  React.useEffect(() => {
    if (category && open) {
      setSortOrder(String(category.sort_order || 1))
    }
  }, [category, open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!category) return

    setIsLoading(true)
    try {
      const response = await fetch(`/api/product-categories/${category.id}/sort-order`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sort_order: parseInt(sortOrder) }),
      })

      if (!response.ok) {
        throw new Error("Failed to update sort order")
      }

      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error("Failed to update sort order:", error)
    } finally {
      setIsLoading(false)
    }
  }

  // Get sorted categories for display
  const sortedCategories = [...allCategories].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
  
  // Generate available positions (1 to max + 1)
  const maxOrder = Math.max(...allCategories.map(c => c.sort_order || 0), 0)
  const availablePositions = Array.from({ length: maxOrder + 1 }, (_, i) => i + 1)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[450px]">
        <DialogHeader>
          <DialogTitle>Change Sort Order</DialogTitle>
          <DialogDescription>
            Update the display order for "<span className="font-medium">{category?.name}</span>". 
            Lower numbers appear first in the list.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Current Order Display */}
          <div className="rounded-md border p-3 bg-muted/50">
            <p className="text-sm font-medium mb-2">Current Order</p>
            <div className="flex flex-wrap gap-2">
              {sortedCategories.map((c, index) => (
                <Badge 
                  key={c.id} 
                  variant={c.id === category?.id ? "default" : "outline"}
                  className="text-xs"
                >
                  {index + 1}. {c.name}
                </Badge>
              ))}
            </div>
          </div>

          {/* Position Selector */}
          <div className="space-y-2">
            <Label htmlFor="sort_order">New Position</Label>
            <Select value={sortOrder} onValueChange={setSortOrder}>
              <SelectTrigger>
                <SelectValue placeholder="Select position..." />
              </SelectTrigger>
              <SelectContent>
                {availablePositions.map((pos) => {
                  const categoryAtPos = sortedCategories.find((c, idx) => idx + 1 === pos)
                  const isCurrent = category?.sort_order === pos
                  return (
                    <SelectItem key={pos} value={String(pos)}>
                      Position {pos}
                      {categoryAtPos && !isCurrent && ` (currently: ${categoryAtPos.name})`}
                      {isCurrent && " (current)"}
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              Categories are displayed in ascending order. Position 1 appears first.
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
            <Button type="submit" disabled={isLoading || sortOrder === String(category?.sort_order)}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isLoading ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
