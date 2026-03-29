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
import { CircleX, CircleCheck } from "lucide-react"
import { toast } from "sonner"

interface BlockClientDialogProps {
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

export function BlockClientDialog({ open, onOpenChange, client, onSuccess }: BlockClientDialogProps) {
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const isBlocked = client?.status === "blocked"

  const handleAction = async () => {
    if (!client) return

    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/clients/${client.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: isBlocked ? "active" : "blocked",
        }),
      })

      if (response.ok) {
        toast.success(`Client ${isBlocked ? "unblocked" : "blocked"}`, { description: `"${client.name}" has been ${isBlocked ? "unblocked" : "blocked"}.` })
        onSuccess?.()
        onOpenChange(false)
      } else {
        const data = await response.json()
        setError(data.error || `Failed to ${isBlocked ? "unblock" : "block"} client`)
        toast.error(`Failed to ${isBlocked ? "unblock" : "block"} client`, { description: data.error })
      }
    } catch (error) {
      console.error(`Failed to ${isBlocked ? "unblock" : "block"} client:`, error)
      setError(`Failed to ${isBlocked ? "unblock" : "block"} client`)
      toast.error(`Failed to ${isBlocked ? "unblock" : "block"} client`)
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
              isBlocked 
                ? "border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950" 
                : "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950"
            }`}
          >
            {isBlocked ? (
              <CircleCheck className="text-green-600 dark:text-green-400" size={16} />
            ) : (
              <CircleX className="text-red-600 dark:text-red-400" size={16} />
            )}
          </div>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isBlocked ? "Unblock client?" : "Block client?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isBlocked ? (
                <>
                  This will unblock <strong>{client?.name}</strong>
                  {client?.company_name && ` (${client.company_name})`} and restore their access. They will be able to be used in invoices again.
                </>
              ) : (
                <>
                  This will block <strong>{client?.name}</strong>
                  {client?.company_name && ` (${client.company_name})`}. Blocked clients cannot be used in new invoices or transactions.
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
            className={isBlocked ? "px-4 bg-green-600 hover:bg-green-700" : "px-4 bg-red-600 hover:bg-red-700"}
          >
            {loading ? (
              isBlocked ? "Unblocking..." : "Blocking..."
            ) : (
              isBlocked ? "Unblock" : "Block"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
