"use client"

import * as React from "react"
import { Trash2, Loader2, AlertTriangle, CheckCircle2 } from "lucide-react"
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

interface BulkDeleteInvoicesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoiceNumbers: string[]
  onConfirm: () => Promise<{ deleted: number; errors: string[] }>
}

type DeleteState = "confirm" | "deleting" | "success" | "error"

export function BulkDeleteInvoicesDialog({
  open,
  onOpenChange,
  invoiceNumbers,
  onConfirm,
}: BulkDeleteInvoicesDialogProps) {
  const [deleteState, setDeleteState] = React.useState<DeleteState>("confirm")
  const [confirmText, setConfirmText] = React.useState("")
  const [result, setResult] = React.useState<{ deleted: number; errors: string[] } | null>(null)

  const count = invoiceNumbers.length
  const confirmPhrase = `DELETE ${count}`
  const isConfirmed = confirmText === confirmPhrase

  React.useEffect(() => {
    if (open) {
      setConfirmText("")
      setDeleteState("confirm")
      setResult(null)
    }
  }, [open])

  const handleDelete = async () => {
    if (!isConfirmed) return

    setDeleteState("deleting")
    const startTime = Date.now()
    const MIN_DELETING_TIME = 1500

    try {
      const res = await onConfirm()
      setResult(res)

      const elapsed = Date.now() - startTime
      const remainingTime = Math.max(0, MIN_DELETING_TIME - elapsed)

      setTimeout(() => {
        if (res.errors.length > 0 && res.deleted === 0) {
          setDeleteState("error")
        } else {
          setDeleteState("success")
          setTimeout(() => {
            onOpenChange(false)
          }, 1500)
        }
      }, remainingTime)
    } catch {
      setResult({ deleted: 0, errors: ["Unexpected error occurred"] })
      setDeleteState("error")
    }
  }

  // Deleting state - progress feedback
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
              <h3 className="text-lg font-semibold">Deleting Invoices...</h3>
              <p className="text-sm text-muted-foreground">
                Removing {count} invoice{count !== 1 ? "s" : ""} and reversing stock movements
              </p>
            </div>
            <div className="w-full max-w-xs space-y-1">
              <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-destructive rounded-full transition-all duration-[1500ms] ease-linear"
                  style={{
                    width: "100%",
                    animation: "bulk-delete-progress 1.5s ease-out forwards",
                  }}
                />
              </div>
              <style jsx>{`
                @keyframes bulk-delete-progress {
                  from { width: 0%; }
                  to { width: 100%; }
                }
              `}</style>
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
              <h3 className="text-lg font-semibold">Invoices Deleted</h3>
              <p className="text-sm text-muted-foreground">
                {result?.deleted || count} invoice{(result?.deleted || count) !== 1 ? "s" : ""} permanently removed.
              </p>
            </div>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    )
  }

  // Confirm state (default) + error state
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Delete {count} Invoice{count !== 1 ? "s" : ""}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-muted-foreground">
            This will permanently delete the selected invoices and reverse any associated stock movements.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="my-4 p-4 rounded-lg border-2 border-destructive/20 bg-destructive/5 space-y-2">
          <div className="max-h-24 overflow-y-auto text-sm text-foreground">
            {invoiceNumbers.map((num) => (
              <span key={num} className="inline-block mr-2 mb-1 px-2 py-0.5 rounded bg-background border text-xs font-medium">{num}</span>
            ))}
          </div>
          <p className="text-sm text-destructive font-medium">
            This action cannot be undone.
          </p>
        </div>

        {deleteState === "error" && result && (
          <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm space-y-1">
            {result.deleted > 0 && (
              <p className="font-medium">{result.deleted} invoice{result.deleted !== 1 ? "s" : ""} deleted.</p>
            )}
            {result.errors.map((e, i) => (
              <p key={i} className="text-destructive">{e}</p>
            ))}
          </div>
        )}

        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            Please type <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-foreground">{confirmPhrase}</code> to confirm.
          </p>
          <Input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={confirmPhrase}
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
            Delete {count} Invoice{count !== 1 ? "s" : ""}
          </Button>
        </AlertDialogFooter>

        <p className="text-xs text-center text-muted-foreground mt-2">
          Don't worry, nothing will happen if you click the button above without typing the confirmation.
        </p>
      </AlertDialogContent>
    </AlertDialog>
  )
}
