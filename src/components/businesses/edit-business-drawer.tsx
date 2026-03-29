"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  Building2,
  Mail,
  Phone,
  Globe,
  MapPin,
  Hash,
  CreditCard,
  Loader2,
  Home,
  Flag,
} from "lucide-react"
import { toast } from "sonner"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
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

interface BusinessBasic {
  id: string
  name: string
  logo_path: string | null
}

interface BusinessDetails {
  id: string
  name: string
  logo_path: string | null
  email: string | null
  phone: string | null
  website: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string | null
  identification_number: string | null
  bank_account: string | null
  currency_code: string | null
}

interface Currency {
  code: string
  name: string
  symbol: string
}

interface EditBusinessDrawerProps {
  business: BusinessBasic | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved?: () => void
}

export function EditBusinessDrawer({
  business,
  open,
  onOpenChange,
  onSaved,
}: EditBusinessDrawerProps) {
  const router = useRouter()
  const [loading, setLoading] = React.useState(false)
  const [fetchingDetails, setFetchingDetails] = React.useState(false)
  const [currencies, setCurrencies] = React.useState<Currency[]>([])
  const [formData, setFormData] = React.useState({
    name: "",
    email: "",
    phone: "",
    website: "",
    address_line: "",
    city: "",
    state: "",
    postal_code: "",
    country: "",
    identification_number: "",
    bank_account: "",
    currency_code: "",
  })

  React.useEffect(() => {
    if (open && business) {
      setFetchingDetails(true)
      
      // Fetch full business details and currencies
      Promise.all([
        fetch(`/api/businesses/${business.id}`).then(res => res.json()),
        fetch("/api/currencies").then(res => res.json()),
      ])
        .then(([businessData, currenciesData]) => {
          const details = businessData.business || businessData
          setFormData({
            name: details.name || "",
            email: details.email || "",
            phone: details.phone || "",
            website: details.website || "",
            address_line: details.address_line || "",
            city: details.city || "",
            state: details.state || "",
            postal_code: details.postal_code || "",
            country: details.country || "",
            identification_number: details.identification_number || "",
            bank_account: details.bank_account || "",
            currency_code: details.currency_code || "",
          })
          setCurrencies(currenciesData.currencies || currenciesData || [])
        })
        .catch(console.error)
        .finally(() => setFetchingDetails(false))
    }
  }, [open, business])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!business) return

    setLoading(true)
    try {
      const response = await fetch(`/api/businesses/${business.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })

      if (response.ok) {
        toast.success("Business updated", { description: `"${formData.name}" has been updated.` })
        onOpenChange(false)
        onSaved?.()
        router.refresh()
      } else {
        const data = await response.json()
        toast.error("Failed to update business", { description: data.error })
      }
    } catch (error) {
      console.error("Failed to update business:", error)
      toast.error("Failed to update business")
    } finally {
      setLoading(false)
    }
  }

  if (!business) return null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-lg w-full p-0 flex flex-col overflow-hidden">
        <SheetHeader className="px-6 py-5 border-b shrink-0">
          <div className="flex items-center gap-4">
            <div className="flex size-12 items-center justify-center rounded-xl border bg-muted overflow-hidden">
              {business.logo_path ? (
                <img src={business.logo_path} alt="" className="size-full object-cover" />
              ) : (
                <Building2 className="size-6 text-muted-foreground" />
              )}
            </div>
            <div>
              <SheetTitle className="text-lg font-semibold">Edit Business</SheetTitle>
              <SheetDescription className="text-sm text-muted-foreground">
                Update business profile information
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-6 min-h-0">
            {fetchingDetails ? (
              <div className="flex items-center justify-center h-48">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              </div>
            ) : (
              <>
            {/* Basic Information */}
            <section className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Basic Information</h3>
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="name">Business Name *</Label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Business name"
                      className="pl-10"
                      required
                    />
                  </div>
                </div>
              </div>
            </section>

            <Separator />

            {/* Contact Information */}
            <section className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Contact Information</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="email@example.com"
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      id="phone"
                      value={formData.phone}
                      onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="+1 234 567 890"
                      className="pl-10"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="website">Website</Label>
                <div className="relative">
                  <Globe className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    id="website"
                    value={formData.website}
                    onChange={(e) => setFormData(prev => ({ ...prev, website: e.target.value }))}
                    placeholder="https://example.com"
                    className="pl-10"
                  />
                </div>
              </div>
            </section>

            <Separator />

            {/* Address */}
            <section className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Address</h3>
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="address_line">Street Address</Label>
                  <div className="relative">
                    <Home className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      id="address_line"
                      value={formData.address_line}
                      onChange={(e) => setFormData(prev => ({ ...prev, address_line: e.target.value }))}
                      placeholder="123 Main Street"
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="city">City</Label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                      <Input
                        id="city"
                        value={formData.city}
                        onChange={(e) => setFormData(prev => ({ ...prev, city: e.target.value }))}
                        placeholder="City"
                        className="pl-10"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="state">State / Province</Label>
                    <Input
                      id="state"
                      value={formData.state}
                      onChange={(e) => setFormData(prev => ({ ...prev, state: e.target.value }))}
                      placeholder="State"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="postal_code">Postal Code</Label>
                    <Input
                      id="postal_code"
                      value={formData.postal_code}
                      onChange={(e) => setFormData(prev => ({ ...prev, postal_code: e.target.value }))}
                      placeholder="12345"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="country">Country</Label>
                    <div className="relative">
                      <Flag className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                      <Input
                        id="country"
                        value={formData.country}
                        onChange={(e) => setFormData(prev => ({ ...prev, country: e.target.value }))}
                        placeholder="Country"
                        className="pl-10"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <Separator />

            {/* Business Details */}
            <section className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Business Details</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="identification_number">Tax ID / IČO</Label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      id="identification_number"
                      value={formData.identification_number}
                      onChange={(e) => setFormData(prev => ({ ...prev, identification_number: e.target.value }))}
                      placeholder="12345678"
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bank_account">Bank Account</Label>
                  <div className="relative">
                    <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input
                      id="bank_account"
                      value={formData.bank_account}
                      onChange={(e) => setFormData(prev => ({ ...prev, bank_account: e.target.value }))}
                      placeholder="Bank account number"
                      className="pl-10"
                    />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="currency">Currency</Label>
                <Select
                  value={formData.currency_code}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, currency_code: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {currencies.map((currency) => (
                      <SelectItem key={currency.code} value={currency.code}>
                        {currency.code} - {currency.name} ({currency.symbol})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </section>
              </>
            )}
          </div>

          <div className="border-t p-4 flex items-center justify-end gap-3 shrink-0">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || !formData.name.trim()}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
