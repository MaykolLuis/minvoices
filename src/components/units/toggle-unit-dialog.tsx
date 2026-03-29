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

interface Unit {
  id: string
  name: string
  abbreviation: string
  is_active: number
  created_at: string
}

interface ToggleUnitDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  unit: Unit | null
  onSuccess?: () => void
}

export function ToggleUnitDialog({ open, onOpenChange, unit, onSuccess }: ToggleUnitDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)

  const isActive = unit?.is_active === 1
  const action = isActive ? "deactivate" : "activate"
  const actionTitle = isActive ? "Deactivate" : "Activate"

  const handleToggle = async () => {
    if (!unit) return

    setIsLoading(true)
    try {
      const response = await fetch(`/api/units/${unit.id}`, {
        method: "PATCH",
      })

      if (!response.ok) {
        throw new Error(`Failed to ${action} unit`)
      }

      toast.success(`Unit ${isActive ? "deactivated" : "activated"}`, { description: `"${unit.name}" has been ${isActive ? "deactivated" : "activated"}.` })
      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error(`Failed to ${action} unit:`, error)
      toast.error(`Failed to ${action} unit`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <AlertDialogHeader>
            <AlertDialogTitle>{actionTitle} unit?</AlertDialogTitle>
            <AlertDialogDescription>
              {isActive 
                ? `Are you sure you want to deactivate "${unit?.name}"? Deactivated units won't appear in product selections.`
                : `Are you sure you want to activate "${unit?.name}"? This will make it available for product selections.`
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
