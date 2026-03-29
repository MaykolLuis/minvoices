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

interface BulkToggleProductsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  productIds: string[]
  action: "activate" | "deactivate"
  onSuccess?: () => void
}

export function BulkToggleProductsDialog({ 
  open, 
  onOpenChange, 
  productIds, 
  action,
  onSuccess 
}: BulkToggleProductsDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)
  const count = productIds.length
  const actionTitle = action === "activate" ? "Activate" : "Deactivate"

  const handleBulkToggle = async () => {
    if (productIds.length === 0) return

    setIsLoading(true)
    try {
      const response = await fetch("/api/products/bulk-toggle", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          productIds, 
          action 
        }),
      })

      if (!response.ok) {
        throw new Error(`Failed to ${action} products`)
      }

      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error(`Failed to ${action} products:`, error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>{actionTitle} {count} product{count !== 1 ? "s" : ""}?</AlertDialogTitle>
            <AlertDialogDescription>
              {action === "deactivate" 
                ? `Are you sure you want to deactivate ${count} selected product${count !== 1 ? "s" : ""}? Deactivated products won't appear in invoice selections.`
                : `Are you sure you want to activate ${count} selected product${count !== 1 ? "s" : ""}? This will make them available for invoice selections.`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleBulkToggle}
            disabled={isLoading}
            className={cn(
              "px-4",
              action === "deactivate" 
                ? "bg-orange-600 hover:bg-orange-700 focus:ring-orange-600" 
                : "bg-green-600 hover:bg-green-700 focus:ring-green-600"
            )}
          >
            {isLoading ? `${actionTitle.slice(0, -1)}ing...` : `${actionTitle} ${count} product${count !== 1 ? "s" : ""}`}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
