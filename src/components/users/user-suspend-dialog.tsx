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
import { Loader2, PauseIcon, PlayIcon } from "lucide-react"

interface UserSuspendDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: {
    id: string
    name: string
    suspended_at?: string | null
  } | null
  onSuccess?: () => void
}

export function UserSuspendDialog({ open, onOpenChange, user, onSuccess }: UserSuspendDialogProps) {
  const [loading, setLoading] = React.useState(false)
  const isSuspended = Boolean(user?.suspended_at)

  const handleAction = async () => {
    if (!user) return

    setLoading(true)
    try {
      const response = await fetch(`/api/users/${user.id}/suspend`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suspend: !isSuspended }),
      })

      if (response.ok) {
        onOpenChange(false)
        onSuccess?.()
      }
    } catch (error) {
      console.error("Failed to update user status:", error)
    } finally {
      setLoading(false)
    }
  }

  if (!user) return null

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <div
            aria-hidden="true"
            className={`flex size-9 shrink-0 items-center justify-center rounded-full border ${
              isSuspended ? "border-green-500/20 bg-green-500/10" : "border-amber-500/20 bg-amber-500/10"
            }`}
          >
            {isSuspended ? (
              <PlayIcon className="text-green-600 opacity-80" size={16} />
            ) : (
              <PauseIcon className="text-amber-600 opacity-80" size={16} />
            )}
          </div>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isSuspended ? "Activate user" : "Suspend user"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isSuspended ? (
                <>
                  Are you sure you want to activate <span className="font-medium text-foreground">{user.name}</span>? 
                  They will regain access to the workspace.
                </>
              ) : (
                <>
                  Are you sure you want to suspend <span className="font-medium text-foreground">{user.name}</span>? 
                  They will lose access to the workspace until reactivated.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleAction}
            disabled={loading}
            className={isSuspended ? "px-4" : "bg-amber-600 px-4 text-white hover:bg-amber-700"}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {isSuspended ? "Activating..." : "Suspending..."}
              </>
            ) : (
              isSuspended ? "Activate" : "Suspend"
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
