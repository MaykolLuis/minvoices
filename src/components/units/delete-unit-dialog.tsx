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
import { CircleAlertIcon } from "lucide-react"
import { toast } from "sonner"

interface Unit {
  id: string
  name: string
  abbreviation: string
  is_active: number
  created_at: string
}

interface DeleteUnitDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  unit: Unit | null
  onSuccess?: () => void
}

export function DeleteUnitDialog({ open, onOpenChange, unit, onSuccess }: DeleteUnitDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)

  const handleDelete = async () => {
    if (!unit) return

    setIsLoading(true)
    try {
      const response = await fetch(`/api/units/${unit.id}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        throw new Error("Failed to delete unit")
      }

      toast.success("Unit deleted", { description: `"${unit.name}" has been deleted.` })
      onOpenChange(false)
      onSuccess?.()
    } catch (error) {
      console.error("Failed to delete unit:", error)
      toast.error("Failed to delete unit")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10">
            <CircleAlertIcon className="text-destructive opacity-80" size={16} />
          </div>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete unit?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the unit "{unit?.name}" ({unit?.abbreviation}).
            </AlertDialogDescription>
          </AlertDialogHeader>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleDelete}
            disabled={isLoading}
            className="px-4 bg-destructive hover:bg-destructive/90"
          >
            {isLoading ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
