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
import { ArchiveXIcon, RotateCcwIcon } from "lucide-react"
import { toast } from "sonner"

interface ArchiveClientDialogProps {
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

export function ArchiveClientDialog({ open, onOpenChange, client, onSuccess }: ArchiveClientDialogProps) {
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const handleArchive = async () => {
    if (!client) return

    setLoading(true)
    setError(null)

    const isRestore = client.status === "archived"
    const action = isRestore ? "restore" : "archive"

    try {
      const response = await fetch(`/api/clients/${client.id}?action=${action}`, {
        method: "DELETE",
      })

      if (response.ok) {
        toast.success(`Client ${action}d`, { description: `"${client.name}" has been ${action}d.` })
        onSuccess?.()
        onOpenChange(false)
      } else {
        const data = await response.json()
        setError(data.error || `Failed to ${action} client`)
        toast.error(`Failed to ${action} client`, { description: data.error })
      }
    } catch (error) {
      console.error(`Failed to ${action} client:`, error)
      setError(`Failed to ${action} client`)
      toast.error(`Failed to ${action} client`)
    } finally {
      setLoading(false)
    }
  }

  const isRestore = client?.status === "archived"
  const action = isRestore ? "restore" : "archive"

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <div
            aria-hidden="true"
            className={`flex size-9 shrink-0 items-center justify-center rounded-full border ${
              isRestore 
                ? "border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950" 
                : "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950"
            }`}
          >
            {isRestore ? (
              <RotateCcwIcon className="text-green-600 dark:text-green-400" size={16} />
            ) : (
              <ArchiveXIcon className="text-amber-600 dark:text-amber-400" size={16} />
            )}
          </div>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isRestore ? "Restore client?" : "Archive client?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isRestore ? (
                <>
                  This will restore <strong>{client?.name}</strong>
                  {client?.company_name && ` (${client.company_name})`} and make them active again.
                </>
              ) : (
                <>
                  This will archive <strong>{client?.name}</strong>
                  {client?.company_name && ` (${client.company_name})`} and remove them from the active clients list. You can restore them later if needed.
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
            onClick={handleArchive}
            disabled={loading}
            className={`px-4 ${
              isRestore 
                ? "bg-green-600 hover:bg-green-700" 
                : "bg-amber-600 hover:bg-amber-700"
            }`}
          >
            {loading ? (
              isRestore ? "Restoring..." : "Archiving..."
            ) : (
              isRestore ? "Restore" : "Archive"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
