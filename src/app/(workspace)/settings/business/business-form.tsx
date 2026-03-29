"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Loader2, Building, Hash, CreditCard, Mail, Phone, Globe, MapPin, Home, Flag, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { CurrencySelector } from "@/components/ui/currency-selector"
import { TaxRateSelector } from "@/components/ui/tax-rate-selector"
import { toast } from "sonner"
import { BusinessLogoUpload } from "./business-logo-upload"

// Helper component for input with icon
const InputWithIcon = ({ icon: Icon, ...props }: React.ComponentProps<typeof Input> & { icon: any }) => (
  <div className="relative">
    <Icon className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground" />
    <Input {...props} className="pl-10" />
  </div>
)

// Helper component for select with icon
const SelectWithIcon = ({ icon: Icon, children, placeholder, ...props }: React.ComponentProps<typeof Select> & { icon: any, children: React.ReactNode, placeholder?: string }) => (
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

interface Business {
  id: string
  name: string
  address_line?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country?: string | null
  phone?: string | null
  email?: string | null
  website?: string | null
  identification_number?: string | null
  currency_code?: string | null
  default_tax_rate_id?: string | null
  bank_account?: string | null
  logo_path?: string | null
}

interface Currency {
  code: string
  name: string
  symbol: string
}

interface TaxRate {
  id: string
  name: string
  rate: number
  description: string | null
}

interface BusinessFormProps {
  business: Business
  currencies: Currency[]
  taxRates: TaxRate[]
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const phoneRegex = /^\+?[0-9\s\-()]{6,20}$/
const websiteRegex = /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/

export function BusinessForm({ business, currencies, taxRates }: BusinessFormProps) {
  const router = useRouter()
  const [loading, setLoading] = React.useState(false)
  const [localCurrencies, setLocalCurrencies] = React.useState(currencies)
  const [localTaxRates, setLocalTaxRates] = React.useState(taxRates)
  
  const handleLogoSaved = React.useCallback((logoPath: string | null) => {
    // Dispatch custom event to update sidebar logo without full re-render
    window.dispatchEvent(
      new CustomEvent("business-logo-updated", {
        detail: { businessId: business.id, logoPath },
      })
    )
  }, [business.id])
  
  const handleAddNewCurrency = React.useCallback((newCurrency: { code: string; name: string; symbol: string }) => {
    setLocalCurrencies(prev => [...prev, newCurrency])
  }, [])
  
  const handleAddNewTaxRate = React.useCallback((newTaxRate: { id: string; name: string; rate: number; description: string | null }) => {
    setLocalTaxRates(prev => [...prev, newTaxRate])
  }, [])
  
  const initialValues = React.useMemo(() => ({
    name: business.name || "",
    address_line: business.address_line || "",
    city: business.city || "",
    state: business.state || "",
    postal_code: business.postal_code || "",
    country: business.country || "",
    phone: business.phone || "",
    email: business.email || "",
    website: business.website || "",
    identification_number: business.identification_number || "",
    currency_code: business.currency_code || "CZK",
    default_tax_rate_id: business.default_tax_rate_id || "cz-standard",
    bank_account: business.bank_account || "",
  }), [business])

  const [formValues, setFormValues] = React.useState(initialValues)
  const [baseline, setBaseline] = React.useState(initialValues)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})

  // Use a stable string key to detect when business data actually changes
  const businessKey = React.useMemo(() => JSON.stringify(initialValues), [initialValues])
  
  React.useEffect(() => {
    const newValues = JSON.parse(businessKey)
    setFormValues(newValues)
    setBaseline(newValues)
  }, [businessKey])

  const isDirty = React.useMemo(
    () => JSON.stringify(formValues) !== JSON.stringify(baseline),
    [formValues, baseline]
  )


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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      return
    }

    setLoading(true)

    try {
      const response = await fetch(`/api/businesses/${business.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formValues),
      })

      if (response.ok) {
        setBaseline(formValues)
        toast.success("Business updated", { description: "Your business details have been saved successfully." })
        router.refresh()
      } else {
        const data = await response.json()
        toast.error("Unable to save business", { description: data.error || "Failed to update business" })
      }
    } catch (err) {
      toast.error("Unable to save business", { description: "Failed to update business. Please try again." })
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setFormValues(baseline)
    setFieldErrors({})
  }

  return (
    <>
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Logo Upload Section */}
      <div className="space-y-2">
        <Label>Business logo <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
        <BusinessLogoUpload
          businessId={business.id}
          currentLogo={business.logo_path}
          onLogoSaved={handleLogoSaved}
        />
      </div>

      <Separator />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Business name <span className="text-destructive">*</span></Label>
          <InputWithIcon
            icon={Building}
            id="name"
            value={formValues.name}
            onChange={(e) => {
              setFormValues((prev) => ({ ...prev, name: e.target.value }))
              if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: "" }))
            }}
            placeholder="e.g. Minvoice HQ"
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
            onChange={(e) => setFormValues((prev) => ({ ...prev, identification_number: e.target.value }))}
            placeholder="e.g. 12345678"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="bank_account">Bank account <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
          <InputWithIcon
            icon={CreditCard}
            id="bank_account"
            value={formValues.bank_account}
            onChange={(e) => setFormValues((prev) => ({ ...prev, bank_account: e.target.value }))}
            placeholder="e.g. 1234567890/0100"
          />
        </div>
        <div className="space-y-2">
          <CurrencySelector
            currencies={localCurrencies}
            value={formValues.currency_code}
            onValueChange={(value) => setFormValues((prev) => ({ ...prev, currency_code: value }))}
            onAddNewCurrency={handleAddNewCurrency}
            label="Default currency"
            required={false}
          />
        </div>
        <div className="space-y-2">
          <TaxRateSelector
            taxRates={localTaxRates}
            value={formValues.default_tax_rate_id}
            onValueChange={(value) => setFormValues((prev) => ({ ...prev, default_tax_rate_id: value }))}
            onAddNewTaxRate={handleAddNewTaxRate}
            label="Default tax rate"
            required={false}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
          <InputWithIcon
            icon={Mail}
            id="email"
            type="email"
            value={formValues.email}
            onChange={(e) => {
              setFormValues((prev) => ({ ...prev, email: e.target.value }))
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: "" }))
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
              setFormValues((prev) => ({ ...prev, phone: e.target.value }))
              if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: "" }))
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
              setFormValues((prev) => ({ ...prev, website: e.target.value }))
              if (fieldErrors.website) setFieldErrors((prev) => ({ ...prev, website: "" }))
            }}
            placeholder="https://www.company.com"
            className={fieldErrors.website ? "border-destructive" : ""}
          />
          {fieldErrors.website && <p className="text-xs text-destructive">{fieldErrors.website}</p>}
        </div>
      </div>

      <Separator />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="address_line">Street address <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
          <InputWithIcon
            icon={MapPin}
            id="address_line"
            value={formValues.address_line}
            onChange={(e) => setFormValues((prev) => ({ ...prev, address_line: e.target.value }))}
            placeholder="123 Business Street"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="city">City <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
          <InputWithIcon
            icon={Building}
            id="city"
            value={formValues.city}
            onChange={(e) => setFormValues((prev) => ({ ...prev, city: e.target.value }))}
            placeholder="City"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="state">State / Province <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
          <InputWithIcon
            icon={Building}
            id="state"
            value={formValues.state}
            onChange={(e) => setFormValues((prev) => ({ ...prev, state: e.target.value }))}
            placeholder="State"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="postal_code">Postal code <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
          <InputWithIcon
            icon={MapPin}
            id="postal_code"
            value={formValues.postal_code}
            onChange={(e) => setFormValues((prev) => ({ ...prev, postal_code: e.target.value }))}
            placeholder="12345"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="country">Country <span className="text-muted-foreground text-xs font-normal">(optional)</span></Label>
          <InputWithIcon
            icon={MapPin}
            id="country"
            value={formValues.country}
            onChange={(e) => setFormValues((prev) => ({ ...prev, country: e.target.value }))}
            placeholder="Country"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-3 pt-2">
        <Button type="submit" disabled={loading || !isDirty}>
          {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Save changes
        </Button>
        <Button type="button" variant="outline" onClick={handleReset} disabled={!isDirty}>
          Reset
        </Button>
      </div>
    </form>

    </>
  )
}
