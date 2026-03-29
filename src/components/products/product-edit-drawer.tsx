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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import { CategorySelector } from "@/components/ui/category-selector"
import { UnitSelector } from "@/components/ui/unit-selector"
import { TaxRateSelector } from "@/components/ui/tax-rate-selector"
import { CurrencySelector } from "@/components/ui/currency-selector"
import { Loader2, Package, Hash, DollarSign, FileText, Box, ImagePlus, X, Trash2, Upload, File, Download, Star, MapPin, Bell, Info } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const InputWithIcon = ({ icon: Icon, ...props }: React.ComponentProps<typeof Input> & { icon: any }) => (
  <div className="relative">
    <Icon className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground" />
    <Input {...props} className="pl-10" />
  </div>
)

interface Product {
  id: string
  business_id: string
  type: 'physical' | 'product' | 'service' | 'digital' | 'fee'
  name: string
  description: string | null
  sku: string | null
  category_id: string | null
  unit_id: string | null
  default_unit_price: number
  currency_code: string
  cost_price: number | null
  tax_rate_id: string | null
  track_inventory: number
  stock_on_hand: number
  file_path: string | null
  image_path: string | null
  is_active: number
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

interface ProductEditDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: Product | null
  onSuccess?: () => void
}

export function ProductEditDrawer({ open, onOpenChange, product, onSuccess }: ProductEditDrawerProps) {
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [units, setUnits] = React.useState<any[]>([])
  const [categories, setCategories] = React.useState<any[]>([])
  const [taxRates, setTaxRates] = React.useState<any[]>([])
  const [currencies, setCurrencies] = React.useState<any[]>([])
  
  const [formValues, setFormValues] = React.useState({
    type: "physical" as 'physical' | 'service' | 'digital' | 'fee',
    name: "",
    description: "",
    sku: "",
    categoryId: "",
    unitId: "",
    defaultUnitPrice: "",
    currencyCode: "CZK",
    costPrice: "",
    taxRateId: "",
    trackInventory: false,
    stockOnHand: "",
    filePath: "",
    lowStockThreshold: "",
    lowStockEnabled: true,
    reorderQuantity: "",
  })
  const [galleryImages, setGalleryImages] = React.useState<GalleryImage[]>([])
  const [pendingUploads, setPendingUploads] = React.useState<{ file: File; preview: string }[]>([])
  const [uploadingImages, setUploadingImages] = React.useState(false)
  const [digitalFile, setDigitalFile] = React.useState<File | null>(null)
  const [currentFilePath, setCurrentFilePath] = React.useState<string | null>(null)
  const [fileDeleted, setFileDeleted] = React.useState(false)
  const [stockBalances, setStockBalances] = React.useState<{ location_name: string; quantity: number }[]>([])
  const galleryInputRef = React.useRef<HTMLInputElement>(null)
  const digitalFileInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (open) {
      fetchUnits()
      fetchCategories()
      fetchTaxRates()
      fetchCurrencies()
      
      if (product) {
        // Normalize legacy 'product'/'products' type to 'physical'
        const normalizedType = (['product', 'products'].includes(product.type)) 
          ? 'physical' 
          : product.type as 'physical' | 'service' | 'digital' | 'fee'
        setFormValues({
          type: normalizedType,
          name: product.name,
          description: product.description || "",
          sku: product.sku || "",
          categoryId: product.category_id || "",
          unitId: product.unit_id || "",
          defaultUnitPrice: product.default_unit_price.toString(),
          currencyCode: product.currency_code || "CZK",
          costPrice: product.cost_price?.toString() || "",
          taxRateId: product.tax_rate_id || "",
          trackInventory: product.track_inventory === 1,
          stockOnHand: product.stock_on_hand.toString(),
          filePath: product.file_path || "",
          lowStockThreshold: (product as any).low_stock_threshold != null ? String((product as any).low_stock_threshold) : "",
          lowStockEnabled: (product as any).low_stock_enabled !== 0,
          reorderQuantity: (product as any).reorder_quantity != null ? String((product as any).reorder_quantity) : "",
        })
        // Fetch gallery images
        fetchGalleryImages(product.id)
        // Fetch stock balances by location
        if (product.track_inventory === 1) {
          fetchStockBalances(product.id)
        } else {
          setStockBalances([])
        }
        setPendingUploads([])
        setCurrentFilePath(product.file_path || null)
        setDigitalFile(null)
        setFileDeleted(false)
      }
    } else {
      // Reset when drawer closes
      setGalleryImages([])
      setPendingUploads([])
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

  const handleGalleryImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    const newPendingUploads: { file: File; preview: string }[] = []
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
        setError("Invalid image type. Allowed: PNG, JPG, JPEG, WebP")
        continue
      }
      if (file.size > 5 * 1024 * 1024) {
        setError("Image too large. Maximum size is 5MB")
        continue
      }
      newPendingUploads.push({
        file,
        preview: URL.createObjectURL(file)
      })
    }
    
    if (newPendingUploads.length > 0) {
      setPendingUploads(prev => [...prev, ...newPendingUploads])
      setError(null)
    }
    
    // Reset input
    if (galleryInputRef.current) {
      galleryInputRef.current.value = ""
    }
  }

  const removePendingUpload = (index: number) => {
    setPendingUploads(prev => {
      const newUploads = [...prev]
      URL.revokeObjectURL(newUploads[index].preview)
      newUploads.splice(index, 1)
      return newUploads
    })
  }

  const handleDeleteGalleryImage = async (imageId: string) => {
    if (!product) return
    try {
      const response = await fetch(`/api/products/${product.id}/images/${imageId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        setGalleryImages(prev => prev.filter(img => img.id !== imageId))
        toast.success("Image deleted")
      } else {
        toast.error("Failed to delete image")
      }
    } catch (err) {
      console.error("Failed to delete image:", err)
      toast.error("Failed to delete image")
    }
  }

  const handleSetCover = async (imageId: string) => {
    if (!product) return
    try {
      const response = await fetch(`/api/products/${product.id}/images/${imageId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setAsCover: true }),
      })
      if (response.ok) {
        // Update local state
        setGalleryImages(prev => prev.map(img => ({
          ...img,
          is_cover: img.id === imageId ? 1 : 0
        })))
        toast.success("Cover image updated")
      } else {
        toast.error("Failed to set cover image")
      }
    } catch (err) {
      console.error("Failed to set cover:", err)
      toast.error("Failed to set cover image")
    }
  }

  const uploadPendingImages = async () => {
    if (!product || pendingUploads.length === 0) return true
    
    setUploadingImages(true)
    try {
      const formData = new FormData()
      pendingUploads.forEach(upload => {
        formData.append("images", upload.file)
      })
      // Set first as cover if no images exist
      if (galleryImages.length === 0) {
        formData.append("setAsCover", "true")
      }

      const response = await fetch(`/api/products/${product.id}/images`, {
        method: "POST",
        body: formData,
      })

      if (response.ok) {
        // Clean up previews
        pendingUploads.forEach(upload => URL.revokeObjectURL(upload.preview))
        setPendingUploads([])
        await fetchGalleryImages(product.id)
        return true
      } else {
        const data = await response.json()
        setError(data.error || "Failed to upload images")
        return false
      }
    } catch (err) {
      console.error("Failed to upload images:", err)
      setError("Failed to upload images")
      return false
    } finally {
      setUploadingImages(false)
    }
  }

  const handleDigitalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 100 * 1024 * 1024) {
        setError("File too large. Maximum size is 100MB")
        return
      }
      setDigitalFile(file)
      setFileDeleted(false)
      setError(null)
    }
  }

  const removeDigitalFile = () => {
    setDigitalFile(null)
    if (digitalFileInputRef.current) {
      digitalFileInputRef.current.value = ""
    }
  }

  const deleteCurrentFile = () => {
    setCurrentFilePath(null)
    setFileDeleted(true)
  }

  const getFileName = (filePath: string) => {
    const parts = filePath.split("/").pop()?.split("-") || []
    return parts.length > 3 ? parts.slice(3).join("-") : parts.join("-")
  }

  const fetchUnits = async () => {
    try {
      const response = await fetch("/api/units")
      if (response.ok) {
        const data = await response.json()
        // API returns array directly, not wrapped in object
        setUnits(Array.isArray(data) ? data : (data.units || []))
      }
    } catch (error) {
      console.error("Failed to fetch units:", error)
    }
  }

  const fetchCategories = async () => {
    try {
      const response = await fetch("/api/product-categories")
      if (response.ok) {
        const data = await response.json()
        setCategories(data.categories || [])
      }
    } catch (error) {
      console.error("Failed to fetch categories:", error)
    }
  }

  const fetchTaxRates = async () => {
    try {
      const response = await fetch("/api/tax-rates")
      if (response.ok) {
        const data = await response.json()
        // API returns array directly, not wrapped in object
        setTaxRates(Array.isArray(data) ? data : (data.taxRates || []))
      }
    } catch (error) {
      console.error("Failed to fetch tax rates:", error)
    }
  }

  const fetchCurrencies = async () => {
    try {
      const response = await fetch("/api/currencies")
      if (response.ok) {
        const data = await response.json()
        // API returns array directly, not wrapped in object
        setCurrencies(Array.isArray(data) ? data : (data.currencies || []))
      }
    } catch (error) {
      console.error("Failed to fetch currencies:", error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!product) return

    if (!formValues.name.trim()) {
      setError("Product name is required")
      return
    }

    setLoading(true)
    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: formValues.type,
          name: formValues.name,
          description: formValues.description || null,
          sku: formValues.sku || null,
          category_id: formValues.categoryId || null,
          unit_id: formValues.unitId || null,
          default_unit_price: formValues.defaultUnitPrice ? parseFloat(formValues.defaultUnitPrice) : 0,
          currency_code: formValues.currencyCode || 'CZK',
          cost_price: formValues.costPrice ? parseFloat(formValues.costPrice) : null,
          tax_rate_id: formValues.taxRateId || null,
          track_inventory: formValues.trackInventory,
          stock_on_hand: formValues.stockOnHand ? parseFloat(formValues.stockOnHand) : 0,
          file_path: formValues.filePath || null,
          low_stock_threshold: formValues.lowStockThreshold ? parseFloat(formValues.lowStockThreshold) : null,
          low_stock_enabled: formValues.lowStockEnabled,
          reorder_quantity: formValues.reorderQuantity ? parseFloat(formValues.reorderQuantity) : null,
        }),
      })

      if (response.ok) {
        // Upload pending gallery images
        if (pendingUploads.length > 0) {
          await uploadPendingImages()
        }
        
        // Handle digital file upload if new file selected
        if (digitalFile && formValues.type === 'digital') {
          const formData = new FormData()
          formData.append("file", digitalFile)
          
          const fileResponse = await fetch(`/api/products/${product.id}/file`, {
            method: "POST",
            body: formData,
          })
          
          if (!fileResponse.ok) {
            console.error("Failed to upload digital file")
          }
        }
        // Handle file deletion if marked for deletion
        else if (fileDeleted && product.file_path) {
          await fetch(`/api/products/${product.id}/file`, {
            method: "DELETE",
          })
        }
        
        toast.success("Product updated", { description: `${formValues.name} has been updated successfully.` })
        onOpenChange(false)
        onSuccess?.()
      } else {
        const data = await response.json()
        setError(data.error || "Failed to update product")
        toast.error("Failed to update product", { description: data.error })
      }
    } catch (error) {
      console.error("Failed to update product:", error)
      setError("Failed to update product")
      toast.error("Failed to update product")
    } finally {
      setLoading(false)
    }
  }

  if (!product) return null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <Package className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <SheetTitle className="text-lg font-semibold">Edit Product</SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                Update product details
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto">
            <div className="p-6 space-y-6">
              {error && (
                <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                  {error}
                </div>
              )}

              {/* Product Images Gallery Section */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-foreground">Product Images</h3>
                  <span className="text-xs text-muted-foreground">
                    {galleryImages.length + pendingUploads.length} / 8 images
                  </span>
                </div>
                
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  onChange={handleGalleryImageChange}
                  multiple
                  className="hidden"
                  id="edit-product-gallery"
                />

                {/* Existing Gallery Images */}
                {galleryImages.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {galleryImages.map((img) => (
                      <div key={img.id} className="relative aspect-square rounded-lg border overflow-hidden group">
                        <img
                          src={img.thumbnail_path}
                          alt={img.alt_text || "Product image"}
                          className="w-full h-full object-cover"
                        />
                        {img.is_cover === 1 && (
                          <Badge className="absolute top-1 left-1 text-[10px] px-1.5 py-0 h-5 bg-primary">
                            Cover
                          </Badge>
                        )}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                          {img.is_cover !== 1 && (
                            <button
                              type="button"
                              onClick={() => handleSetCover(img.id)}
                              className="p-1.5 bg-primary text-primary-foreground rounded-full"
                              title="Set as cover"
                            >
                              <Star className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteGalleryImage(img.id)}
                            className="p-1.5 bg-destructive text-destructive-foreground rounded-full"
                            title="Delete image"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Pending Uploads */}
                {pendingUploads.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Pending uploads (will be saved when you save the product):</p>
                    <div className="grid grid-cols-3 gap-2">
                      {pendingUploads.map((upload, index) => (
                        <div key={index} className="relative aspect-square rounded-lg border border-dashed border-primary overflow-hidden group">
                          <img
                            src={upload.preview}
                            alt="Pending upload"
                            className="w-full h-full object-cover opacity-75"
                          />
                          <Badge className="absolute top-1 left-1 text-[10px] px-1.5 py-0 h-5 bg-amber-500">
                            New
                          </Badge>
                          <button
                            type="button"
                            onClick={() => removePendingUpload(index)}
                            className="absolute top-1 right-1 p-1 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Add Images Button */}
                {(galleryImages.length + pendingUploads.length) < 8 && (
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    disabled={uploadingImages}
                    className="w-full py-3 rounded-lg border-2 border-dashed border-muted-foreground/25 hover:border-muted-foreground/50 flex items-center justify-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {uploadingImages ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <ImagePlus className="h-5 w-5" />
                    )}
                    <span className="text-sm font-medium">
                      {galleryImages.length === 0 && pendingUploads.length === 0 
                        ? "Add Images" 
                        : "Add More Images"}
                    </span>
                  </button>
                )}
                <p className="text-xs text-muted-foreground text-center">PNG, JPG, WebP. Max 5MB each. Up to 8 images.</p>
              </section>

              <Separator />

              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">Basic Information</h3>
                <div className="grid gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="type">Type <span className="text-destructive">*</span></Label>
                    <Select
                      value={formValues.type}
                      onValueChange={(value) => setFormValues((prev) => ({ 
                        ...prev, 
                        type: value as 'physical' | 'service' | 'digital' | 'fee',
                        trackInventory: value === 'physical' ? prev.trackInventory : false,
                      }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="physical">Physical Product</SelectItem>
                        <SelectItem value="service">Service</SelectItem>
                        <SelectItem value="digital">Digital Product</SelectItem>
                        <SelectItem value="fee">Fee</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="name">Name <span className="text-destructive">*</span></Label>
                    <InputWithIcon
                      icon={Package}
                      id="name"
                      value={formValues.name}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter product name"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sku">SKU <span className="text-muted-foreground text-xs">(optional)</span></Label>
                    <InputWithIcon
                      icon={Hash}
                      id="sku"
                      value={formValues.sku}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, sku: e.target.value }))}
                      placeholder="Enter SKU code"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="category">Category <span className="text-muted-foreground text-xs">(optional)</span></Label>
                    <Select
                      value={formValues.categoryId}
                      onValueChange={(value) => setFormValues((prev) => ({ ...prev, categoryId: value === "__none__" ? "" : value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">No category</SelectItem>
                        {categories.map((category) => (
                          <SelectItem key={category.id} value={category.id}>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="description">Description <span className="text-muted-foreground text-xs">(optional)</span></Label>
                    <Textarea
                      id="description"
                      value={formValues.description}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, description: e.target.value }))}
                      placeholder="Enter product description..."
                      rows={3}
                    />
                  </div>
                </div>
              </section>

              <Separator />

              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">Pricing</h3>
                <div className="grid gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="defaultUnitPrice">Unit Price <span className="text-destructive">*</span></Label>
                      <InputWithIcon
                        icon={DollarSign}
                        id="defaultUnitPrice"
                        type="number"
                        step="0.01"
                        min="0"
                        value={formValues.defaultUnitPrice}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, defaultUnitPrice: e.target.value }))}
                        placeholder="0.00"
                      />
                    </div>
                    <CurrencySelector
                      currencies={currencies}
                      value={formValues.currencyCode}
                      onValueChange={(value) => setFormValues((prev) => ({ ...prev, currencyCode: value }))}
                      onAddNewCurrency={(newCurrency) => setCurrencies((prev) => [...prev, newCurrency])}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="costPrice">Cost Price <span className="text-muted-foreground text-xs">(optional)</span></Label>
                      <InputWithIcon
                        icon={DollarSign}
                        id="costPrice"
                        type="number"
                        step="0.01"
                        min="0"
                        value={formValues.costPrice}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, costPrice: e.target.value }))}
                        placeholder="0.00"
                      />
                    </div>
                    <UnitSelector
                      units={units}
                      value={formValues.unitId}
                      onValueChange={(value) => setFormValues((prev) => ({ ...prev, unitId: value }))}
                      onAddNewUnit={(newUnit) => setUnits((prev) => [...prev, newUnit])}
                    />
                  </div>
                  <TaxRateSelector
                    taxRates={taxRates}
                    value={formValues.taxRateId}
                    onValueChange={(value) => setFormValues((prev) => ({ ...prev, taxRateId: value }))}
                    onAddNewTaxRate={(newTaxRate) => setTaxRates((prev) => [...prev, newTaxRate])}
                  />
                </div>
              </section>

              {formValues.type === 'physical' && (
                <>
                  <Separator />
                  <section className="space-y-4">
                    <h3 className="text-sm font-medium text-foreground">Inventory</h3>
                    <div className="grid gap-4">
                      <div className="flex items-center space-x-3 rounded-lg border p-3 bg-muted/30">
                        <Checkbox
                          id="trackInventory"
                          checked={formValues.trackInventory}
                          onCheckedChange={(checked) => setFormValues((prev) => ({ ...prev, trackInventory: checked === true }))}
                        />
                        <div className="flex items-center gap-2">
                          <Box className={`h-4 w-4 ${formValues.trackInventory ? "text-primary" : "text-muted-foreground"}`} />
                          <Label htmlFor="trackInventory" className="text-sm font-medium cursor-pointer">
                            Track inventory for this product
                          </Label>
                        </div>
                      </div>
                      {formValues.trackInventory && (
                        <>
                          <div className="space-y-2">
                            <Label htmlFor="stockOnHand">Total Stock on Hand</Label>
                            <InputWithIcon
                              icon={Box}
                              id="stockOnHand"
                              type="number"
                              step="1"
                              min="0"
                              value={formValues.stockOnHand}
                              onChange={(e) => setFormValues((prev) => ({ ...prev, stockOnHand: e.target.value }))}
                              placeholder="0"
                            />
                          </div>
                          {stockBalances.length > 0 && (
                            <div className="space-y-2">
                              <Label className="text-xs text-muted-foreground">Stock by Location</Label>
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
                              <p className="text-xs text-muted-foreground">
                                Use the Inventory page to transfer stock between locations.
                              </p>
                            </div>
                          )}

                          <Separator className="my-2" />

                          {/* Low Stock Alert Settings */}
                          <div className="space-y-3">
                            <div className="flex items-center gap-2">
                              <Bell className="h-4 w-4 text-muted-foreground" />
                              <Label className="text-sm font-medium">Low Stock Alerts</Label>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div className="space-y-2">
                                <Label htmlFor="editLowStockThreshold">Alert Threshold</Label>
                                <Input
                                  id="editLowStockThreshold"
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={formValues.lowStockThreshold}
                                  onChange={(e) => setFormValues((prev) => ({ ...prev, lowStockThreshold: e.target.value }))}
                                  placeholder="e.g. 10"
                                />
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center gap-1.5">
                                  <Label htmlFor="editReorderQuantity">Reorder Suggestion <span className="text-muted-foreground text-xs">(optional)</span></Label>
                                  <TooltipProvider>
                                    <Tooltip delayDuration={300}>
                                      <TooltipTrigger asChild>
                                        <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                                      </TooltipTrigger>
                                      <TooltipContent side="top" className="max-w-xs p-3 bg-popover text-popover-foreground border shadow-lg">
                                        <div className="space-y-1.5 text-xs">
                                          <p><strong>Alert Threshold</strong> — triggers a low stock alert when stock falls to or below this level.</p>
                                          <p><strong>Reorder Suggestion</strong> — the target quantity to reorder up to. Used in the Suggested Orders page to calculate how many units to order.</p>
                                        </div>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </div>
                                <Input
                                  id="editReorderQuantity"
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={formValues.reorderQuantity}
                                  onChange={(e) => setFormValues((prev) => ({ ...prev, reorderQuantity: e.target.value }))}
                                  placeholder="Target stock level"
                                />
                              </div>
                            </div>
                            <div className="flex items-center space-x-3 rounded-lg border p-3 bg-muted/30">
                              <Checkbox
                                id="editLowStockEnabled"
                                checked={formValues.lowStockEnabled}
                                onCheckedChange={(checked) => setFormValues((prev) => ({ ...prev, lowStockEnabled: checked === true }))}
                              />
                              <Label htmlFor="editLowStockEnabled" className="text-sm font-normal cursor-pointer">
                                Enable low stock alerts for this product
                              </Label>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              You&apos;ll see a warning when stock falls to or below the threshold.
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  </section>
                </>
              )}

              {formValues.type === 'digital' && (
                <>
                  <Separator />
                  <section className="space-y-4">
                    <h3 className="text-sm font-medium text-foreground">Digital Product File</h3>
                    <div className="space-y-2">
                      <Label>Downloadable File <span className="text-muted-foreground text-xs">(optional)</span></Label>
                      <input
                        ref={digitalFileInputRef}
                        type="file"
                        onChange={handleDigitalFileChange}
                        className="hidden"
                        id="edit-digital-file"
                      />
                      {digitalFile ? (
                        <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
                            <File className="h-5 w-5 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{digitalFile.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {(digitalFile.size / 1024 / 1024).toFixed(2)} MB (new)
                            </p>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={removeDigitalFile}
                            className="text-destructive hover:text-destructive"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : currentFilePath && !fileDeleted ? (
                        <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                          <div className="flex size-10 items-center justify-center rounded-lg bg-green-500/10">
                            <File className="h-5 w-5 text-green-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{getFileName(currentFilePath)}</p>
                            <p className="text-xs text-muted-foreground">Current file</p>
                          </div>
                          <div className="flex gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => window.open(`/api/products/${product?.id}/download`, '_blank')}
                              title="Download"
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => digitalFileInputRef.current?.click()}
                              title="Replace"
                            >
                              <Upload className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={deleteCurrentFile}
                              className="text-destructive hover:text-destructive"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => digitalFileInputRef.current?.click()}
                          className="w-full p-4 rounded-lg border-2 border-dashed border-muted-foreground/25 hover:border-muted-foreground/50 flex flex-col items-center justify-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <Upload className="h-8 w-8" />
                          <span className="text-sm font-medium">Upload Digital File</span>
                          <span className="text-xs">PDF, ZIP, audio, video, documents. Max 100MB.</span>
                        </button>
                      )}
                    </div>
                  </section>
                </>
              )}
            </div>
          </div>

          <div className="border-t p-4 flex items-center justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
