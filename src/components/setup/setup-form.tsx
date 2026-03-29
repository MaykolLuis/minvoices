"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Building2, Loader2, CheckCircle2, Upload, X, Mail, Phone, Globe, MapPin, ChevronDown, ChevronUp, CreditCard, FileText } from "lucide-react"

const MAX_LOGO_SIZE = 512 * 1024

type SetupData = {
  businessName: string
  email?: string
  phone?: string
  website?: string
  address?: string
  city?: string
  state?: string
  postalCode?: string
  country?: string
  identificationNumber?: string
  bankAccount?: string
  includeCurrencies: boolean
  includeJobTitles: boolean
  includeTaxRates: boolean
  includePaymentMethods: boolean
  includeInvoiceStatuses: boolean
  includeCountries: boolean
  includeTiers: boolean
  includeClientTags: boolean
  includeUnits: boolean
  includeProductCategories: boolean
}

const setupSteps = [
  "Creating your business...",
  "Setting up workspace...",
  "Configuring default data...",
  "Preparing your dashboard...",
  "Almost ready...",
]

export function SetupForm({ userId }: { userId: string }) {
  const router = useRouter()
  const [setupData, setSetupData] = React.useState<SetupData>({
    businessName: "My Business",
    email: "",
    phone: "",
    website: "",
    address: "",
    city: "",
    state: "",
    postalCode: "",
    country: "",
    identificationNumber: "",
    bankAccount: "",
    includeCurrencies: true,
    includeJobTitles: true,
    includeTaxRates: true,
    includePaymentMethods: true,
    includeInvoiceStatuses: true,
    includeCountries: true,
    includeTiers: true,
    includeClientTags: true,
    includeUnits: true,
    includeProductCategories: true,
  })
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [creationStep, setCreationStep] = React.useState(0)
  const [logoFile, setLogoFile] = React.useState<File | null>(null)
  const [logoPreview, setLogoPreview] = React.useState<string | null>(null)
  const [logoError, setLogoError] = React.useState("")
  const [showProfileDetails, setShowProfileDetails] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const handleCheckboxChange = (field: keyof SetupData) => (checked: boolean) => {
    setSetupData(prev => ({ ...prev, [field]: checked }))
  }

  const handleInputChange = (field: keyof SetupData) => (value: string) => {
    setSetupData(prev => ({ ...prev, [field]: value }))
  }

  const handleLogoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (file.size > MAX_LOGO_SIZE) {
      setLogoError("File size must be less than 512KB")
      return
    }

    setLogoFile(file)
    setLogoPreview(URL.createObjectURL(file))
    setLogoError("")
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

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    
    setIsSubmitting(true)
    setCreationStep(0)
    
    // Start the step progression
    const stepInterval = setInterval(() => {
      setCreationStep(prev => {
        if (prev < setupSteps.length - 1) {
          return prev + 1
        }
        return prev
      })
    }, 800)
    
    try {
      console.log("Submitting setup data:", setupData)
      
      const response = await fetch("/api/setup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          ...setupData,
        }),
      })

      if (response.ok) {
        const data = await response.json()

        if (logoFile && data?.business?.id) {
          const formData = new FormData()
          formData.append("logo", logoFile)

          const logoResponse = await fetch(`/api/businesses/${data.business.id}/logo`, {
            method: "POST",
            body: formData,
          })

          if (!logoResponse.ok) {
            const logoErrorResponse = await logoResponse.json().catch(() => ({}))
            console.error("Logo upload failed:", logoErrorResponse)
          }
        }

        // Ensure minimum loading time for better UX
        await new Promise(resolve => setTimeout(resolve, 1500))
        clearInterval(stepInterval)
        router.push("/dashboard")
        router.refresh()
      } else {
        clearInterval(stepInterval)
        const error = await response.json()
        console.error("Setup failed:", error)
        setIsSubmitting(false)
      }
    } catch (error) {
      clearInterval(stepInterval)
      console.error("Setup error:", error)
      setIsSubmitting(false)
    }
  }

  const inputStyles = "bg-white/95 text-slate-900 placeholder:text-slate-500 border border-white/20 shadow-lg focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:border-emerald-400 backdrop-blur-sm"

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Business Configuration */}
      <Card className="bg-white/10 backdrop-blur-md border-white/20 shadow-2xl">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 bg-emerald-500/20 rounded-lg flex items-center justify-center">
              <div className="w-4 h-4 bg-emerald-400 rounded-sm"></div>
            </div>
            <CardTitle className="text-white text-xl font-bold">Business Information</CardTitle>
          </div>
          <CardDescription className="text-slate-200 text-base leading-relaxed">
            Set up your primary business workspace with a custom name
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6 pt-0">
          <div className="space-y-2">
            <Label className="text-white text-base font-semibold flex items-center gap-2">
              <div className="w-1 h-4 bg-emerald-400 rounded-full"></div>
              Business Logo
              <span className="text-xs text-slate-300 font-normal">(optional)</span>
            </Label>
            <div
              className={`border-2 border-dashed rounded-lg p-5 text-center transition-colors cursor-pointer bg-white/5 ${
                logoError ? "border-red-400/70" : "border-white/20 hover:border-emerald-300/60"
              }`}
              onClick={() => fileInputRef.current?.click()}
            >
              {logoPreview ? (
                <div className="flex items-center justify-center gap-4">
                  <img
                    src={logoPreview}
                    alt="Logo preview"
                    className="size-16 rounded-lg object-cover border border-white/20"
                  />
                  <div className="text-left">
                    <p className="text-sm font-medium text-white">{logoFile?.name}</p>
                    <p className="text-xs text-slate-300">
                      {logoFile && (logoFile.size / 1024).toFixed(1)} KB
                    </p>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-auto p-0 text-red-300 hover:text-red-200"
                      onClick={(event) => {
                        event.stopPropagation()
                        removeLogo()
                      }}
                      disabled={isSubmitting}
                    >
                      <X className="size-3 mr-1" />
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <Upload className="size-8 mx-auto text-slate-300 mb-2" />
                  <p className="text-sm font-medium text-white">Select a file or drag and drop here</p>
                  <p className="text-xs text-slate-300">JPG, PNG or SVG, max 512KB</p>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/svg+xml"
                className="hidden"
                onChange={handleLogoChange}
                disabled={isSubmitting}
              />
            </div>
            {logoError && <p className="text-xs text-red-300">{logoError}</p>}
          </div>
          <div className="space-y-3">
            <Label htmlFor="businessName" className="text-white text-base font-semibold flex items-center gap-2">
              <div className="w-1 h-4 bg-emerald-400 rounded-full"></div>
              Business Name
            </Label>
            <Input
              id="businessName"
              name="businessName"
              className={inputStyles}
              placeholder="Enter your business name..."
              value={setupData.businessName}
              onChange={(e) => handleInputChange("businessName")(e.target.value)}
              required
              disabled={isSubmitting}
            />
            <p className="text-sm text-slate-300 leading-relaxed bg-white/5 rounded-lg p-3 border border-white/10">
              This will be the name of your primary business. You can add more businesses later from your dashboard.
            </p>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setShowProfileDetails(!showProfileDetails)}
              className="flex items-center justify-between w-full p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
              disabled={isSubmitting}
            >
              <span className="text-white font-medium flex items-center gap-2">
                <div className="w-1 h-4 bg-emerald-400 rounded-full"></div>
                Add Business Profile Details
                <span className="text-xs text-slate-300 font-normal">(optional)</span>
              </span>
              {showProfileDetails ? (
                <ChevronUp className="size-4 text-slate-300" />
              ) : (
                <ChevronDown className="size-4 text-slate-300" />
              )}
            </button>
            
            {showProfileDetails && (
              <div className="space-y-4 p-4 rounded-lg bg-white/5 border border-white/10">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-white text-sm font-medium flex items-center gap-2">
                      <Mail className="size-4 text-slate-300" />
                      Email
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      className={inputStyles}
                      placeholder="contact@company.com"
                      value={setupData.email || ""}
                      onChange={(e) => handleInputChange("email")(e.target.value)}
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone" className="text-white text-sm font-medium flex items-center gap-2">
                      <Phone className="size-4 text-slate-300" />
                      Phone
                    </Label>
                    <Input
                      id="phone"
                      className={inputStyles}
                      placeholder="+1 (555) 123-4567"
                      value={setupData.phone || ""}
                      onChange={(e) => handleInputChange("phone")(e.target.value)}
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="website" className="text-white text-sm font-medium flex items-center gap-2">
                      <Globe className="size-4 text-slate-300" />
                      Website
                    </Label>
                    <Input
                      id="website"
                      className={inputStyles}
                      placeholder="https://www.company.com"
                      value={setupData.website || ""}
                      onChange={(e) => handleInputChange("website")(e.target.value)}
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="identificationNumber" className="text-white text-sm font-medium flex items-center gap-2">
                      <FileText className="size-4 text-slate-300" />
                      Identification Number (IČO)
                    </Label>
                    <Input
                      id="identificationNumber"
                      className={inputStyles}
                      placeholder="e.g. 12345678"
                      value={setupData.identificationNumber || ""}
                      onChange={(e) => handleInputChange("identificationNumber")(e.target.value)}
                      disabled={isSubmitting}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="bankAccount" className="text-white text-sm font-medium flex items-center gap-2">
                      <CreditCard className="size-4 text-slate-300" />
                      Bank Account
                    </Label>
                    <Input
                      id="bankAccount"
                      className={inputStyles}
                      placeholder="e.g. 1234567890/0100"
                      value={setupData.bankAccount || ""}
                      onChange={(e) => handleInputChange("bankAccount")(e.target.value)}
                      disabled={isSubmitting}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2 sm:col-span-2">
                      <Label htmlFor="address" className="text-white text-sm font-medium flex items-center gap-2">
                        <MapPin className="size-4 text-slate-300" />
                        Street Address
                      </Label>
                      <Input
                        id="address"
                        className={inputStyles}
                        placeholder="123 Business Street"
                        value={setupData.address || ""}
                        onChange={(e) => handleInputChange("address")(e.target.value)}
                        disabled={isSubmitting}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="city" className="text-white text-sm font-medium">City</Label>
                      <Input
                        id="city"
                        className={inputStyles}
                        placeholder="City"
                        value={setupData.city || ""}
                        onChange={(e) => handleInputChange("city")(e.target.value)}
                        disabled={isSubmitting}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="state" className="text-white text-sm font-medium">State / Province</Label>
                      <Input
                        id="state"
                        className={inputStyles}
                        placeholder="State"
                        value={setupData.state || ""}
                        onChange={(e) => handleInputChange("state")(e.target.value)}
                        disabled={isSubmitting}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="postalCode" className="text-white text-sm font-medium">Postal Code</Label>
                      <Input
                        id="postalCode"
                        className={inputStyles}
                        placeholder="12345"
                        value={setupData.postalCode || ""}
                        onChange={(e) => handleInputChange("postalCode")(e.target.value)}
                        disabled={isSubmitting}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="country" className="text-white text-sm font-medium">Country</Label>
                      <Input
                        id="country"
                        className={inputStyles}
                        placeholder="Country"
                        value={setupData.country || ""}
                        onChange={(e) => handleInputChange("country")(e.target.value)}
                        disabled={isSubmitting}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Default Data Options */}
      <Card className="bg-white/10 backdrop-blur-md border-white/20 shadow-2xl">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-8 h-8 bg-blue-500/20 rounded-lg flex items-center justify-center">
              <div className="w-4 h-4 bg-blue-400 rounded-sm"></div>
            </div>
            <CardTitle className="text-white text-xl font-bold">Default Data Setup</CardTitle>
          </div>
          <CardDescription className="text-slate-200 text-base leading-relaxed">
            Choose what default data you'd like to start with. You can always add more later.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-0">
          <div className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10">
            <span className="text-white font-medium">Quick Actions</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const allSelected = setupData.includeCurrencies && 
                                  setupData.includeJobTitles && 
                                  setupData.includeTaxRates && 
                                  setupData.includePaymentMethods && 
                                  setupData.includeInvoiceStatuses && 
                                  setupData.includeCountries && 
                                  setupData.includeTiers && 
                                  setupData.includeClientTags &&
                                  setupData.includeUnits &&
                                  setupData.includeProductCategories
                
                setSetupData(prev => ({
                  ...prev,
                  includeCurrencies: !allSelected,
                  includeJobTitles: !allSelected,
                  includeTaxRates: !allSelected,
                  includePaymentMethods: !allSelected,
                  includeInvoiceStatuses: !allSelected,
                  includeCountries: !allSelected,
                  includeTiers: !allSelected,
                  includeClientTags: !allSelected,
                  includeUnits: !allSelected,
                  includeProductCategories: !allSelected,
                }))
              }}
              disabled={isSubmitting}
              className="bg-white/10 border-white/20 text-white hover:bg-white/20"
            >
              {setupData.includeCurrencies && 
               setupData.includeJobTitles && 
               setupData.includeTaxRates && 
               setupData.includePaymentMethods && 
               setupData.includeInvoiceStatuses && 
               setupData.includeCountries && 
               setupData.includeTiers && 
               setupData.includeClientTags &&
               setupData.includeUnits &&
               setupData.includeProductCategories ? "Unselect All" : "Select All"}
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <Checkbox
                id="includeCurrencies"
                checked={setupData.includeCurrencies}
                onCheckedChange={handleCheckboxChange("includeCurrencies")}
                className="mt-0.5"
                disabled={isSubmitting}
              />
              <div className="space-y-1 leading-none flex-1">
                <Label htmlFor="includeCurrencies" className="text-white font-medium text-sm cursor-pointer">
                  Default Currencies
                </Label>
                <p className="text-xs text-slate-300">
                  CZK, EUR, USD, PLN, GBP
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <Checkbox
                id="includeJobTitles"
                checked={setupData.includeJobTitles}
                onCheckedChange={handleCheckboxChange("includeJobTitles")}
                className="mt-0.5"
                disabled={isSubmitting}
              />
              <div className="space-y-1 leading-none flex-1">
                <Label htmlFor="includeJobTitles" className="text-white font-medium text-sm cursor-pointer">
                  Job Professions
                </Label>
                <p className="text-xs text-slate-300">
                  Owner, Accountant, Manager, Clerk
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <Checkbox
                id="includeTaxRates"
                checked={setupData.includeTaxRates}
                onCheckedChange={handleCheckboxChange("includeTaxRates")}
                className="mt-0.5"
                disabled={isSubmitting}
              />
              <div className="space-y-1 leading-none flex-1">
                <Label htmlFor="includeTaxRates" className="text-white font-medium text-sm cursor-pointer">
                  Tax Rates
                </Label>
                <p className="text-xs text-slate-300">
                  0%, 10%, 20%, 21%, VAT rates
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <Checkbox
                id="includePaymentMethods"
                checked={setupData.includePaymentMethods}
                onCheckedChange={handleCheckboxChange("includePaymentMethods")}
                className="mt-0.5"
                disabled={isSubmitting}
              />
              <div className="space-y-1 leading-none flex-1">
                <Label htmlFor="includePaymentMethods" className="text-white font-medium text-sm cursor-pointer">
                  Payment Methods
                </Label>
                <p className="text-xs text-slate-300">
                  Cash, Card, Bank Transfer, etc.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <Checkbox
                id="includeInvoiceStatuses"
                checked={setupData.includeInvoiceStatuses}
                onCheckedChange={handleCheckboxChange("includeInvoiceStatuses")}
                className="mt-0.5"
                disabled={isSubmitting}
              />
              <div className="space-y-1 leading-none flex-1">
                <Label htmlFor="includeInvoiceStatuses" className="text-white font-medium text-sm cursor-pointer">
                  Invoice Statuses
                </Label>
                <p className="text-xs text-slate-300">
                  Draft, Sent, Paid, Overdue, etc.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <Checkbox
                id="includeCountries"
                checked={setupData.includeCountries}
                onCheckedChange={handleCheckboxChange("includeCountries")}
                className="mt-0.5"
                disabled={isSubmitting}
              />
              <div className="space-y-1 leading-none flex-1">
                <Label htmlFor="includeCountries" className="text-white font-medium text-sm cursor-pointer">
                  Countries
                </Label>
                <p className="text-xs text-slate-300">
                  CZ, SK, PL, DE, AT, HU
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <Checkbox
                id="includeTiers"
                checked={setupData.includeTiers}
                onCheckedChange={handleCheckboxChange("includeTiers")}
                className="mt-0.5"
                disabled={isSubmitting}
              />
              <div className="space-y-1 leading-none flex-1">
                <Label htmlFor="includeTiers" className="text-white font-medium text-sm cursor-pointer">
                  Pricing Tiers
                </Label>
                <p className="text-xs text-slate-300">
                  Standard, Silver, Gold, Wholesale
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <Checkbox
                id="includeClientTags"
                checked={setupData.includeClientTags}
                onCheckedChange={handleCheckboxChange("includeClientTags")}
                className="mt-0.5"
                disabled={isSubmitting}
              />
              <div className="space-y-1 leading-none flex-1">
                <Label htmlFor="includeClientTags" className="text-white font-medium text-sm cursor-pointer">
                  Client Tags
                </Label>
                <p className="text-xs text-slate-300">
                  Pays on time, Late payer, Local, etc.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <Checkbox
                id="includeUnits"
                checked={setupData.includeUnits}
                onCheckedChange={handleCheckboxChange("includeUnits")}
                className="mt-0.5"
                disabled={isSubmitting}
              />
              <div className="space-y-1 leading-none flex-1">
                <Label htmlFor="includeUnits" className="text-white font-medium text-sm cursor-pointer">
                  Units
                </Label>
                <p className="text-xs text-slate-300">
                  Day, Hour, kg, L, m, Package, Pieces, Service
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3 p-3 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition-colors">
              <Checkbox
                id="includeProductCategories"
                checked={setupData.includeProductCategories}
                onCheckedChange={handleCheckboxChange("includeProductCategories")}
                className="mt-0.5"
                disabled={isSubmitting}
              />
              <div className="space-y-1 leading-none flex-1">
                <Label htmlFor="includeProductCategories" className="text-white font-medium text-sm cursor-pointer">
                  Product Categories
                </Label>
                <p className="text-xs text-slate-300">
                  Services, Products, Digital, Fees
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
          <p className="text-emerald-200 text-sm leading-relaxed">
            <strong>Pro tip:</strong> All selected data will be properly associated with your business for complete data isolation and security.
          </p>
        </div>
        <Button
          type="submit"
          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-4 px-6 rounded-lg shadow-lg hover:shadow-xl transform hover:scale-[1.02] transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:shadow-md"
          disabled={isSubmitting}
        >
          <span className="flex items-center justify-center gap-2">
            Complete Setup
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </span>
        </Button>
      </div>

      {/* Loading Dialog */}
      <Dialog open={isSubmitting} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
                <Building2 className="h-5 w-5 text-emerald-600" />
              </div>
              Setting Up Your Workspace
            </DialogTitle>
            <DialogDescription>
              Please wait while we configure everything for you...
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="space-y-3">
              {setupSteps.map((step, index) => (
                <div
                  key={index}
                  className={`flex items-center gap-3 transition-all duration-300 ${
                    index <= creationStep ? "opacity-100" : "opacity-40"
                  }`}
                >
                  {index < creationStep ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                  ) : index === creationStep ? (
                    <Loader2 className="h-5 w-5 text-emerald-500 animate-spin shrink-0" />
                  ) : (
                    <div className="h-5 w-5 rounded-full border-2 border-muted shrink-0" />
                  )}
                  <span className={index <= creationStep ? "text-foreground" : "text-muted-foreground"}>
                    {step}
                  </span>
                </div>
              ))}
            </div>
            <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-500 ease-out"
                style={{ width: `${((creationStep + 1) / setupSteps.length) * 100}%` }}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </form>
  )
}
