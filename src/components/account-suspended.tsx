"use client"

import { ShieldAlertIcon } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface AccountSuspendedProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  suspendedBy: string | null
  suspendedAt: string | null
}

export function AccountSuspended({
  open,
  onOpenChange,
  suspendedBy,
  suspendedAt,
}: AccountSuspendedProps) {
  const formatDate = (dateString: string | null) => {
    if (!dateString) return null
    return new Date(dateString).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <div className="flex flex-col gap-2 max-sm:items-center sm:flex-row sm:gap-4">
          <div
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/20 bg-destructive/10"
          >
            <ShieldAlertIcon className="text-destructive opacity-80" size={16} />
          </div>
          <AlertDialogHeader>
            <AlertDialogTitle>Account Suspended</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3">
                <p>
                  Your account has been suspended and you cannot access the application at this time.
                </p>
                {(suspendedBy || suspendedAt) && (
                  <div className="rounded-lg border bg-muted/50 p-3 text-sm">
                    {suspendedBy && (
                      <p>
                        <span className="text-muted-foreground">Suspended by:</span>{" "}
                        <span className="font-medium text-foreground">{suspendedBy}</span>
                      </p>
                    )}
                    {suspendedAt && (
                      <p>
                        <span className="text-muted-foreground">Date:</span>{" "}
                        <span className="font-medium text-foreground">{formatDate(suspendedAt)}</span>
                      </p>
                    )}
                  </div>
                )}
                <p className="text-muted-foreground">
                  Please contact the administrator or workspace owner to restore your access.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
        </div>
        <AlertDialogFooter>
          <AlertDialogAction onClick={() => onOpenChange(false)} className="px-4">
            Understood
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
