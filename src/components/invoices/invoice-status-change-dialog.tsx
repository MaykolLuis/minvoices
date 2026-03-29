"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { AlertCircle, Loader2 } from "lucide-react"

interface InvoiceStatusChangeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoiceId: string
  invoiceNumber: string
  currentStatusName: string
  newStatusName: string
  newStatusId: string
  onConfirm: (statusId: string, restock: boolean) => Promise<void>
}

export function InvoiceStatusChangeDialog({
  open,
  onOpenChange,
  invoiceId,
  invoiceNumber,
  currentStatusName,
  newStatusName,
  newStatusId,
  onConfirm,
}: InvoiceStatusChangeDialogProps) {
  const [restock, setRestock] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const isCancelled = newStatusName.toLowerCase() === "cancelled"
  const isRefunded = newStatusName.toLowerCase() === "refunded"
  const showRestockOption = isCancelled || isRefunded

  React.useEffect(() => {
    if (open) {
      setRestock(isCancelled) // Auto-check for cancelled
      setIsSubmitting(false)
    }
  }, [open, isCancelled])

  const handleConfirm = async () => {
    setIsSubmitting(true)
    try {
      await onConfirm(newStatusId, restock)
      onOpenChange(false)
    } catch (error) {
      console.error("Status change error:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Change Invoice Status</DialogTitle>
          <DialogDescription>
            Change status of invoice <span className="font-medium text-foreground">{invoiceNumber}</span> from{" "}
            <span className="font-medium text-foreground">{currentStatusName}</span> to{" "}
            <span className="font-medium text-foreground">{newStatusName}</span>
          </DialogDescription>
        </DialogHeader>

        {showRestockOption && (
          <div className="space-y-3 py-4">
            <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <AlertCircle className="size-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <div className="space-y-2 flex-1">
                <p className="text-sm text-amber-900 dark:text-amber-100">
                  This action will affect inventory stock levels.
                </p>
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="restock"
                    checked={restock}
                    onCheckedChange={(checked) => setRestock(checked === true)}
                  />
                  <Label
                    htmlFor="restock"
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                  >
                    Restock items to inventory
                  </Label>
                </div>
                <p className="text-xs text-muted-foreground">
                  {restock
                    ? "Stock quantities will be restored to their original locations."
                    : "Stock quantities will remain unchanged."}
                </p>
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={isSubmitting}
          >
            {isSubmitting && <Loader2 className="size-4 mr-2 animate-spin" />}
            Confirm Change
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
