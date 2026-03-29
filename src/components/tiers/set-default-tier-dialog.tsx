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

interface SetDefaultTierDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  tier: any | null
  onTierUpdated?: () => void
}

export function SetDefaultTierDialog({ open, onOpenChange, tier, onTierUpdated }: SetDefaultTierDialogProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = React.useState(false)

  const handleSetDefault = async () => {
    if (!tier) return

    setIsLoading(true)
    try {
      const response = await fetch(`/api/tiers/${tier.id}/default`, {
        method: "PUT",
      })

      if (!response.ok) {
        throw new Error("Failed to set default tier")
      }

      onOpenChange(false)
      onTierUpdated?.()
      router.refresh()
    } catch (error) {
      console.error("Failed to set default tier:", error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Set as Default Tier?</AlertDialogTitle>
          <AlertDialogDescription>
            This will set "{tier?.name}" as the default pricing tier for new clients. 
            The current default tier will no longer be the default.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleSetDefault}
            disabled={isLoading}
            className="px-4"
          >
            {isLoading ? "Setting..." : "Set as Default"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
