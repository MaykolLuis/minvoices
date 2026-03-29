"use client"

import * as React from "react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { cn } from "@/lib/utils"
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

interface ToggleCategoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  category: Category | null
  onSuccess?: () => void
}

export function ToggleCategoryDialog({ open, onOpenChange, category, onSuccess }: ToggleCategoryDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)

  const isActive = category?.is_active === 1
  const action = isActive ? "deactivate" : "activate"
  const actionTitle = isActive ? "Deactivate" : "Activate"

  const handleToggle = async () => {
    if (!category) return

    setIsLoading(true)
    try {
      const response = await fetch(`/api/product-categories/${category.id}`, {
        method: "PATCH",
      })

      if (!response.ok) {
        throw new Error(`Failed to ${action} category`)
      }

      toast.success(`Category ${isActive ? "deactivated" : "activated"}`, { description: `"${category.name}" has been ${isActive ? "deactivated" : "activated"}.` })
      onOpenChange(false)
      onSuccess?.()
      // Dispatch event to refresh sidebar
      window.dispatchEvent(new CustomEvent("categories-changed"))
    } catch (error) {
      console.error(`Failed to ${action} category:`, error)
      toast.error(`Failed to ${action} category`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>{actionTitle} category?</AlertDialogTitle>
            <AlertDialogDescription>
              {isActive 
                ? `Are you sure you want to deactivate "${category?.name}"? Deactivated categories won't appear in product selections.`
                : `Are you sure you want to activate "${category?.name}"? This will make it available for product selections.`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleToggle}
            disabled={isLoading}
            className={cn(
              "px-4",
              isActive 
                ? "bg-orange-600 hover:bg-orange-700 focus:ring-orange-600" 
                : "bg-green-600 hover:bg-green-700 focus:ring-green-600"
            )}
          >
            {isLoading ? `${actionTitle.slice(0, -1)}ing...` : actionTitle}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
