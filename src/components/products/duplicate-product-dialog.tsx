"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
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
import { Copy, Loader2 } from "lucide-react"

interface DuplicateProductDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: { 
    id: string
    name: string
    sku: string | null
    [key: string]: any 
  } | null
  onSuccess?: () => void
  redirectToNew?: boolean
}

export function DuplicateProductDialog({ 
  open, 
  onOpenChange, 
  product, 
  onSuccess,
  redirectToNew = true
}: DuplicateProductDialogProps) {
  const router = useRouter()
  const [loading, setLoading] = React.useState(false)

  if (!product) return null

  const handleDuplicate = async () => {
    setLoading(true)
    try {
      const response = await fetch(`/api/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...product,
          id: undefined,
          name: `${product.name} (Copy)`,
          sku: product.sku ? `${product.sku}-COPY` : null,
          created_at: undefined,
          updated_at: undefined,
        }),
      })
      if (response.ok) {
        const data = await response.json()
        onSuccess?.()
        onOpenChange(false)
        if (redirectToNew && data.product?.id) {
          router.push(`/products/${data.product.id}`)
        }
      }
    } catch (err) {
      console.error("Failed to duplicate product:", err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Duplicate Product</AlertDialogTitle>
          <AlertDialogDescription>
            This will create a copy of "{product.name}" with "(Copy)" appended to the name. 
            The duplicate will have a new SKU and you'll be redirected to the new product.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
          <AlertDialogAction 
            onClick={handleDuplicate}
            disabled={loading}
            className="px-4 bg-blue-600 hover:bg-blue-700"
          >
            {loading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Copy className="mr-2 h-4 w-4" />
            )}
            Duplicate
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
