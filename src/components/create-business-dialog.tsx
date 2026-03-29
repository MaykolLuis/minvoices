"use client"

import * as React from "react"
import { 
  Building2, 
  Loader2, 
  Building, 
  Hash, 
  CreditCard, 
  Mail, 
  Phone, 
  Globe, 
  MapPin,
  FileText,
  Upload,
  X
} from "lucide-react"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { ScrollArea } from "@/components/ui/scroll-area"

interface Currency {
  code: string
  name: string
  symbol: string
}

interface TaxRate {
  id: string
  name: string
  rate: number
}

interface CreateBusinessDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onBusinessCreated?: () => void
}

const MAX_LOGO_SIZE = 512 * 1024

const InputWithIcon = ({ icon: Icon, className, ...props }: React.ComponentProps<typeof Input> & { icon: React.ElementType }) => (
  <div className="relative">
    <Icon className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground" />
    <Input {...props} autoComplete="off" className={cn("pl-10", className)} />
  </div>
)

const SelectWithIcon = ({ 
  icon: Icon, 
  children, 
  placeholder, 
  ...props 
}: React.ComponentProps<typeof Select> & { 
  icon: React.ElementType
  children: React.ReactNode
  placeholder?: string 
}) => (
  <div className="relative">
    <Icon className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground z-10" />
    <Select {...props}>
      <SelectTrigger className="pl-10">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {children}
      </SelectContent>
    </Select>
  </div>
)

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const phoneRegex = /^\+?[0-9\s\-()]{6,20}$/
const websiteRegex = /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/

const initialFormState = {
  name: "",
  identification_number: "",
  bank_account: "",
  currency_code: "",
  default_tax_rate_id: "",
  email: "",
  phone: "",
  website: "",
  address_line: "",
  city: "",
  state: "",
  postal_code: "",
  country: "",
}

export function CreateBusinessDialog({ 
  open, 
  onOpenChange, 
  onBusinessCreated 
}: CreateBusinessDialogProps) {
  const [formValues, setFormValues] = React.useState(initialFormState)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [isCreating, setIsCreating] = React.useState(false)
  const [creationStep, setCreationStep] = React.useState(0)
  const [error, setError] = React.useState("")
  const [currencies, setCurrencies] = React.useState<Currency[]>([])
  const [taxRates, setTaxRates] = React.useState<TaxRate[]>([])
  const [isLoadingData, setIsLoadingData] = React.useState(false)
  const [logoFile, setLogoFile] = React.useState<File | null>(null)
  const [logoPreview, setLogoPreview] = React.useState<string | null>(null)
  const [includeDefaultData, setIncludeDefaultData] = React.useState(true)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  // Fetch currencies and tax rates when dialog opens
  React.useEffect(() => {
    if (open) {
      setIsLoadingData(true)
      Promise.all([
        fetch("/api/currencies").then(res => res.json()),
        fetch("/api/tax-rates").then(res => res.json()),
      ])
        .then(([currenciesData, taxRatesData]) => {
          setCurrencies(currenciesData)
          setTaxRates(taxRatesData)
          // Set defaults if available
          const defaultCurrency = currenciesData.find((c: Currency) => c.code === "CZK") || currenciesData[0]
          const defaultTaxRate = taxRatesData.find((t: TaxRate) => t.id === "cz-standard") || taxRatesData[0]
          setFormValues(prev => ({
            ...prev,
            currency_code: defaultCurrency?.code || "",
            default_tax_rate_id: defaultTaxRate?.id || "",
          }))
        })
        .catch(console.error)
        .finally(() => setIsLoadingData(false))
    }
  }, [open])

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > MAX_LOGO_SIZE) {
        setFieldErrors(prev => ({ ...prev, logo: "File size must be less than 512KB" }))
        return
      }
      setLogoFile(file)
      setLogoPreview(URL.createObjectURL(file))
      setFieldErrors(prev => ({ ...prev, logo: "" }))
    }
  }

  const removeLogo = () => {
    setLogoFile(null)
    if (logoPreview) {
      URL.revokeObjectURL(logoPreview)
      setLogoPreview(null)
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {}

    if (!formValues.name.trim()) {
      errors.name = "Business name is required"
    }

    if (formValues.email && !emailRegex.test(formValues.email)) {
      errors.email = "Please enter a valid email address"
    }

    if (formValues.phone && !phoneRegex.test(formValues.phone)) {
      errors.phone = "Please enter a valid phone number"
    }

    if (formValues.website && !websiteRegex.test(formValues.website)) {
      errors.website = "Please enter a valid website URL"
    }

    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }

  const creationSteps = [
    "Creating new business...",
    "Setting up business profile...",
    "Configuring default settings...",
    "Preparing the app...",
    "Almost ready...",
  ]

  const handleSubmit = async () => {
    if (!validateForm()) return

    setIsCreating(true)
    setCreationStep(0)
    setError("")

    // Start the step progression
    const stepInterval = setInterval(() => {
      setCreationStep(prev => {
        if (prev < creationSteps.length - 1) {
          return prev + 1
        }
        return prev
      })
    }, 800)

    try {
      // Create business first
      const response = await fetch("/api/businesses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formValues,
          includeDefaultData,
        }),
      })

      if (!response.ok) {
        clearInterval(stepInterval)
        const data = await response.json()
        setError(data.error || "Failed to create business")
        toast.error("Failed to create business", { description: data.error })
        setIsCreating(false)
        return
      }

      const newBusiness = await response.json()

      // Upload logo if provided
      if (logoFile && newBusiness.id) {
        const formData = new FormData()
        formData.append("logo", logoFile)
        
        const logoResponse = await fetch(`/api/businesses/${newBusiness.id}/logo`, {
          method: "POST",
          body: formData,
        })

        if (!logoResponse.ok) {
          const data = await logoResponse.json().catch(() => ({}))
          setError(data.error || "Logo upload failed. Please try a smaller image.")
        }
      }

      // Switch to the new business
      if (newBusiness.id) {
        await fetch("/api/businesses/active", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ businessId: newBusiness.id }),
        })
        
        // Store in localStorage for client-side reference
        if (typeof window !== "undefined") {
          localStorage.setItem("activeBusinessId", newBusiness.id)
        }
      }

      // Ensure minimum loading time for better UX
      await new Promise(resolve => setTimeout(resolve, 1500))
      
      clearInterval(stepInterval)

      // Dispatch event to refresh the navbar business-switcher
      window.dispatchEvent(new CustomEvent("business-created"))
      
      // Reset form and close dialog
      handleClose()
      onBusinessCreated?.()
      
      // Reload the page to load data for the new business
      window.location.reload()
    } catch (err) {
      clearInterval(stepInterval)
      setError("Failed to create business. Please try again.")
      setIsCreating(false)
    }
  }

  const handleClose = () => {
    setFormValues(initialFormState)
    setFieldErrors({})
    setError("")
    setIncludeDefaultData(true)
    removeLogo()
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={isCreating ? undefined : handleClose}>
      <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden">
        {/* Loading Overlay */}
        {isCreating && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-background/95 backdrop-blur-sm rounded-lg">
            <div className="flex flex-col items-center gap-6">
              <div className="relative">
                <div className="size-16 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
                <Building2 className="absolute inset-0 m-auto size-6 text-primary" />
              </div>
              <div className="text-center space-y-2">
                <p className="text-lg font-medium text-foreground animate-pulse">
                  {creationSteps[creationStep]}
                </p>
                <p className="text-sm text-muted-foreground">
                  Please wait while we set up your business
                </p>
              </div>
              <div className="flex gap-1.5">
                {creationSteps.map((_, index) => (
                  <div
                    key={index}
                    className={cn(
                      "size-2 rounded-full transition-all duration-300",
                      index <= creationStep ? "bg-primary" : "bg-muted"
                    )}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        <DialogHeader className="shrink-0 p-6 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Building2 className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-xl">Create New Business</DialogTitle>
              <DialogDescription>
                Set up a new business for your workspace. You will be the owner.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] px-6">
          {error && (
            <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2 mb-4">
              {error}
            </div>
          )}

          <div className="space-y-6 py-2">
          {/* Logo Upload */}
          <div className="space-y-2">
            <Label>Business logo <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
            <div 
              className={cn(
                "border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors",
                "hover:border-primary/50 hover:bg-accent/50",
                fieldErrors.logo && "border-destructive"
              )}
              onClick={() => fileInputRef.current?.click()}
            >
              {logoPreview ? (
                <div className="flex items-center justify-center gap-4">
                  <img 
                    src={logoPreview} 
                    alt="Logo preview" 
                    className="size-16 rounded-lg object-cover border"
                  />
                  <div className="text-left">
                    <p className="text-sm font-medium">{logoFile?.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {logoFile && (logoFile.size / 1024).toFixed(1)} KB
                    </p>
                    <Button 
                      type="button" 
                      variant="ghost" 
                      size="sm" 
                      className="h-auto p-0 text-destructive hover:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation()
                        removeLogo()
                      }}
                    >
                      <X className="size-3 mr-1" />
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <Upload className="size-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm font-medium">Select a file or drag and drop here</p>
                  <p className="text-xs text-muted-foreground">JPG, PNG or SVG, file size no more than 512KB</p>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/svg+xml"
                className="hidden"
                onChange={handleLogoChange}
              />
            </div>
            {fieldErrors.logo && <p className="text-xs text-destructive">{fieldErrors.logo}</p>}
          </div>

          <Separator />

          {/* Business Details */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Business name <span className="text-destructive">*</span></Label>
              <InputWithIcon
                icon={Building}
                id="name"
                value={formValues.name}
                onChange={(e) => {
                  setFormValues(prev => ({ ...prev, name: e.target.value }))
                  if (fieldErrors.name) setFieldErrors(prev => ({ ...prev, name: "" }))
                }}
                placeholder="e.g. Acme Corp"
                className={fieldErrors.name ? "border-destructive" : ""}
              />
              {fieldErrors.name && <p className="text-xs text-destructive">{fieldErrors.name}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="identification_number">Identification Number (IČO) <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
              <InputWithIcon
                icon={FileText}
                id="identification_number"
                value={formValues.identification_number}
                onChange={(e) => setFormValues(prev => ({ ...prev, identification_number: e.target.value }))}
                placeholder="e.g. 12345678"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="bank_account">Bank account <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
              <InputWithIcon
                icon={CreditCard}
                id="bank_account"
                value={formValues.bank_account}
                onChange={(e) => setFormValues(prev => ({ ...prev, bank_account: e.target.value }))}
                placeholder="e.g. 1234567890/0100"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="currency_code">Default currency</Label>
              <SelectWithIcon
                icon={CreditCard}
                placeholder="Select currency"
                value={formValues.currency_code}
                onValueChange={(value) => setFormValues(prev => ({ ...prev, currency_code: value }))}
                disabled={isLoadingData}
              >
                {currencies.map((currency) => (
                  <SelectItem key={currency.code} value={currency.code}>
                    {currency.code} - {currency.name} ({currency.symbol})
                  </SelectItem>
                ))}
              </SelectWithIcon>
            </div>

            <div className="space-y-2">
              <Label htmlFor="default_tax_rate_id">Default tax rate</Label>
              <SelectWithIcon
                icon={Hash}
                placeholder="Select tax rate"
                value={formValues.default_tax_rate_id}
                onValueChange={(value) => setFormValues(prev => ({ ...prev, default_tax_rate_id: value }))}
                disabled={isLoadingData}
              >
                {taxRates.map((rate) => (
                  <SelectItem key={rate.id} value={rate.id}>
                    {rate.name} ({rate.rate}%)
                  </SelectItem>
                ))}
              </SelectWithIcon>
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
              <InputWithIcon
                icon={Mail}
                id="email"
                type="email"
                value={formValues.email}
                onChange={(e) => {
                  setFormValues(prev => ({ ...prev, email: e.target.value }))
                  if (fieldErrors.email) setFieldErrors(prev => ({ ...prev, email: "" }))
                }}
                placeholder="contact@company.com"
                className={fieldErrors.email ? "border-destructive" : ""}
              />
              {fieldErrors.email && <p className="text-xs text-destructive">{fieldErrors.email}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
              <InputWithIcon
                icon={Phone}
                id="phone"
                value={formValues.phone}
                onChange={(e) => {
                  setFormValues(prev => ({ ...prev, phone: e.target.value }))
                  if (fieldErrors.phone) setFieldErrors(prev => ({ ...prev, phone: "" }))
                }}
                placeholder="+1 (555) 123-4567"
                className={fieldErrors.phone ? "border-destructive" : ""}
              />
              {fieldErrors.phone && <p className="text-xs text-destructive">{fieldErrors.phone}</p>}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="website">Website <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
              <InputWithIcon
                icon={Globe}
                id="website"
                value={formValues.website}
                onChange={(e) => {
                  setFormValues(prev => ({ ...prev, website: e.target.value }))
                  if (fieldErrors.website) setFieldErrors(prev => ({ ...prev, website: "" }))
                }}
                placeholder="https://www.company.com"
                className={fieldErrors.website ? "border-destructive" : ""}
              />
              {fieldErrors.website && <p className="text-xs text-destructive">{fieldErrors.website}</p>}
            </div>
          </div>

          <Separator />

          {/* Address Section */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="address_line">Street address <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
              <InputWithIcon
                icon={MapPin}
                id="address_line"
                value={formValues.address_line}
                onChange={(e) => setFormValues(prev => ({ ...prev, address_line: e.target.value }))}
                placeholder="123 Business Street"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="city">City <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
              <InputWithIcon
                icon={Building}
                id="city"
                value={formValues.city}
                onChange={(e) => setFormValues(prev => ({ ...prev, city: e.target.value }))}
                placeholder="City"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="state">State / Province <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
              <InputWithIcon
                icon={Building}
                id="state"
                value={formValues.state}
                onChange={(e) => setFormValues(prev => ({ ...prev, state: e.target.value }))}
                placeholder="State"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="postal_code">Postal code <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
              <InputWithIcon
                icon={MapPin}
                id="postal_code"
                value={formValues.postal_code}
                onChange={(e) => setFormValues(prev => ({ ...prev, postal_code: e.target.value }))}
                placeholder="12345"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="country">Country <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
              <InputWithIcon
                icon={MapPin}
                id="country"
                value={formValues.country}
                onChange={(e) => setFormValues(prev => ({ ...prev, country: e.target.value }))}
                placeholder="Country"
              />
            </div>
          </div>

          <Separator />

          {/* Default Data Option */}
          <div className="rounded-lg border bg-muted/30 p-4">
            <div className="flex items-start gap-3">
              <Checkbox
                id="includeDefaultData"
                checked={includeDefaultData}
                onCheckedChange={(checked) => setIncludeDefaultData(checked === true)}
                className="mt-0.5"
              />
              <div className="space-y-1 flex-1">
                <Label htmlFor="includeDefaultData" className="font-medium cursor-pointer">
                  Include default data
                </Label>
                <p className="text-sm text-muted-foreground">
                  Populate this business with default currencies (CZK, EUR, USD), tax rates, payment methods, invoice statuses, job titles, and countries. You can customize these later.
                </p>
              </div>
            </div>
          </div>
        </div>
        </ScrollArea>

        <div className="flex justify-end gap-2 shrink-0 p-6 pt-4 border-t">
          <Button variant="outline" onClick={handleClose} disabled={isCreating}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isCreating || isLoadingData}>
            {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            <Building2 className="mr-2 h-4 w-4" />
            Create business
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
