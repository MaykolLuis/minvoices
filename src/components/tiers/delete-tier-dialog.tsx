"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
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
import { toast } from "sonner"

interface DeleteTierDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tier: any | null
  onTierDeleted?: () => void
}

export function DeleteTierDialog({ open, onOpenChange, tier, onTierDeleted }: DeleteTierDialogProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = React.useState(false)

  const handleDelete = async () => {
    if (!tier) return

    setIsLoading(true)
    try {
      const response = await fetch(`/api/tiers/${tier.id}`, {
        method: "DELETE",
      })

      if (!response.ok) {
        throw new Error("Failed to delete tier")
      }

      toast.success("Tier deleted", { description: `"${tier.name}" has been deleted.` })
      onOpenChange(false)
      onTierDeleted?.()
      router.refresh()
    } catch (error) {
      console.error("Failed to delete tier:", error)
      toast.error("Failed to delete tier")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete the tier "{tier?.name}".
            {tier?.is_default && " This is a default tier - deleting it may affect new client assignments."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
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
