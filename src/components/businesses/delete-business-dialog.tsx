"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, Loader2, Trash2, CheckCircle2 } from "lucide-react"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"

interface DeleteBusinessDialogProps {
  business: {
    id: string
    name: string
  } | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}

type DeleteState = "confirm" | "deleting" | "success"

export function DeleteBusinessDialog({
  business,
  open,
  onOpenChange,
  onDeleted,
}: DeleteBusinessDialogProps) {
  const router = useRouter()
  const [deleteState, setDeleteState] = React.useState<DeleteState>("confirm")
  const [confirmText, setConfirmText] = React.useState("")

  React.useEffect(() => {
    if (open) {
      setConfirmText("")
      setDeleteState("confirm")
    }
  }, [open])

  const handleDelete = async () => {
    if (!business || confirmText !== business.name) return

    setDeleteState("deleting")
    const startTime = Date.now()
    const MIN_DELETING_TIME = 2000 // Minimum 2 seconds to show deleting state
    
    try {
      const response = await fetch(`/api/businesses/${business.id}`, {
        method: "DELETE",
      })

      if (response.ok) {
        // Ensure minimum display time for deleting state
        const elapsed = Date.now() - startTime
        const remainingTime = Math.max(0, MIN_DELETING_TIME - elapsed)
        
        setTimeout(() => {
          setDeleteState("success")
          toast.success("Business deleted", { description: `"${business.name}" has been permanently removed.` })
          
          // Dispatch event to refresh the navbar business-switcher
          window.dispatchEvent(new CustomEvent("business-deleted"))
          
          // Wait a moment to show success state, then close
          setTimeout(() => {
            onOpenChange(false)
            onDeleted?.()
            router.refresh()
          }, 1500)
        }, remainingTime)
      } else {
        const data = await response.json()
        setDeleteState("confirm")
        toast.error("Failed to delete business", { description: data.error })
      }
    } catch (error) {
      console.error("Failed to delete business:", error)
      setDeleteState("confirm")
      toast.error("Failed to delete business")
    }
  }

  if (!business) return null

  const isConfirmed = confirmText === business.name

  // Deleting state - show progress feedback
  if (deleteState === "deleting") {
    return (
      <AlertDialog open={open} onOpenChange={() => {}}>
        <AlertDialogContent className="max-w-md">
          <div className="flex flex-col items-center justify-center py-8 space-y-4">
            <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center">
              <Trash2 className="h-8 w-8 text-destructive" />
            </div>
            <Loader2 className="h-6 w-6 text-destructive animate-spin" />
            <div className="text-center space-y-2">
              <h3 className="text-lg font-semibold">Deleting Business...</h3>
              <p className="text-sm text-muted-foreground">
                Removing all data associated with <span className="font-medium text-foreground">{business.name}</span>
              </p>
            </div>
            <div className="w-full max-w-xs space-y-1">
              <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                <div 
                  className="h-full bg-destructive rounded-full transition-all duration-[2000ms] ease-linear" 
                  style={{ 
                    width: "100%",
                    animation: "progress 2s ease-out forwards"
                  }} 
                />
              </div>
              <style jsx>{`
                @keyframes progress {
                  from { width: 0%; }
                  to { width: 100%; }
                }
              `}</style>
              <p className="text-xs text-center text-muted-foreground">
                Wiping business data, users, and settings...
              </p>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    )
  }

  // Success state
  if (deleteState === "success") {
    return (
      <AlertDialog open={open} onOpenChange={() => {}}>
        <AlertDialogContent className="max-w-md">
          <div className="flex flex-col items-center justify-center py-8 space-y-4">
            <div className="h-16 w-16 rounded-full bg-green-500/10 flex items-center justify-center">
              <CheckCircle2 className="h-8 w-8 text-green-500" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="text-lg font-semibold">Business Deleted</h3>
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{business.name}</span> has been permanently removed.
              </p>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    )
  }

  // Confirm state (default)
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Delete Business
          </AlertDialogTitle>
          <AlertDialogDescription className="text-muted-foreground">
            This will permanently remove the business from the system.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="my-4 p-4 rounded-lg border-2 border-destructive/20 bg-destructive/5 space-y-2">
          <p className="text-sm text-foreground">
            All data associated with this business will be permanently wiped, including settings, configurations, and user associations.
          </p>
          <p className="text-sm text-destructive font-medium">
            This action cannot be undone.
          </p>
        </div>

        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Please type <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-foreground">{business.name}</code> to confirm.
          </p>
          <Input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={business.name}
            className="font-mono"
          />
        </div>

        <AlertDialogFooter className="mt-4">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={!isConfirmed}
          >
            Delete Business
          </Button>
        </AlertDialogFooter>

        <p className="text-xs text-center text-muted-foreground mt-2">
          Don't worry, nothing will happen if you click the button above without typing the confirmation.
        </p>
      </AlertDialogContent>
    </AlertDialog>
  )
}
