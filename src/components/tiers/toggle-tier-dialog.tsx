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

interface Tier {
  id: string
  name: string
  discount_percentage: number | null
  description: string | null
  is_default: boolean
  sort_order: number
  is_active: number
  created_at: string
  updated_at: string
}

interface ToggleTierDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tier: Tier | null
  onSuccess?: () => void
}

export function ToggleTierDialog({ open, onOpenChange, tier, onSuccess }: ToggleTierDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)

  const isActive = tier?.is_active === 1
  const action = isActive ? "deactivate" : "activate"
  const actionTitle = isActive ? "Deactivate" : "Activate"

  const handleToggle = async () => {
    if (!tier) return

    setIsLoading(true)
    try {
      const response = await fetch(`/api/tiers/${tier.id}`, {
        method: "PATCH",
      })

      if (!response.ok) {
        throw new Error(`Failed to ${action} tier`)
      }

      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error(`Failed to ${action} tier:`, error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>{actionTitle} tier?</AlertDialogTitle>
            <AlertDialogDescription>
              {isActive 
                ? `Are you sure you want to deactivate "${tier?.name}"? Deactivated tiers won't be available for client assignments.`
                : `Are you sure you want to activate "${tier?.name}"? This will make it available for client assignments.`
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
                ? "bg-amber-600 hover:bg-amber-700 focus:ring-amber-600" 
                : "bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-600"
            )}
          >
            {isLoading ? `${actionTitle.slice(0, -1)}ing...` : actionTitle}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
