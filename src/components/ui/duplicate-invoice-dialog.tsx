"use client"

import * as React from "react"
import { Copy, Loader2 } from "lucide-react"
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

interface DuplicateInvoiceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoiceNumber: string
  onConfirm: () => Promise<void> | void
}

export function DuplicateInvoiceDialog({
  open,
  onOpenChange,
  invoiceNumber,
  onConfirm,
}: DuplicateInvoiceDialogProps) {
  const [isDuplicating, setIsDuplicating] = React.useState(false)

  const handleConfirm = async () => {
    setIsDuplicating(true)
    try {
      await onConfirm()
    } finally {
      setIsDuplicating(false)
      onOpenChange(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Copy className="size-5" />
            Duplicate Invoice
          </AlertDialogTitle>
          <AlertDialogDescription>
            This will create a copy of invoice <span className="font-medium text-foreground">{invoiceNumber}</span> with
            all its line items, tax rate, discount, and payment details. The new invoice number will have a
            &quot;-COPY&quot; suffix.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDuplicating}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleConfirm} disabled={isDuplicating} className="px-4">
            {isDuplicating ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Duplicating...
              </>
            ) : (
              <>
                <Copy className="mr-2 size-4" />
                Duplicate
              </>
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
