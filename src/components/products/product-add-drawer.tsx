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
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { Loader2, Package, Hash, DollarSign, FileText, Box, ImagePlus, X, Upload, File, Info, Trash2, Bell } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { CategorySelector } from "@/components/ui/category-selector"
import { UnitSelector } from "@/components/ui/unit-selector"
import { TaxRateSelector } from "@/components/ui/tax-rate-selector"
import { CurrencySelector } from "@/components/ui/currency-selector"
import { LocationSelector } from "@/components/ui/location-selector"
import { toast } from "sonner"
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

interface ProductAddDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

export function ProductAddDrawer({ open, onOpenChange, onSuccess }: ProductAddDrawerProps) {
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [units, setUnits] = React.useState<any[]>([])
  const [categories, setCategories] = React.useState<any[]>([])
  const [taxRates, setTaxRates] = React.useState<any[]>([])
  const [currencies, setCurrencies] = React.useState<any[]>([])
  const [storageLocations, setStorageLocations] = React.useState<any[]>([])
  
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
    locationId: "",
    filePath: "",
    lowStockThreshold: "",
    lowStockEnabled: true,
    reorderQuantity: "",
  })
  const [pendingUploads, setPendingUploads] = React.useState<{ file: File; preview: string }[]>([])
  const [digitalFile, setDigitalFile] = React.useState<File | null>(null)
  const galleryInputRef = React.useRef<HTMLInputElement>(null)
  const digitalFileInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (open) {
      fetchUnits()
      fetchCategories()
      fetchTaxRates()
      fetchCurrencies()
      fetchLocations()
      resetForm()
    }
  }, [open])

  const fetchUnits = async () => {
    try {
      const response = await fetch("/api/units")
      if (response.ok) {
        const data = await response.json()
        setUnits(data.units || [])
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
        const taxRatesArray = Array.isArray(data) ? data : (data.taxRates || [])
        setTaxRates(taxRatesArray)
        
        // Set default tax rate if none is selected
        if (taxRatesArray.length > 0 && !formValues.taxRateId) {
          const defaultTaxRate = taxRatesArray.find((rate: any) => rate.is_default === 1)
          if (defaultTaxRate) {
            setFormValues(prev => ({ ...prev, taxRateId: defaultTaxRate.id }))
          } else {
            // If no default is marked, select the first one
            setFormValues(prev => ({ ...prev, taxRateId: taxRatesArray[0].id }))
          }
        }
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

  const fetchLocations = async () => {
    try {
      const response = await fetch("/api/storage-locations")
      if (response.ok) {
        const data = await response.json()
        setStorageLocations(data.locations || [])
      }
    } catch (error) {
      console.error("Failed to fetch locations:", error)
    }
  }

  const resetForm = () => {
    setFormValues({
      type: "physical",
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
      locationId: "",
      filePath: "",
      lowStockThreshold: "",
      lowStockEnabled: true,
      reorderQuantity: "",
    })
    // Clean up pending upload previews
    pendingUploads.forEach(upload => URL.revokeObjectURL(upload.preview))
    setPendingUploads([])
    setDigitalFile(null)
    setError(null)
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
      if (pendingUploads.length + newPendingUploads.length >= 8) {
        setError("Maximum 8 images allowed")
        break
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

  const handleDigitalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Validate file size (100MB max)
      if (file.size > 100 * 1024 * 1024) {
        setError("File too large. Maximum size is 100MB")
        return
      }
      setDigitalFile(file)
      setError(null)
    }
  }

  const removeDigitalFile = () => {
    setDigitalFile(null)
    if (digitalFileInputRef.current) {
      digitalFileInputRef.current.value = ""
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!formValues.name.trim()) {
      setError("Product name is required")
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/products", {
        method: "POST",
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
          location_id: formValues.locationId || null,
          file_path: formValues.filePath || null,
          low_stock_threshold: formValues.lowStockThreshold ? parseFloat(formValues.lowStockThreshold) : null,
          low_stock_enabled: formValues.lowStockEnabled,
          reorder_quantity: formValues.reorderQuantity ? parseFloat(formValues.reorderQuantity) : null,
        }),
      })

      if (response.ok) {
        const { product } = await response.json()
        
        // Upload gallery images if any
        if (pendingUploads.length > 0 && product?.id) {
          const formData = new FormData()
          pendingUploads.forEach(upload => {
            formData.append("images", upload.file)
          })
          // Set first image as cover
          formData.append("setAsCover", "true")
          
          const imageResponse = await fetch(`/api/products/${product.id}/images`, {
            method: "POST",
            body: formData,
          })
          
          if (!imageResponse.ok) {
            console.error("Failed to upload product images")
          }
        }
        
        // Upload digital file if selected
        if (digitalFile && product?.id && formValues.type === 'digital') {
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
        
        toast.success("Product created", { description: `${formValues.name} has been added successfully.` })
        resetForm()
        onOpenChange(false)
        onSuccess?.()
      } else {
        const data = await response.json()
        setError(data.error || "Failed to create product")
        toast.error("Failed to create product", { description: data.error })
      }
    } catch (error) {
      console.error("Failed to create product:", error)
      setError("Failed to create product")
      toast.error("Failed to create product")
    } finally {
      setLoading(false)
    }
  }

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'product': return 'Physical Product'
      case 'service': return 'Service'
      case 'digital': return 'Digital Product'
      case 'fee': return 'Fee'
      default: return type
    }
  }

  return (
    <Sheet open={open} onOpenChange={(isOpen) => {
      if (!isOpen) resetForm()
      onOpenChange(isOpen)
    }}>
      <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
              <Package className="h-4 w-4 text-muted-foreground" />
            </div>
            <div>
              <SheetTitle className="text-lg font-semibold">Add New Product</SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                Add a new product, service, or fee to your catalog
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
                    {pendingUploads.length} / 8 images
                  </span>
                </div>
                
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  onChange={handleGalleryImageChange}
                  multiple
                  className="hidden"
                  id="product-gallery"
                />

                {/* Pending Uploads */}
                {pendingUploads.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {pendingUploads.map((upload, index) => (
                      <div key={index} className="relative aspect-square rounded-lg border overflow-hidden group">
                        <img
                          src={upload.preview}
                          alt="Pending upload"
                          className="w-full h-full object-cover"
                        />
                        {index === 0 && (
                          <Badge className="absolute top-1 left-1 text-[10px] px-1.5 py-0 h-5 bg-primary">
                            Cover
                          </Badge>
                        )}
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
                )}

                {/* Add Images Button */}
                {pendingUploads.length < 8 && (
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="w-full py-3 rounded-lg border-2 border-dashed border-muted-foreground/25 hover:border-muted-foreground/50 flex items-center justify-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <ImagePlus className="h-5 w-5" />
                    <span className="text-sm font-medium">
                      {pendingUploads.length === 0 ? "Add Images" : "Add More Images"}
                    </span>
                  </button>
                )}
                <p className="text-xs text-muted-foreground text-center">PNG, JPG, WebP. Max 5MB each. Up to 8 images. First image will be the cover.</p>
              </section>

              <Separator />

              <section className="space-y-4">
                <h3 className="text-sm font-medium text-foreground">Basic Information</h3>
                <div className="grid gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Label htmlFor="type">Type <span className="text-destructive">*</span></Label>
                      <TooltipProvider>
                        <Tooltip delayDuration={300}>
                          <TooltipTrigger asChild>
                            <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
                          </TooltipTrigger>
                          <TooltipContent side="right" className="max-w-xs p-3 bg-popover text-popover-foreground border shadow-lg">
                            <div className="space-y-2">
                              <p className="font-semibold text-sm text-foreground">Product Types</p>
                              <div className="space-y-1.5 text-xs">
                                <div>
                                  <span className="font-medium text-foreground">Physical Product:</span>
                                  <span className="text-muted-foreground"> Tangible items with inventory tracking</span>
                                </div>
                                <div>
                                  <span className="font-medium text-foreground">Service:</span>
                                  <span className="text-muted-foreground"> Labor, consulting, or time-based offerings</span>
                                </div>
                                <div>
                                  <span className="font-medium text-foreground">Digital Product:</span>
                                  <span className="text-muted-foreground"> Downloadable files and digital goods</span>
                                </div>
                                <div>
                                  <span className="font-medium text-foreground">Fee:</span>
                                  <span className="text-muted-foreground"> Additional charges like shipping or processing</span>
                                </div>
                              </div>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </div>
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
                  <CategorySelector
                    categories={categories}
                    value={formValues.categoryId}
                    onValueChange={(value) => setFormValues((prev) => ({ ...prev, categoryId: value }))}
                    onAddNewCategory={(newCategory) => setCategories((prev) => [...prev, newCategory])}
                  />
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
                          <LocationSelector
                            locations={storageLocations}
                            value={formValues.locationId}
                            onValueChange={(value) => setFormValues((prev) => ({ ...prev, locationId: value }))}
                            onAddNewLocation={(newLoc) => setStorageLocations((prev) => [...prev, newLoc])}
                            placeholder="Default location (auto)"
                            label="Storage Location"
                          />
                          <div className="space-y-2">
                            <Label htmlFor="stockOnHand">Initial Stock</Label>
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
                            <p className="text-xs text-muted-foreground">
                              {formValues.locationId
                                ? "Initial stock will be added to the selected location."
                                : "No location selected — stock will go to the default location (created automatically if needed)."}
                            </p>
                          </div>

                          <Separator className="my-2" />

                          {/* Low Stock Alert Settings */}
                          <div className="space-y-3">
                            <div className="flex items-center gap-2">
                              <Bell className="h-4 w-4 text-muted-foreground" />
                              <Label className="text-sm font-medium">Low Stock Alerts</Label>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div className="space-y-2">
                                <Label htmlFor="lowStockThreshold">Alert Threshold</Label>
                                <Input
                                  id="lowStockThreshold"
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
                                  <Label htmlFor="reorderQuantity">Reorder Suggestion <span className="text-muted-foreground text-xs">(optional)</span></Label>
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
                                  id="reorderQuantity"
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
                                id="lowStockEnabled"
                                checked={formValues.lowStockEnabled}
                                onCheckedChange={(checked) => setFormValues((prev) => ({ ...prev, lowStockEnabled: checked === true }))}
                              />
                              <Label htmlFor="lowStockEnabled" className="text-sm font-normal cursor-pointer">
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
                        id="digital-file"
                      />
                      {digitalFile ? (
                        <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                          <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10">
                            <File className="h-5 w-5 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{digitalFile.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {(digitalFile.size / 1024 / 1024).toFixed(2)} MB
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
                  Adding...
                </>
              ) : (
                "Add Product"
              )}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
