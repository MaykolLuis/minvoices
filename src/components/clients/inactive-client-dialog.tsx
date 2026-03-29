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
import { Ban, CircleCheck } from "lucide-react"
import { toast } from "sonner"

interface InactiveClientDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  client: {
    id: string
    name: string
    company_name?: string | null
    status?: "active" | "inactive" | "blocked" | "archived"
  } | null
  onSuccess?: () => void
}

export function InactiveClientDialog({ open, onOpenChange, client, onSuccess }: InactiveClientDialogProps) {
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const isInactive = client?.status === "inactive"

  const handleAction = async () => {
    if (!client) return

    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/clients/${client.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: isInactive ? "active" : "inactive",
        }),
      })

      if (response.ok) {
        toast.success(`Client ${isInactive ? "activated" : "deactivated"}`, { description: `"${client.name}" has been ${isInactive ? "activated" : "marked as inactive"}.` })
        onSuccess?.()
        onOpenChange(false)
      } else {
        const data = await response.json()
        setError(data.error || `Failed to ${isInactive ? "activate" : "deactivate"} client`)
        toast.error(`Failed to ${isInactive ? "activate" : "deactivate"} client`, { description: data.error })
      }
    } catch (error) {
      console.error(`Failed to ${isInactive ? "activate" : "deactivate"} client:`, error)
      setError(`Failed to ${isInactive ? "activate" : "deactivate"} client`)
      toast.error(`Failed to ${isInactive ? "activate" : "deactivate"} client`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <div
            aria-hidden="true"
            className={`flex size-9 shrink-0 items-center justify-center rounded-full border ${
              isInactive 
                ? "border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950" 
                : "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950"
            }`}
          >
            {isInactive ? (
              <CircleCheck className="text-green-600 dark:text-green-400" size={16} />
            ) : (
              <Ban className="text-amber-600 dark:text-amber-400" size={16} />
            )}
          </div>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isInactive ? "Activate client?" : "Mark as inactive?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isInactive ? (
                <>
                  This will activate <strong>{client?.name}</strong>
                  {client?.company_name && ` (${client.company_name})`} and restore their active status. They will be fully available for use.
                </>
              ) : (
                <>
                  This will mark <strong>{client?.name}</strong>
                  {client?.company_name && ` (${client.company_name})`} as inactive. Inactive clients are temporarily unavailable but can be easily reactivated.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
        </div>
        {error && (
          <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
            {error}
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleAction}
            disabled={loading}
            className={isInactive ? "px-4 bg-green-600 hover:bg-green-700" : "px-4 bg-amber-600 hover:bg-amber-700"}
          >
            {loading ? (
              isInactive ? "Activating..." : "Deactivating..."
            ) : (
              isInactive ? "Activate" : "Mark Inactive"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
