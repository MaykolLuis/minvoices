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

interface Product {
  id: string
  name: string
  is_active: number | boolean
}

interface ToggleProductDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: Product | null
  onSuccess?: () => void
}

export function ToggleProductDialog({ open, onOpenChange, product, onSuccess }: ToggleProductDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)

  const isActive = typeof product?.is_active === 'boolean' 
    ? product.is_active 
    : product?.is_active === 1
  const action = isActive ? "deactivate" : "activate"
  const actionTitle = isActive ? "Deactivate" : "Activate"

  const handleToggle = async () => {
    if (!product) return

    setIsLoading(true)
    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: "PATCH",
      })

      if (!response.ok) {
        throw new Error(`Failed to ${action} product`)
      }

      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error(`Failed to ${action} product:`, error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>{actionTitle} product?</AlertDialogTitle>
            <AlertDialogDescription>
              {isActive 
                ? `Are you sure you want to deactivate "${product?.name}"? Deactivated products won't appear in invoice selections.`
                : `Are you sure you want to activate "${product?.name}"? This will make it available for invoice selections.`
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
