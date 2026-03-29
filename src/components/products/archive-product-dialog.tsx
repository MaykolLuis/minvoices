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
import { Loader2 } from "lucide-react"

interface ArchiveProductDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: { id: string; name: string; is_active: number } | null
  onSuccess?: () => void
}

export function ArchiveProductDialog({ 
  open, 
  onOpenChange, 
  product, 
  onSuccess 
}: ArchiveProductDialogProps) {
  const [loading, setLoading] = React.useState(false)

  if (!product) return null

  const isArchived = product.is_active === 0

  const handleAction = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: isArchived ? 1 : 0 }),
      })
      if (response.ok) {
        onSuccess?.()
        onOpenChange(false)
      }
    } catch (err) {
      console.error("Failed to update product:", err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isArchived ? "Restore Product" : "Archive Product"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isArchived 
              ? `Are you sure you want to restore "${product.name}"? This will make the product active and visible again.`
              : `Are you sure you want to archive "${product.name}"? Archived products won't appear in product listings but can be restored later.`
            }
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction 
            onClick={handleAction}
            disabled={loading}
            className={isArchived ? "px-4 bg-green-600 hover:bg-green-700" : "px-4 bg-orange-600 hover:bg-orange-700"}
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isArchived ? "Restore" : "Archive"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
