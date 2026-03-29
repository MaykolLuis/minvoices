"use client"

import * as React from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { PageLoader } from "@/components/ui/page-loader"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import { StatusBadge } from "@/components/ui/status-badge"
import { ProductTypeBadge } from "@/components/ui/product-type-badge"
import { ProductCategoryBadge } from "@/components/ui/product-category-badge"
import { StockBadge } from "@/components/ui/stock-badge"
import { 
  Package, 
  Hash, 
  DollarSign, 
  FileText, 
  Box, 
  Calendar,
  Pencil,
  Download,
  ExternalLink,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  Copy,
  Archive,
  RotateCcw,
  Trash2,
  TrendingUp,
  AlertTriangle,
  ImagePlus,
  Eye,
  StickyNote,
  User,
  Loader2,
  MapPin,
  Bell,
  BellOff,
  TriangleAlert
} from "lucide-react"
import Link from "next/link"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"
import { PurchaseHistoryItem } from "@/components/clients/purchase-history-item"

interface Product {
  id: string
  type: "physical" | "product" | "service" | "digital" | "fee"
  name: string
  description: string | null
  sku: string | null
  category_id: string | null
  category_name?: string | null
  parent_category_name?: string | null
  unit_id: string | null
  unit_name?: string | null
  unit_abbreviation?: string | null
  default_unit_price: number
  currency_code: string
  cost_price: number | null
  tax_rate_id: string | null
  tax_rate_name?: string | null
  tax_rate?: number | null
  track_inventory: number
  stock_on_hand: number
  file_path: string | null
  image_path: string | null
  thumbnail_path?: string | null
  is_active: number
  low_stock_threshold?: number | null
  low_stock_enabled?: number
  reorder_quantity?: number | null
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

interface ProductViewDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: Product | null
  onEdit?: () => void
  onDuplicate?: () => void
  onArchive?: () => void
  onDelete?: () => void
  onManageImages?: () => void
}

export function ProductViewDrawer({ 
  open, 
  onOpenChange, 
  product, 
  onEdit,
  onDuplicate,
  onArchive,
  onDelete,
  onManageImages
}: ProductViewDrawerProps) {
  const [galleryImages, setGalleryImages] = React.useState<GalleryImage[]>([])
  const [selectedImageIndex, setSelectedImageIndex] = React.useState(0)
  const [notes, setNotes] = React.useState<any[]>([])
  const [priceHistory, setPriceHistory] = React.useState<any[]>([])
  const [recentPurchases, setRecentPurchases] = React.useState<any[]>([])
  const [loadingNotes, setLoadingNotes] = React.useState(false)
  const [loadingPriceHistory, setLoadingPriceHistory] = React.useState(false)
  const [loadingPurchases, setLoadingPurchases] = React.useState(false)
  const [stockBalances, setStockBalances] = React.useState<{ location_name: string; quantity: number }[]>([])
  const [previewInvoiceId, setPreviewInvoiceId] = React.useState<string | null>(null)

  // Fetch data when drawer opens
  React.useEffect(() => {
    if (open && product) {
      fetchGalleryImages(product.id)
      fetchNotes(product.id)
      fetchPriceHistory(product.id)
      fetchRecentPurchases(product.id)
      if (product.track_inventory === 1) {
        fetchStockBalances(product.id)
      } else {
        setStockBalances([])
      }
    } else {
      setGalleryImages([])
      setSelectedImageIndex(0)
      setNotes([])
      setPriceHistory([])
      setRecentPurchases([])
      setStockBalances([])
    }
  }, [open, product])

  const fetchGalleryImages = async (productId: string) => {
    try {
      const response = await fetch(`/api/products/${productId}/images`)
      if (response.ok) {
        const data = await response.json()
        setGalleryImages(data.images || [])
      }
    } catch (err) {
      console.error("Failed to fetch gallery images:", err)
    }
  }

  const fetchNotes = async (productId: string) => {
    setLoadingNotes(true)
    try {
      const response = await fetch(`/api/products/${productId}/notes`)
      if (response.ok) {
        const data = await response.json()
        setNotes(data.notes || [])
      }
    } catch (err) {
      console.error("Failed to fetch notes:", err)
    } finally {
      setLoadingNotes(false)
    }
  }

  const fetchPriceHistory = async (productId: string) => {
    setLoadingPriceHistory(true)
    try {
      const response = await fetch(`/api/products/${productId}/price-history`)
      if (response.ok) {
        const data = await response.json()
        setPriceHistory(data.history || [])
      }
    } catch (err) {
      console.error("Failed to fetch price history:", err)
    } finally {
      setLoadingPriceHistory(false)
    }
  }

  const fetchStockBalances = async (productId: string) => {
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
  }

  const fetchRecentPurchases = async (productId: string) => {
    setLoadingPurchases(true)
    try {
      const response = await fetch(`/api/products/${productId}/invoice-stats?includeInvoices=true&limit=5`)
      if (response.ok) {
        const data = await response.json()
        setRecentPurchases(data.invoices || [])
      }
    } catch (err) {
      console.error("Failed to fetch recent purchases:", err)
    } finally {
      setLoadingPurchases(false)
    }
  }

  if (!product) return null

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
      minimumFractionDigits: 2,
    }).format(amount)
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  // Get display image - from gallery or legacy
  const selectedImage = galleryImages[selectedImageIndex]
  const headerThumb = galleryImages.length > 0 
    ? galleryImages.find(img => img.is_cover === 1)?.thumbnail_path || galleryImages[0]?.thumbnail_path
    : (product.thumbnail_path || product.image_path)
  const hasImages = galleryImages.length > 0 || product.image_path

  const handlePrevImage = () => {
    setSelectedImageIndex(prev => prev > 0 ? prev - 1 : galleryImages.length - 1)
  }

  const handleNextImage = () => {
    setSelectedImageIndex(prev => prev < galleryImages.length - 1 ? prev + 1 : 0)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            {headerThumb ? (
              <div className="size-12 rounded-lg overflow-hidden border bg-muted flex-shrink-0">
                <img
                  src={headerThumb}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border bg-muted">
                <Package className="h-5 w-5 text-muted-foreground" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <SheetTitle className="text-lg font-semibold truncate">{product.name}</SheetTitle>
                <StatusBadge status={product.is_active === 1 ? "active" : "inactive"} />
              </div>
              <SheetDescription className="text-sm text-muted-foreground">
                {product.sku && <span className="font-mono">SKU: {product.sku}</span>}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">
            {/* Product Images Gallery */}
            {hasImages && (
              <>
                <section className="space-y-3">
                  <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                    Product Images {galleryImages.length > 0 && `(${galleryImages.length})`}
                  </h3>
                  
                  {/* Main Image Display */}
                  <div className="relative rounded-lg overflow-hidden border bg-muted aspect-square max-w-full">
                    {galleryImages.length > 0 ? (
                      <>
                        <img
                          src={selectedImage?.image_path}
                          alt={selectedImage?.alt_text || product.name}
                          className="w-full h-full object-contain"
                        />
                        {selectedImage?.is_cover === 1 && (
                          <Badge className="absolute top-2 left-2 bg-primary">Cover</Badge>
                        )}
                        {/* Navigation Buttons */}
                        {galleryImages.length > 1 && (
                          <>
                            <button
                              onClick={handlePrevImage}
                              className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-background/80 hover:bg-background shadow-md transition-colors"
                            >
                              <ChevronLeft className="h-5 w-5" />
                            </button>
                            <button
                              onClick={handleNextImage}
                              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-background/80 hover:bg-background shadow-md transition-colors"
                            >
                              <ChevronRight className="h-5 w-5" />
                            </button>
                            <div className="absolute bottom-2 right-2">
                              <Badge variant="secondary" className="bg-background/80">
                                {selectedImageIndex + 1} / {galleryImages.length}
                              </Badge>
                            </div>
                          </>
                        )}
                      </>
                    ) : product.image_path ? (
                      <img
                        src={product.image_path}
                        alt={product.name}
                        className="w-full h-full object-contain"
                      />
                    ) : null}
                  </div>

                  {/* Thumbnail Strip */}
                  {galleryImages.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {galleryImages.map((img, index) => (
                        <button
                          key={img.id}
                          onClick={() => setSelectedImageIndex(index)}
                          className={`relative flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all ${
                            selectedImageIndex === index 
                              ? "border-primary ring-2 ring-primary/20" 
                              : "border-muted hover:border-muted-foreground/40"
                          }`}
                        >
                          <img
                            src={img.thumbnail_path}
                            alt={img.alt_text || ""}
                            className="w-full h-full object-cover"
                          />
                          {img.is_cover === 1 && (
                            <div className="absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full bg-primary" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </section>
                <Separator />
              </>
            )}

            {/* Type & Category */}
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Classification</h3>
              <div className="grid gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Type</span>
                  <ProductTypeBadge type={product.type} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Category</span>
                  <ProductCategoryBadge 
                    categoryName={product.category_name || null} 
                    parentCategoryName={product.parent_category_name || null}
                  />
                </div>
              </div>
            </section>

            <Separator />

            {/* Pricing */}
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Pricing</h3>
              <div className="grid gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Unit Price</span>
                  <span className="font-semibold">
                    {formatCurrency(product.default_unit_price, product.currency_code)}
                    {product.unit_abbreviation && (
                      <span className="text-muted-foreground font-normal text-xs ml-1">
                        per {product.unit_abbreviation}
                      </span>
                    )}
                  </span>
                </div>
                {product.cost_price !== null && product.cost_price > 0 && (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Cost Price</span>
                      <span className="text-sm">
                        {formatCurrency(product.cost_price, product.currency_code)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground flex items-center gap-1">
                        <TrendingUp className="h-3 w-3" />
                        Profit Margin
                      </span>
                      {(() => {
                        const margin = ((product.default_unit_price - product.cost_price) / product.default_unit_price) * 100
                        const isLowMargin = margin < 20
                        return (
                          <span className={`text-sm font-medium ${isLowMargin ? 'text-amber-600' : 'text-green-600'}`}>
                            {margin.toFixed(1)}%
                            {isLowMargin && <AlertTriangle className="h-3 w-3 inline ml-1" />}
                          </span>
                        )
                      })()}
                    </div>
                  </>
                )}
                {product.tax_rate_name && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Tax Rate</span>
                    <span className="text-sm">
                      {product.tax_rate_name} ({product.tax_rate}%)
                    </span>
                  </div>
                )}
                {product.unit_name && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Unit</span>
                    <span className="text-sm">
                      {product.unit_name} ({product.unit_abbreviation})
                    </span>
                  </div>
                )}
              </div>
            </section>

            {/* Inventory (for products) */}
            {(product.type === 'physical' || product.type === 'product') && (
              <>
                <Separator />
                <section className="space-y-3">
                  <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Inventory</h3>
                  <div className="grid gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Track Inventory</span>
                      <span className="text-sm">{product.track_inventory === 1 ? "Yes" : "No"}</span>
                    </div>
                    {product.track_inventory === 1 && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-muted-foreground">Stock on Hand</span>
                          <StockBadge 
                            trackInventory={true} 
                            stockOnHand={product.stock_on_hand}
                            lowStockThreshold={product.low_stock_threshold}
                            lowStockEnabled={product.low_stock_enabled === 1}
                          />
                        </div>
                        {/* Low Stock Threshold Info */}
                        {(() => {
                          const threshold = product.low_stock_threshold
                          const enabled = product.low_stock_enabled === 1
                          const isLow = enabled && threshold != null && product.stock_on_hand <= threshold
                          return (
                            <div className="flex items-center justify-between">
                              <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                                {enabled ? <Bell className="size-3.5" /> : <BellOff className="size-3.5" />}
                                Low Stock Alert
                              </span>
                              {threshold != null ? (
                                <span className={`text-sm font-medium flex items-center gap-1 ${isLow ? 'text-amber-600' : ''}`}>
                                  {isLow && <TriangleAlert className="size-3.5" />}
                                  ≤ {threshold}
                                  {!enabled && <span className="text-xs text-muted-foreground ml-1">(disabled)</span>}
                                </span>
                              ) : (
                                <span className="text-sm text-muted-foreground">Not set</span>
                              )}
                            </div>
                          )
                        })()}
                        {product.reorder_quantity != null && product.reorder_quantity > 0 && (
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-muted-foreground">Reorder Quantity</span>
                            <span className="text-sm">{product.reorder_quantity}</span>
                          </div>
                        )}
                        {stockBalances.length > 0 && (
                          <div className="space-y-2 pt-1">
                            <span className="text-xs text-muted-foreground">Stock by Location</span>
                            <div className="rounded-lg border divide-y">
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
                      </>
                    )}
                  </div>
                </section>
              </>
            )}

            {/* Digital File (for digital products) */}
            {product.type === 'digital' && product.file_path && (
              <>
                <Separator />
                <section className="space-y-3">
                  <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Digital File</h3>
                  <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
                      <FileText className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {product.file_path.split("/").pop()?.split("-").slice(3).join("-") || "Digital file"}
                      </p>
                      <p className="text-xs text-muted-foreground">Downloadable file</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open(`/api/products/${product.id}/download`, '_blank')}
                    >
                      <Download className="h-4 w-4 mr-1" />
                      Download
                    </Button>
                  </div>
                </section>
              </>
            )}

            {/* Description */}
            {product.description && (
              <>
                <Separator />
                <section className="space-y-3">
                  <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Description</h3>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {product.description}
                  </p>
                </section>
              </>
            )}

            {/* Internal Notes */}
            <Separator />
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                <StickyNote className="h-4 w-4" />
                Internal Notes
                {notes.length > 0 && <span className="text-xs font-normal">({notes.length})</span>}
              </h3>
              {loadingNotes ? (
                <PageLoader message="Loading notes..." />
              ) : notes.length === 0 ? (
                <p className="text-xs text-muted-foreground">No internal notes.</p>
              ) : (
                <div className="space-y-2">
                  {notes.slice(0, 3).map((note: any) => (
                    <div key={note.id} className="p-2 rounded-lg border bg-muted/30 text-xs">
                      <p className="text-sm line-clamp-2">{note.note}</p>
                      <div className="flex items-center gap-2 mt-1 text-muted-foreground">
                        {note.user_name && (
                          <span className="flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {note.user_name}
                          </span>
                        )}
                        <span>{new Date(note.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
                  {notes.length > 3 && (
                    <p className="text-xs text-muted-foreground">+{notes.length - 3} more notes</p>
                  )}
                </div>
              )}
            </section>

            {/* Price History */}
            <Separator />
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Price History
                {priceHistory.length > 0 && <span className="text-xs font-normal">({priceHistory.length})</span>}
              </h3>
              {loadingPriceHistory ? (
                <PageLoader message="Loading price history..." />
              ) : priceHistory.length === 0 ? (
                <p className="text-xs text-muted-foreground">No price changes recorded.</p>
              ) : (
                <div className="space-y-2">
                  {priceHistory.slice(0, 3).map((entry: any, index: number) => (
                    <div key={entry.id} className="flex items-center justify-between p-2 rounded-lg border bg-muted/30 text-xs">
                      <div>
                        <span className="font-medium">{formatCurrency(entry.price, entry.currency_code)}</span>
                        {index === 0 && <Badge variant="secondary" className="ml-2 text-[10px]">Current</Badge>}
                      </div>
                      <span className="text-muted-foreground">{new Date(entry.effective_from).toLocaleDateString()}</span>
                    </div>
                  ))}
                  {priceHistory.length > 3 && (
                    <p className="text-xs text-muted-foreground">+{priceHistory.length - 3} more changes</p>
                  )}
                </div>
              )}
            </section>

            {/* Recent Purchases */}
            <Separator />
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Recent Purchases
                {recentPurchases.length > 0 && <span className="text-xs font-normal">({recentPurchases.length})</span>}
              </h3>
              {loadingPurchases ? (
                <PageLoader message="Loading purchases..." />
              ) : recentPurchases.length === 0 ? (
                <p className="text-xs text-muted-foreground">No purchases yet.</p>
              ) : (
                <div className="space-y-2">
                  {recentPurchases.map((inv: any) => (
                    <PurchaseHistoryItem
                      key={inv.id}
                      purchase={{
                        id: inv.id,
                        invoice_number: inv.invoice_number || `#${inv.id.slice(0, 8)}`,
                        total_amount: inv.item_total || inv.total_amount || 0,
                        currency: inv.currency_code || "USD",
                        status: inv.status || "draft",
                        issue_date: inv.issue_date || inv.created_at,
                      }}
                      onView={(id) => setPreviewInvoiceId(id)}
                      compact
                    />
                  ))}
                </div>
              )}
            </section>

            <Separator />

            {/* Timestamps */}
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">History</h3>
              <div className="grid gap-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Calendar className="size-3" />
                  <span>Created: {formatDate(product.created_at)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="size-3" />
                  <span>Updated: {formatDate(product.updated_at)}</span>
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="border-t p-4 space-y-3">
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Quick Actions</h4>
          <div className="flex flex-wrap gap-2">
            {onEdit && (
              <Button variant="outline" size="sm" onClick={onEdit} className="justify-start">
                <Pencil className="h-4 w-4 mr-2" />
                Edit
              </Button>
            )}
            {onManageImages && (
              <Button variant="outline" size="sm" onClick={onManageImages} className="justify-start">
                <ImagePlus className="h-4 w-4 mr-2" />
                Images
              </Button>
            )}
            {onDuplicate && (
              <Button variant="outline" size="sm" onClick={onDuplicate} className="justify-start">
                <Copy className="h-4 w-4 mr-2" />
                Duplicate
              </Button>
            )}
            <Button variant="outline" size="sm" asChild className="justify-start">
              <Link href={`/products/${product.id}`}>
                <Eye className="h-4 w-4 mr-2" />
                View Details
              </Link>
            </Button>
            {onArchive && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={onArchive} 
                className="justify-start"
              >
                {product.is_active === 1 ? (
                  <>
                    <Archive className="h-4 w-4 mr-2" />
                    Archive
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-4 w-4 mr-2" />
                    Restore
                  </>
                )}
              </Button>
            )}
            {onDelete && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={onDelete} 
                className="justify-start text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </Button>
            )}
          </div>
        </div>
      </SheetContent>

      <InvoicePreviewDrawer
        open={!!previewInvoiceId}
        onOpenChange={(open) => { if (!open) setPreviewInvoiceId(null) }}
        invoiceId={previewInvoiceId}
      />
    </Sheet>
  )
}
