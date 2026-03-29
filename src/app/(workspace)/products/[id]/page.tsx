"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { useParams, useRouter } from "next/navigation"
import Image from "next/image"
import { toast } from "sonner"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { StatusBadge } from "@/components/ui/status-badge"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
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
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog"
import { VisuallyHidden } from "@radix-ui/react-visually-hidden"
import Link from "next/link"
import { SmartBackButton } from "@/components/ui/smart-back-button"
import {
  ArrowLeft,
  Package,
  Wrench,
  Download,
  Receipt,
  DollarSign,
  FileText,
  Loader2,
  MoreHorizontal,
  Pencil,
  Image as ImageIcon,
  ImagePlus,
  Copy,
  Archive,
  RotateCcw,
  Trash2,
  FolderOpen,
  Ruler,
  Percent,
  Hash,
  Boxes,
  AlertTriangle,
  HardDrive,
  StickyNote,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Activity,
  Upload,
  ZoomIn,
  ZoomOut,
  Maximize2,
  X,
  MapPin,
  Bell,
  BellOff,
  TriangleAlert,
  ShoppingCart,
  Settings2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { ProductEditDrawer } from "@/components/products/product-edit-drawer"
import { ProductImageManagerDialog } from "@/components/products/product-image-manager-dialog"
import { ArchiveProductDialog } from "@/components/products/archive-product-dialog"
import { DuplicateProductDialog } from "@/components/products/duplicate-product-dialog"
import { ProductNotesDialog } from "@/components/products/product-notes-dialog"
import { ProductInternalNotes } from "@/components/products/product-details/product-internal-notes"
import { ProductPriceHistory } from "@/components/products/product-details/product-price-history"
import { ProductActivityLog } from "@/components/products/product-details/product-activity-log"
import { ProductStockHistory } from "@/components/products/product-details/product-stock-history"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"
import { ReorderSettingsSheet } from "@/components/inventory/reorder-settings-sheet"

interface Product {
  id: string
  business_id: string
  type: 'physical' | 'product' | 'service' | 'digital' | 'fee'
  name: string
  description: string | null
  sku: string | null
  category_id: string | null
  category_name: string | null
  parent_category_name: string | null
  unit_id: string | null
  unit_name: string | null
  unit_abbreviation: string | null
  default_unit_price: number
  currency_code: string
  cost_price: number | null
  tax_rate_id: string | null
  tax_rate_name: string | null
  tax_rate: number | null
  track_inventory: number
  stock_on_hand: number
  reorder_level: number | null
  low_stock_threshold: number | null
  low_stock_enabled: number
  reorder_quantity: number | null
  file_path: string | null
  image_path: string | null
  thumbnail_path: string | null
  is_active: number
  notes?: string | null
  file_name?: string | null
  file_type?: string | null
  file_size?: number | null
  created_at: string
  updated_at: string
}

interface GalleryImage {
  id: string
  product_id: string
  business_id: string
  image_path: string
  thumbnail_path: string
  alt_text: string | null
  sort_order: number
  is_cover: number
  created_at: string
}

const productTypeConfig = {
  physical: { label: "Physical", icon: Package, color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" },
  product: { label: "Physical", icon: Package, color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" }, // Legacy
  service: { label: "Service", icon: Wrench, color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400" },
  digital: { label: "Digital", icon: Download, color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" },
  fee: { label: "Fee", icon: Receipt, color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" },
}

function formatCurrency(amount: number, currencyCode: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode,
  }).format(amount)
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes"
  const k = 1024
  const sizes = ["Bytes", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export default function ProductDetailsPage() {
  const params = useParams()
  const router = useRouter()
  const { user } = useCurrentUser()
  const productId = params.id as string

  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [showArchiveDialog, setShowArchiveDialog] = useState(false)
  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false)
  const [showImageManager, setShowImageManager] = useState(false)
  const [showEditDrawer, setShowEditDrawer] = useState(false)
  const [showNotesDialog, setShowNotesDialog] = useState(false)
  const [notesExpanded, setNotesExpanded] = useState(false)
  const [imageError, setImageError] = useState(false)
  const [galleryImages, setGalleryImages] = useState<GalleryImage[]>([])
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [panPosition, setPanPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [notesCount, setNotesCount] = useState(0)
  const [priceHistoryCount, setPriceHistoryCount] = useState(0)
  const [activityCount, setActivityCount] = useState(0)
  const [productInvoiceStats, setProductInvoiceStats] = useState<{
    usedOnInvoices: number
    revenueGenerated: number
    lastUsedDate: string | null
    currencyCode: string | null
  } | null>(null)
  const [productInvoices, setProductInvoices] = useState<any[]>([])
  const [previewInvoiceId, setPreviewInvoiceId] = useState<string | null>(null)
  const [invSearchQuery, setInvSearchQuery] = useState("")
  const [invStatusFilter, setInvStatusFilter] = useState("all")
  const [invCurrentPage, setInvCurrentPage] = useState(1)
  const [stockBalances, setStockBalances] = useState<{ location_name: string; quantity: number }[]>([])
  const [stockHistoryCount, setStockHistoryCount] = useState(0)
  const [reorderSheetOpen, setReorderSheetOpen] = useState(false)

  const fetchProduct = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch(`/api/products/${productId}`)

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error("Product not found")
        }
        throw new Error("Failed to fetch product")
      }

      const data = await response.json()
      setProduct(data.product)
    } catch (err) {
      console.error("Failed to fetch product:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch product")
    } finally {
      setLoading(false)
    }
  }, [productId])

  const fetchGalleryImages = useCallback(async () => {
    try {
      const response = await fetch(`/api/products/${productId}/images`)
      if (response.ok) {
        const data = await response.json()
        setGalleryImages(data.images || [])
        // Reset selected index to 0 when fetching new images
        setSelectedImageIndex(0)
      }
    } catch (err) {
      console.error("Failed to fetch gallery images:", err)
    }
  }, [productId])

  const fetchNotesCount = useCallback(async () => {
    try {
      const response = await fetch(`/api/products/${productId}/notes`)
      if (response.ok) {
        const data = await response.json()
        setNotesCount(data.notes?.length || 0)
      }
    } catch (err) {
      console.error("Failed to fetch notes count:", err)
    }
  }, [productId])

  const fetchPriceHistoryCount = useCallback(async () => {
    try {
      const response = await fetch(`/api/products/${productId}/price-history`)
      if (response.ok) {
        const data = await response.json()
        setPriceHistoryCount(data.history?.length || 0)
      }
    } catch (err) {
      console.error("Failed to fetch price history count:", err)
    }
  }, [productId])

  const fetchActivityCount = useCallback(async () => {
    try {
      const response = await fetch(`/api/products/${productId}/activity?pageSize=1`)
      if (response.ok) {
        const data = await response.json()
        setActivityCount(data.total || 0)
      }
    } catch (err) {
      console.error("Failed to fetch activity count:", err)
    }
  }, [productId])

  const fetchStockBalances = useCallback(async () => {
    try {
      const response = await fetch(`/api/inventory-stock?productId=${productId}`)
      if (response.ok) {
        const data = await response.json()
        setStockBalances(
          (data.balances || [])
            .filter((b: any) => b.quantity !== 0)
            .map((b: any) => ({ location_name: b.location_name || "Unknown", quantity: b.quantity }))
        )
      }
    } catch (err) {
      console.error("Failed to fetch stock balances:", err)
    }
  }, [productId])

  const fetchStockHistoryCount = useCallback(async () => {
    try {
      const response = await fetch(`/api/products/${productId}/stock-history?limit=1&page=1`)
      if (response.ok) {
        const data = await response.json()
        setStockHistoryCount(data.total || 0)
      }
    } catch (err) {
      console.error("Failed to fetch stock history count:", err)
    }
  }, [productId])

  const fetchProductInvoiceStats = useCallback(async () => {
    try {
      const response = await fetch(`/api/products/${productId}/invoice-stats?includeInvoices=true&limit=50`)
      if (response.ok) {
        const data = await response.json()
        setProductInvoiceStats(data.stats || null)
        setProductInvoices(data.invoices || [])
      }
    } catch (err) {
      console.error("Failed to fetch product invoice stats:", err)
    }
  }, [productId])

  useEffect(() => {
    if (productId) {
      fetchProduct()
      fetchGalleryImages()
      fetchNotesCount()
      fetchPriceHistoryCount()
      fetchActivityCount()
      fetchProductInvoiceStats()
      fetchStockBalances()
      fetchStockHistoryCount()
    }
  }, [productId, fetchProduct, fetchGalleryImages, fetchNotesCount, fetchPriceHistoryCount, fetchActivityCount, fetchProductInvoiceStats, fetchStockBalances, fetchStockHistoryCount])

  // Product invoice history: filtering & pagination
  const INV_PAGE_SIZE = 10
  const INV_STATUS_COLORS: Record<string, string> = {
    paid: "#22c55e", sent: "#3b82f6", draft: "#6b7280", cancelled: "#ef4444",
    refunded: "#a855f7", partial: "#f59e0b", overdue: "#ef4444", viewed: "#06b6d4",
  }

  const invUniqueStatuses = useMemo(() => {
    return [...new Set(productInvoices.map((i: any) => (i.status_name || "draft").toLowerCase()))].sort()
  }, [productInvoices])

  const invFilteredInvoices = useMemo(() => {
    let filtered = productInvoices
    if (invStatusFilter !== "all") {
      filtered = filtered.filter((i: any) => (i.status_name || "draft").toLowerCase() === invStatusFilter)
    }
    if (invSearchQuery.trim()) {
      const q = invSearchQuery.toLowerCase()
      filtered = filtered.filter((i: any) =>
        i.invoice_number.toLowerCase().includes(q) ||
        (i.client_name || "").toLowerCase().includes(q)
      )
    }
    return filtered
  }, [productInvoices, invStatusFilter, invSearchQuery])

  const invTotalPages = Math.ceil(invFilteredInvoices.length / INV_PAGE_SIZE)
  const invPaginatedInvoices = useMemo(() => {
    const start = (invCurrentPage - 1) * INV_PAGE_SIZE
    return invFilteredInvoices.slice(start, start + INV_PAGE_SIZE)
  }, [invFilteredInvoices, invCurrentPage])

  useEffect(() => { setInvCurrentPage(1) }, [invSearchQuery, invStatusFilter])

  const invHasFilters = invSearchQuery || invStatusFilter !== "all"

  const canManageProducts = user?.role === "owner" || user?.role === "admin"

  // Gallery navigation functions
  const handlePrevImage = () => {
    setSelectedImageIndex(prev => prev > 0 ? prev - 1 : galleryImages.length - 1)
  }

  const handleNextImage = () => {
    setSelectedImageIndex(prev => prev < galleryImages.length - 1 ? prev + 1 : 0)
  }

  const openLightbox = () => {
    setLightboxOpen(true)
    setZoomLevel(1)
    setPanPosition({ x: 0, y: 0 })
  }

  const handleZoomIn = () => {
    setZoomLevel(prev => Math.min(prev + 0.5, 4))
  }

  const handleZoomOut = () => {
    setZoomLevel(prev => {
      const newZoom = Math.max(prev - 0.5, 1)
      if (newZoom === 1) {
        setPanPosition({ x: 0, y: 0 })
      }
      return newZoom
    })
  }

  const handleResetZoom = () => {
    setZoomLevel(1)
    setPanPosition({ x: 0, y: 0 })
  }

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    if (e.deltaY < 0) {
      setZoomLevel(prev => Math.min(prev + 0.25, 4))
    } else {
      setZoomLevel(prev => {
        const newZoom = Math.max(prev - 0.25, 1)
        if (newZoom === 1) {
          setPanPosition({ x: 0, y: 0 })
        }
        return newZoom
      })
    }
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoomLevel > 1) {
      setIsDragging(true)
      setDragStart({ x: e.clientX - panPosition.x, y: e.clientY - panPosition.y })
    }
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging && zoomLevel > 1) {
      setPanPosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      })
    }
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  const handleImageChange = (index: number) => {
    setSelectedImageIndex(index)
    setZoomLevel(1)
    setPanPosition({ x: 0, y: 0 })
  }

  const handleDelete = async () => {
    if (!product) return
    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: "DELETE",
      })
      if (response.ok) {
        toast.success("Product deleted", { description: `"${product.name}" has been removed.` })
        router.push("/products")
      } else {
        toast.error("Failed to delete product")
      }
    } catch (err) {
      console.error("Failed to delete product:", err)
      toast.error("Failed to delete product")
    }
    setShowDeleteDialog(false)
  }

  
  if (loading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Platform" },
            { label: "Products", href: "/products" },
            { label: "Details" },
          ]}
        />
        <PageLoader message="Loading product..." />
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Platform" },
            { label: "Products", href: "/products" },
            { label: "Details" },
          ]}
        />
        <section className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-4">
            <Package className="h-12 w-12 mx-auto text-muted-foreground/50" />
            <div>
              <h2 className="text-lg font-semibold">Product not found</h2>
              <p className="text-sm text-muted-foreground mt-1">
                {error || "The product you're looking for doesn't exist or has been removed."}
              </p>
            </div>
            <SmartBackButton fallbackHref="/products" label="Back to Products" variant="outline" />
          </div>
        </section>
      </div>
    )
  }

  const isArchived = product.is_active === 0
  const productStatus = isArchived ? "archived" : "active"
  
  // Get type config for details section
  const typeConfig = productTypeConfig[product.type] || productTypeConfig.product
  const TypeIcon = typeConfig.icon
  const hasImage = galleryImages.length > 0 || ((product.image_path || product.thumbnail_path) && !imageError)
  const coverImage = galleryImages.find(img => img.is_cover === 1) || galleryImages[0]
  const selectedImage = galleryImages[selectedImageIndex] || coverImage
  const trackInventory = product.track_inventory === 1
  const isLowStock = trackInventory && (
    (product.low_stock_enabled === 1 && product.low_stock_threshold != null && product.stock_on_hand <= product.low_stock_threshold) ||
    (product.reorder_level != null && product.stock_on_hand <= product.reorder_level)
  )

  const categoryDisplay = product.parent_category_name 
    ? `${product.parent_category_name} → ${product.category_name}`
    : product.category_name

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Platform" },
          { label: "Products", href: "/products" },
          { label: product.name },
        ]}
      />
      <section className="flex-1 p-6 space-y-6">
        {/* Back Button */}
        <SmartBackButton fallbackHref="/products" label="Back to Products" />

        {/* HEADER AREA */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">{product.name}</h1>
              <StatusBadge status={productStatus} />
            </div>
            {product.sku && (
              <p className="text-sm text-muted-foreground">SKU: {product.sku}</p>
            )}
          </div>

          {canManageProducts && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2">
                  Actions
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => setShowEditDrawer(true)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit Product
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowImageManager(true)}>
                  <ImageIcon className="mr-2 h-4 w-4" />
                  Manage Images
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowNotesDialog(true)}>
                  <StickyNote className="mr-2 h-4 w-4" />
                  Internal Notes
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setShowDuplicateDialog(true)}>
                  <Copy className="mr-2 h-4 w-4" />
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => router.push(`/invoices/new?productIds=${product.id}`)}>
                  <FileText className="mr-2 h-4 w-4" />
                  Add to Invoice
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setShowArchiveDialog(true)}>
                  {isArchived ? (
                    <>
                      <RotateCcw className="mr-2 h-4 w-4" />
                      Restore
                    </>
                  ) : (
                    <>
                      <Archive className="mr-2 h-4 w-4" />
                      Archive
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => setShowDeleteDialog(true)}
                  variant="destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* MAIN CONTENT - 2 Column Layout */}
        <div className="grid gap-6 grid-cols-1 xl:grid-cols-5">
          {/* LEFT COLUMN (40%) - Image Gallery & Notes */}
          <div className="xl:col-span-2 space-y-6">
            {/* Image Gallery - View Only */}
            <Card className="overflow-hidden">
              <CardContent className="p-0">
                {selectedImage ? (
                  <div className="relative aspect-square bg-muted group">
                    <img
                      src={selectedImage.image_path}
                      alt={selectedImage.alt_text || product.name}
                      className="object-cover w-full h-full cursor-pointer"
                      onClick={openLightbox}
                      onError={() => setImageError(true)}
                    />
                    {selectedImage.is_cover === 1 && (
                      <div className="absolute top-3 left-3">
                        <Badge variant="secondary" className="bg-primary text-primary-foreground">
                          Cover
                        </Badge>
                      </div>
                    )}
                    {/* Zoom button */}
                    <button
                      onClick={openLightbox}
                      className="absolute top-3 right-3 p-2 rounded-full bg-background/80 hover:bg-background shadow-md transition-all opacity-0 group-hover:opacity-100"
                      title="View full size"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </button>
                    {/* Navigation buttons */}
                    {galleryImages.length > 1 && (
                      <>
                        <button
                          onClick={handlePrevImage}
                          className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-background/80 hover:bg-background shadow-md transition-all opacity-0 group-hover:opacity-100"
                        >
                          <ChevronLeft className="h-5 w-5" />
                        </button>
                        <button
                          onClick={handleNextImage}
                          className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-background/80 hover:bg-background shadow-md transition-all opacity-0 group-hover:opacity-100"
                        >
                          <ChevronRight className="h-5 w-5" />
                        </button>
                        <div className="absolute bottom-3 right-3">
                          <Badge variant="secondary" className="bg-background/80 text-foreground">
                            {selectedImageIndex + 1} / {galleryImages.length}
                          </Badge>
                        </div>
                      </>
                    )}
                  </div>
                ) : hasImage && (product.image_path || product.thumbnail_path) ? (
                  <div className="relative aspect-square bg-muted group">
                    <img
                      src={product.image_path || product.thumbnail_path || ""}
                      alt={product.name}
                      className="object-cover w-full h-full cursor-pointer"
                      onClick={openLightbox}
                      onError={() => setImageError(true)}
                    />
                    <button
                      onClick={openLightbox}
                      className="absolute top-3 right-3 p-2 rounded-full bg-background/80 hover:bg-background shadow-md transition-all opacity-0 group-hover:opacity-100"
                      title="View full size"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center bg-muted/50 aspect-square">
                    <div className="flex flex-col items-center justify-center gap-4 p-8 text-center">
                      <div className="rounded-full bg-muted p-4">
                        <ImageIcon className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-muted-foreground">No images</p>
                        <p className="text-xs text-muted-foreground/70">
                          Edit this product to add images
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Thumbnail Gallery - View Only */}
            {galleryImages.length > 1 && (
              <div className="grid grid-cols-4 gap-2">
                {galleryImages.map((img, index) => (
                  <button 
                    key={img.id}
                    onClick={() => setSelectedImageIndex(index)}
                    className={cn(
                      "aspect-square rounded-lg border-2 flex items-center justify-center overflow-hidden transition-all relative",
                      selectedImageIndex === index 
                        ? "border-primary ring-2 ring-primary/20" 
                        : "border-muted hover:border-muted-foreground/40"
                    )}
                  >
                    <img 
                      src={img.thumbnail_path} 
                      alt={img.alt_text || ""} 
                      className="w-full h-full object-cover"
                    />
                    {img.is_cover === 1 && (
                      <div className="absolute bottom-0.5 right-0.5">
                        <div className="w-2 h-2 rounded-full bg-primary" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}

            </div>

          {/* RIGHT COLUMN (60%) - Stats & Details */}
          <div className="xl:col-span-3 space-y-6">
            {/* Details Card */}
            <Card>
              <CardHeader className="pb-4 pt-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <div className="rounded-lg bg-primary/10 p-1.5">
                    <TypeIcon className="h-3.5 w-3.5 text-primary" />
                  </div>
                  Product Details
                </CardTitle>
                <CardDescription className="text-xs">
                  Key information about this {product.type}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Two Column Layout */}
                <div className="grid gap-4 grid-cols-1 lg:grid-cols-2 lg:divide-x divide-border/30">
                  {/* Left Column - Basic Information */}
                  <div className="space-y-3 lg:pr-4">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Basic Information
                    </h4>
                    
                    {/* Type */}
                    <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                      <div className="flex items-center gap-2.5">
                        <div className="rounded-md bg-muted/50 p-1.5">
                          <TypeIcon className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Type</p>
                          <p className="text-xs text-muted-foreground">Product category</p>
                        </div>
                      </div>
                      <Badge variant="secondary" className={cn("gap-1", typeConfig.color)}>
                        <TypeIcon className="h-3 w-3" />
                        {typeConfig.label}
                      </Badge>
                    </div>

                    {/* Category */}
                    {product.category_name && (
                      <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-md bg-muted/50 p-1.5">
                            <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">Category</p>
                            <p className="text-xs text-muted-foreground">Classification</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-sm text-muted-foreground max-w-40" title={categoryDisplay || ''}>
                          <FolderOpen className="h-3.5 w-3.5 flex-shrink-0" />
                          <span className="truncate">
                            {product.parent_category_name 
                              ? `${product.parent_category_name} > ${product.category_name}`
                              : product.category_name
                            }
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Unit */}
                    {product.unit_name && (
                      <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-md bg-muted/50 p-1.5">
                            <Ruler className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">Unit</p>
                            <p className="text-xs text-muted-foreground">Measurement</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">
                            {product.unit_name}
                          </p>
                          {product.unit_abbreviation && (
                            <p className="text-xs text-muted-foreground">({product.unit_abbreviation})</p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* SKU */}
                    {product.sku && (
                      <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-md bg-muted/50 p-1.5">
                            <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">SKU</p>
                            <p className="text-xs text-muted-foreground">Stock unit</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium font-mono text-xs">{product.sku}</p>
                        </div>
                      </div>
                    )}

                    {/* Inventory (for physical products) */}
                    {trackInventory && (
                      <div className={cn(
                        "flex items-center justify-between py-1.5 border-b border-border/30",
                        isLowStock && "bg-orange-50/50 dark:bg-orange-950/20 -mx-2 px-2 rounded-lg"
                      )}>
                        <div className="flex items-center gap-2.5">
                          <div className={cn(
                            "rounded-md p-1.5",
                            isLowStock ? "bg-orange-100 dark:bg-orange-900/30" : "bg-muted/50"
                          )}>
                            {isLowStock ? (
                              <AlertTriangle className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
                            ) : (
                              <Boxes className="h-3.5 w-3.5 text-muted-foreground" />
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-medium">Stock</p>
                            <p className="text-xs text-muted-foreground">
                              {isLowStock ? "Low stock" : "Available"}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={cn(
                            "text-base font-semibold",
                            isLowStock && "text-orange-600 dark:text-orange-400"
                          )}>
                            {product.stock_on_hand ?? 0}
                          </p>
                          <p className="text-xs text-muted-foreground">units</p>
                        </div>
                      </div>
                    )}

                    {/* Low Stock Alert */}
                    {trackInventory && (() => {
                      const threshold = product.low_stock_threshold
                      const enabled = product.low_stock_enabled === 1
                      const isLowAlert = enabled && threshold != null && product.stock_on_hand <= threshold
                      return (
                        <div className={cn(
                          "flex items-center justify-between py-1.5 border-b border-border/30",
                          isLowAlert && "bg-amber-50/50 dark:bg-amber-950/20 -mx-2 px-2 rounded-lg"
                        )}>
                          <div className="flex items-center gap-2.5">
                            <div className={cn(
                              "rounded-md p-1.5",
                              isLowAlert ? "bg-amber-100 dark:bg-amber-900/30" : "bg-muted/50"
                            )}>
                              {enabled ? (
                                <Bell className={cn("h-3.5 w-3.5", isLowAlert ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")} />
                              ) : (
                                <BellOff className="h-3.5 w-3.5 text-muted-foreground/40" />
                              )}
                            </div>
                            <div>
                              <p className="text-sm font-medium">Low Stock Alert</p>
                              <p className="text-xs text-muted-foreground">
                                {threshold != null ? (isLowAlert ? "Below threshold" : "Monitoring") : "Not configured"}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            {threshold != null ? (
                              <>
                                <p className={cn(
                                  "text-sm font-medium",
                                  isLowAlert && "text-amber-600 dark:text-amber-400"
                                )}>
                                  {isLowAlert && <TriangleAlert className="h-3 w-3 inline mr-1" />}
                                  ≤ {threshold}
                                </p>
                                {!enabled && <p className="text-xs text-muted-foreground">Disabled</p>}
                                {product.reorder_quantity != null && product.reorder_quantity > 0 && (
                                  <p className="text-xs text-muted-foreground">Reorder: {product.reorder_quantity}</p>
                                )}
                              </>
                            ) : (
                              <p className="text-xs text-muted-foreground">Not set</p>
                            )}
                          </div>
                        </div>
                      )
                    })()}

                    {/* Reorder Settings */}
                    {trackInventory && (() => {
                      const rEnabled = (product as any).reorder_enabled === 1
                      const rawPoint = (product as any).reorder_point ?? 0
                      const rawTarget = (product as any).reorder_target ?? 0
                      // Use effective values with fallbacks (matching API logic)
                      const rPoint = rawPoint > 0 ? rawPoint : (product.low_stock_threshold ?? 0)
                      const rTarget = rawTarget > 0 ? rawTarget : (product.reorder_quantity ?? 0)
                      const needsReorder = rEnabled && product.stock_on_hand <= rPoint && rTarget > rPoint
                      const suggestedQty = needsReorder ? Math.max(0, rTarget - product.stock_on_hand) : 0
                      return (
                        <div className={cn(
                          "flex items-center justify-between py-1.5 border-b border-border/30",
                          needsReorder && "bg-orange-50/50 dark:bg-orange-950/20 -mx-2 px-2 rounded-lg"
                        )}>
                          <div className="flex items-center gap-2.5">
                            <div className={cn(
                              "rounded-md p-1.5",
                              needsReorder ? "bg-orange-100 dark:bg-orange-900/30" : "bg-muted/50"
                            )}>
                              <ShoppingCart className={cn("h-3.5 w-3.5", needsReorder ? "text-orange-600 dark:text-orange-400" : "text-muted-foreground")} />
                            </div>
                            <div>
                              <p className="text-sm font-medium">Reorder Settings</p>
                              <p className="text-xs text-muted-foreground">
                                {rEnabled ? (needsReorder ? `Suggest +${suggestedQty}` : "Monitoring") : "Not configured"}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {rEnabled && (
                              <div className="text-right mr-1">
                                <p className="text-xs text-muted-foreground">Point: {rPoint} · Target: {rTarget}</p>
                              </div>
                            )}
                            <Button variant="ghost" size="icon" className="size-7" onClick={() => setReorderSheetOpen(true)}>
                              <Settings2 className="size-3.5" />
                            </Button>
                          </div>
                        </div>
                      )
                    })()}

                    {/* Stock by Location */}
                    {trackInventory && stockBalances.length > 0 && (
                      <div className="space-y-2 py-1.5 border-b border-border/30">
                        <div className="flex items-center gap-2">
                          <div className="rounded-md bg-muted/50 p-1.5">
                            <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <p className="text-sm font-medium">Stock by Location</p>
                        </div>
                        <div className="rounded-lg border divide-y ml-8">
                          {stockBalances.map((b, i) => (
                            <div key={i} className="flex items-center justify-between px-3 py-2 text-sm">
                              <div className="flex items-center gap-2">
                                <MapPin className="size-3.5 text-muted-foreground" />
                                <span>{b.location_name}</span>
                              </div>
                              <span className="font-medium tabular-nums">{b.quantity}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Digital Product Fields */}
                    {product.type === "digital" && product.file_name && (
                      <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-md bg-muted/50 p-1.5">
                            <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">File Name</p>
                            <p className="text-xs text-muted-foreground">Original file</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium truncate max-w-24">{product.file_name}</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Column - Pricing Information */}
                  <div className="space-y-3 lg:pl-4">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Pricing Information
                    </h4>
                    
                    {/* Default Price */}
                    <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                      <div className="flex items-center gap-2.5">
                        <div className="rounded-md bg-muted/50 p-1.5">
                          <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Default Price</p>
                          <p className="text-xs text-muted-foreground">Standard price</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-semibold text-primary">
                          {formatCurrency(product.default_unit_price, product.currency_code)}
                        </p>
                        <p className="text-xs text-muted-foreground">per {product.unit_abbreviation || 'unit'}</p>
                      </div>
                    </div>

                    {/* Cost Price */}
                    {product.cost_price !== null && (
                      <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-md bg-muted/50 p-1.5">
                            <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">Cost Price</p>
                            <p className="text-xs text-muted-foreground">Internal cost</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">
                            {formatCurrency(product.cost_price, product.currency_code)}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {((product.default_unit_price - product.cost_price) / product.default_unit_price * 100).toFixed(1)}% margin
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Tax Rate */}
                    {product.tax_rate_name && (
                      <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-md bg-muted/50 p-1.5">
                            <Percent className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">Tax Rate</p>
                            <p className="text-xs text-muted-foreground">Applied tax</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">{product.tax_rate ?? 0}%</p>
                          <p className="text-xs text-muted-foreground">{product.tax_rate_name}</p>
                        </div>
                      </div>
                    )}

                    {/* Price with Tax */}
                    <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                      <div className="flex items-center gap-2.5">
                        <div className="rounded-md bg-muted/50 p-1.5">
                          <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm font-medium">Price with Tax</p>
                          <p className="text-xs text-muted-foreground">Including tax</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-semibold text-green-600 dark:text-green-400">
                          {formatCurrency(
                            product.default_unit_price * (1 + (product.tax_rate ?? 0) / 100),
                            product.currency_code
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">total</p>
                      </div>
                    </div>

                    {/* Digital File Size */}
                    {product.type === "digital" && product.file_size && (
                      <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-md bg-muted/50 p-1.5">
                            <HardDrive className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">File Size</p>
                            <p className="text-xs text-muted-foreground">Download size</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">{formatFileSize(product.file_size)}</p>
                        </div>
                      </div>
                    )}

                    {/* Reorder Level */}
                    {trackInventory && product.reorder_level !== null && product.reorder_level > 0 && (
                      <div className="flex items-center justify-between py-1.5 border-b border-border/30">
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-md bg-muted/50 p-1.5">
                            <AlertTriangle className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">Reorder Level</p>
                            <p className="text-xs text-muted-foreground">Threshold</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">{product.reorder_level}</p>
                          <p className="text-xs text-muted-foreground">units</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Description Card */}
            <Card className="min-h-[140px]">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  Description
                </CardTitle>
              </CardHeader>
              <CardContent>
                {product.description ? (
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {product.description}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground italic">
                    No description provided.
                  </p>
                )}
              </CardContent>
            </Card>

            </div>
        </div>

        {/* TABS SECTION */}
        <Tabs defaultValue="pricing-history" className="w-full">
          <TabsList className={cn("grid w-full", trackInventory ? "grid-cols-5" : "grid-cols-4")}>
            <TabsTrigger value="pricing-history" className="gap-2">
              <DollarSign className="h-4 w-4 hidden sm:block" />
              Pricing History
              {priceHistoryCount > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{priceHistoryCount}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="notes" className="gap-2">
              <StickyNote className="h-4 w-4 hidden sm:block" />
              Internal Notes
              {notesCount > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{notesCount}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="activity" className="gap-2">
              <Activity className="h-4 w-4 hidden sm:block" />
              Activity
              {activityCount > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{activityCount}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="invoices" className="gap-2">
              <Receipt className="h-4 w-4 hidden sm:block" />
              Invoices
              {productInvoices.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{productInvoices.length}</Badge>
              )}
            </TabsTrigger>
            {trackInventory && (
              <TabsTrigger value="stock-history" className="gap-2">
                <Activity className="h-4 w-4 hidden sm:block" />
                Stock History
                {stockHistoryCount > 0 && (
                  <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{stockHistoryCount}</Badge>
                )}
              </TabsTrigger>
            )}
          </TabsList>

          {/* Pricing History Tab */}
          <TabsContent value="pricing-history" className="mt-6">
            <ProductPriceHistory
              productId={product.id}
              currentPrice={product.default_unit_price}
              currencyCode={product.currency_code}
            />
          </TabsContent>

          {/* Internal Notes Tab */}
          <TabsContent value="notes" className="mt-6">
            <ProductInternalNotes 
              productId={product.id} 
              canManage={user?.role === "owner" || user?.role === "admin"}
            />
          </TabsContent>

          {/* Activity Tab */}
          <TabsContent value="activity" className="mt-6">
            <ProductActivityLog
              productId={product.id}
              productType={product.type}
            />
          </TabsContent>

          {/* Stock History Tab */}
          {trackInventory && (
            <TabsContent value="stock-history" className="mt-6">
              <ProductStockHistory productId={product.id} />
            </TabsContent>
          )}

          {/* Invoices Tab */}
          <TabsContent value="invoices" className="mt-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Invoice History</CardTitle>
                    <CardDescription>
                      {invFilteredInvoices.length} invoice{invFilteredInvoices.length !== 1 ? "s" : ""}
                      {invHasFilters ? " found" : ""} that include this {product.type}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {productInvoices.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="rounded-full bg-muted p-4 mb-4">
                      <Receipt className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold mb-1">No invoices yet</h3>
                    <p className="text-sm text-muted-foreground max-w-sm">
                      Invoices that include this product will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Search & Filter Bar */}
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[180px]">
                        <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          value={invSearchQuery}
                          onChange={(e) => setInvSearchQuery(e.target.value)}
                          placeholder="Search by invoice or client..."
                          className="pl-9 h-9"
                        />
                        {invSearchQuery && (
                          <button
                            onClick={() => setInvSearchQuery("")}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <Select value={invStatusFilter} onValueChange={setInvStatusFilter}>
                        <SelectTrigger className="w-[140px] h-9">
                          <SelectValue placeholder="All statuses" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All statuses</SelectItem>
                          {invUniqueStatuses.map(status => (
                            <SelectItem key={status} value={status}>
                              <div className="flex items-center gap-2">
                                <span
                                  className="size-2 rounded-full shrink-0"
                                  style={{ backgroundColor: INV_STATUS_COLORS[status] || "#6b7280" }}
                                />
                                <span className="capitalize">{status}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {invHasFilters && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-9 text-xs"
                          onClick={() => { setInvSearchQuery(""); setInvStatusFilter("all") }}
                        >
                          <X className="h-3 w-3 mr-1" />
                          Clear
                        </Button>
                      )}
                    </div>

                    {/* Invoice List */}
                    {invPaginatedInvoices.length === 0 ? (
                      <div className="text-center py-8 border-2 border-dashed rounded-lg">
                        <p className="text-sm text-muted-foreground">No invoices match your filters</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {invPaginatedInvoices.map((inv: any) => {
                          const statusName = (inv.status_name || "draft").toLowerCase()
                          const dotColor = inv.status_color || INV_STATUS_COLORS[statusName] || "#6b7280"
                          return (
                            <button
                              key={inv.id}
                              type="button"
                              onClick={() => setPreviewInvoiceId(inv.id)}
                              className="w-full flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors text-left"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="flex items-center justify-center w-9 h-9 rounded bg-muted shrink-0">
                                  <FileText className="h-4 w-4 text-muted-foreground" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-sm font-medium truncate">{inv.invoice_number}</span>
                                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                      <span
                                        className="size-2 rounded-full shrink-0"
                                        style={{ backgroundColor: dotColor }}
                                      />
                                      <span className="capitalize">{statusName}</span>
                                    </span>
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    {inv.client_name || "No client"} · {new Date(inv.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                                  </p>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-sm font-medium">
                                  {inv.item_quantity} × {formatCurrency(inv.item_total / (inv.item_quantity || 1), inv.currency_code || product.currency_code)}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {formatCurrency(inv.item_total, inv.currency_code || product.currency_code)}
                                </p>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    )}

                    {/* Pagination */}
                    {invTotalPages > 1 && (
                      <div className="flex items-center justify-between pt-2">
                        <p className="text-xs text-muted-foreground">
                          {(invCurrentPage - 1) * INV_PAGE_SIZE + 1}–{Math.min(invCurrentPage * INV_PAGE_SIZE, invFilteredInvoices.length)} of {invFilteredInvoices.length}
                        </p>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            disabled={invCurrentPage === 1}
                            onClick={() => setInvCurrentPage(p => p - 1)}
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          <span className="text-xs text-muted-foreground px-2">
                            {invCurrentPage} / {invTotalPages}
                          </span>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8"
                            disabled={invCurrentPage >= invTotalPages}
                            onClick={() => setInvCurrentPage(p => p + 1)}
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </section>

      {/* Delete Confirmation Dialog */}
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
            <AlertDialogAction onClick={handleDelete} className="px-4 bg-destructive hover:bg-destructive/80">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Image Lightbox Dialog */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent 
          showCloseButton={false}
          className="!max-w-none !w-screen !h-screen !p-0 !bg-black !border-none !rounded-none !top-0 !left-0 !translate-x-0 !translate-y-0 !gap-0"
        >
          <VisuallyHidden>
            <DialogTitle>Product Image Gallery</DialogTitle>
          </VisuallyHidden>
          <div 
            className="relative w-full h-full flex items-center justify-center overflow-hidden"
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
          >
            {/* Top toolbar */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-3 py-2 rounded-full bg-white/10 backdrop-blur-sm">
              <button
                onClick={handleZoomOut}
                disabled={zoomLevel <= 1}
                className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                title="Zoom out"
              >
                <ZoomOut className="h-5 w-5" />
              </button>
              <span className="text-white text-sm min-w-[50px] text-center font-medium">
                {Math.round(zoomLevel * 100)}%
              </span>
              <button
                onClick={handleZoomIn}
                disabled={zoomLevel >= 4}
                className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                title="Zoom in"
              >
                <ZoomIn className="h-5 w-5" />
              </button>
              {zoomLevel > 1 && (
                <button
                  onClick={handleResetZoom}
                  className="p-1.5 rounded-full hover:bg-white/20 text-white transition-colors ml-1"
                  title="Reset zoom"
                >
                  <Maximize2 className="h-5 w-5" />
                </button>
              )}
            </div>

            {/* Close button */}
            <button
              onClick={() => setLightboxOpen(false)}
              className="absolute top-4 right-4 z-50 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              <X className="h-6 w-6" />
            </button>

            {/* Main image with zoom and pan */}
            <div 
              className={cn(
                "flex items-center justify-center w-full h-full",
                zoomLevel > 1 ? "cursor-grab" : "cursor-zoom-in",
                isDragging && "cursor-grabbing"
              )}
              style={{
                transform: `scale(${zoomLevel}) translate(${panPosition.x / zoomLevel}px, ${panPosition.y / zoomLevel}px)`,
                transition: isDragging ? 'none' : 'transform 0.2s ease-out'
              }}
              onClick={() => {
                if (zoomLevel === 1) {
                  handleZoomIn()
                }
              }}
            >
              {selectedImage ? (
                <img
                  src={selectedImage.image_path}
                  alt={selectedImage.alt_text || product.name}
                  className="max-w-full max-h-full object-contain select-none"
                  draggable={false}
                />
              ) : (product.image_path || product.thumbnail_path) ? (
                <img
                  src={product.image_path || product.thumbnail_path || ""}
                  alt={product.name}
                  className="max-w-full max-h-full object-contain select-none"
                  draggable={false}
                />
              ) : null}
            </div>

            {/* Zoom hint */}
            {zoomLevel === 1 && (
              <div className="absolute bottom-4 right-4 px-3 py-1.5 rounded-full bg-white/10 text-white/70 text-xs">
                Scroll to zoom • Click to zoom in
              </div>
            )}
            {zoomLevel > 1 && (
              <div className="absolute bottom-4 right-4 px-3 py-1.5 rounded-full bg-white/10 text-white/70 text-xs">
                Drag to pan • Scroll to zoom
              </div>
            )}

            {/* Navigation for gallery */}
            {galleryImages.length > 1 && (
              <>
                <button
                  onClick={(e) => { e.stopPropagation(); handlePrevImage(); handleResetZoom(); }}
                  className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors z-40"
                >
                  <ChevronLeft className="h-8 w-8" />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); handleNextImage(); handleResetZoom(); }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors z-40"
                >
                  <ChevronRight className="h-8 w-8" />
                </button>

                {/* Image counter */}
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-full bg-white/10 text-white text-sm z-40">
                  {selectedImageIndex + 1} / {galleryImages.length}
                </div>

                {/* Thumbnail strip */}
                <div className="absolute bottom-16 left-1/2 -translate-x-1/2 flex gap-2 max-w-[80%] overflow-x-auto p-2 z-40">
                  {galleryImages.map((img, index) => (
                    <button
                      key={img.id}
                      onClick={(e) => { e.stopPropagation(); handleImageChange(index); }}
                      className={cn(
                        "flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all",
                        selectedImageIndex === index 
                          ? "border-white ring-2 ring-white/30" 
                          : "border-white/20 hover:border-white/50 opacity-60 hover:opacity-100"
                      )}
                    >
                      <img
                        src={img.thumbnail_path}
                        alt={img.alt_text || ""}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Archive/Restore Confirmation Dialog */}
      <ArchiveProductDialog
        open={showArchiveDialog}
        onOpenChange={setShowArchiveDialog}
        product={product}
        onSuccess={fetchProduct}
      />

      {/* Duplicate Confirmation Dialog */}
      <DuplicateProductDialog
        open={showDuplicateDialog}
        onOpenChange={setShowDuplicateDialog}
        product={product}
        redirectToNew={true}
      />

      {/* Product Image Manager Dialog */}
      <ProductImageManagerDialog
        open={showImageManager}
        onOpenChange={setShowImageManager}
        productId={product.id}
        productName={product.name}
        onSuccess={() => {
          fetchGalleryImages()
          fetchProduct()
        }}
      />

      {/* Edit Product Drawer */}
      <ProductEditDrawer
        open={showEditDrawer}
        onOpenChange={setShowEditDrawer}
        product={product}
        onSuccess={() => {
          fetchProduct()
          fetchGalleryImages()
        }}
      />

      {/* Product Notes Dialog */}
      <ProductNotesDialog
        open={showNotesDialog}
        onOpenChange={setShowNotesDialog}
        product={product}
        canManage={canManageProducts}
      />

      {/* Invoice Preview Drawer */}
      <InvoicePreviewDrawer
        open={!!previewInvoiceId}
        onOpenChange={(open) => { if (!open) setPreviewInvoiceId(null) }}
        invoiceId={previewInvoiceId}
      />

      {/* Reorder Settings Sheet */}
      <ReorderSettingsSheet
        open={reorderSheetOpen}
        onOpenChange={setReorderSheetOpen}
        productId={product.id}
        productName={product.name}
        productSku={product.sku}
        initialEnabled={(product as any).reorder_enabled === 1}
        initialPoint={(product as any).reorder_point ?? 0}
        initialTarget={(product as any).reorder_target ?? 0}
        lowStockThreshold={product.low_stock_threshold}
        reorderQuantity={product.reorder_quantity}
        onSaved={fetchProduct}
      />
    </div>
  )
}
