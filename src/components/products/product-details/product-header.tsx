"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  MoreHorizontal,
  Pencil,
  Image as ImageIcon,
  Copy,
  Archive,
  RotateCcw,
  Trash2,
  FileText,
  Package,
  Wrench,
  Download,
  Receipt,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { cn } from "@/lib/utils"

const productTypeConfig = {
  physical: { label: "Physical", icon: Package, color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
  product: { label: "Physical", icon: Package, color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" }, // Legacy
  service: { label: "Service", icon: Wrench, color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400" },
  digital: { label: "Digital", icon: Download, color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  fee: { label: "Fee", icon: Receipt, color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" },
}

interface Product {
  id: string
  name: string
  type: "physical" | "product" | "service" | "digital" | "fee"
  sku?: string | null
  is_active?: number
  status?: "active" | "inactive" | "archived"
}

interface ProductHeaderProps {
  product: Product
  canEdit?: boolean
  onEdit?: () => void
  onChangeImage?: () => void
  onDuplicate?: () => void
  onArchive?: () => void
  onRestore?: () => void
  onDelete?: () => void
}

export function ProductHeader({
  product,
  canEdit = false,
  onEdit,
  onChangeImage,
  onDuplicate,
  onArchive,
  onRestore,
  onDelete,
}: ProductHeaderProps) {
  const router = useRouter()
  const [showDeleteDialog, setShowDeleteDialog] = React.useState(false)

  const typeConfig = productTypeConfig[product.type] || productTypeConfig.product
  const TypeIcon = typeConfig.icon

  const isArchived = product.status === "archived" || product.is_active === 0
  const statusLabel = isArchived ? "Archived" : "Active"
  const statusColor = isArchived 
    ? "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400"
    : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"

  const handleDelete = () => {
    setShowDeleteDialog(false)
    onDelete?.()
  }

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight">{product.name}</h1>
            <Badge variant="secondary" className={cn("gap-1", typeConfig.color)}>
              <TypeIcon className="h-3 w-3" />
              {typeConfig.label}
            </Badge>
            <Badge variant="secondary" className={statusColor}>
              {statusLabel}
            </Badge>
          </div>
          {product.sku && (
            <p className="text-sm text-muted-foreground">
              SKU: {product.sku}
            </p>
          )}
        </div>

        {canEdit && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="gap-2">
                Actions
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={onEdit}>
                <Pencil className="mr-2 h-4 w-4" />
                Edit Product
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onChangeImage}>
                <ImageIcon className="mr-2 h-4 w-4" />
                Change Cover Image
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onDuplicate}>
                <Copy className="mr-2 h-4 w-4" />
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem disabled>
                <FileText className="mr-2 h-4 w-4" />
                Add to Invoice
                <span className="ml-auto text-xs text-muted-foreground">Soon</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {isArchived ? (
                <DropdownMenuItem onClick={onRestore}>
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Restore
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={onArchive}>
                  <Archive className="mr-2 h-4 w-4" />
                  Archive
                </DropdownMenuItem>
              )}
              <DropdownMenuItem 
                onClick={() => setShowDeleteDialog(true)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{product.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
