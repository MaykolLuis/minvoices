"use client"

import * as React from "react"
import { useRouter, useParams } from "next/navigation"
import { format } from "date-fns"
import {
  Plus,
  Trash2,
  Save,
  Eye,
  EyeOff,
  Loader2,
  ArrowLeft,
  Building2,
  Lock,
  Layers,
} from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ClientSelector } from "@/components/ui/client-selector"
import { CurrencySelector } from "@/components/ui/currency-selector"
import { TierSelector } from "@/components/ui/tier-selector"
import { PaymentMethodSelector } from "@/components/ui/payment-method-selector"
import { ProductPickerDialog, PickedItem } from "@/components/ui/product-picker-dialog"
import { DatePicker } from "@/components/ui/date-picker"
import { toast } from "sonner"
import { getInvoiceLabels, getTranslatedStatus } from "@/lib/invoice-labels"
import { QRCodeSVG } from "qrcode.react"
import { cn } from "@/lib/utils"
import { computeLineAmounts, buildVatBreakdown } from "@/lib/vat"
import { SmartBackButton } from "@/components/ui/smart-back-button"

interface LineItem {
  id: string
  description: string
  quantity: number
  unit_price: number
  total: number
  product_id?: string | null
  item_name?: string | null
  sku_snapshot?: string | null
  unit_label?: string | null
  tax_rate_id?: string | null
  tax_rate_snapshot: number
  tax_amount: number
  discount_amount: number
  line_total: number
  bundle_id?: string | null
}

interface ClientOption {
  id: string
  name: string
  email: string | null
  company_name: string | null
  address_line: string | null
  city: string | null
  postal_code: string | null
  country: string | null
  tier_id?: string | null
}

interface TierOption {
  id: string
  name: string
  discount_percentage: number | null
  description: string | null
  is_default: boolean
}

interface TaxRateOption {
  id: string
  name: string
  rate: number
  description: string | null
}

interface PaymentMethodOption {
  id: string
  name: string
  description: string | null
}

interface InvoiceSettingsData {
  thanks_message: string | null
  footer_text: string | null
  default_payment_method_id: string | null
  invoice_language: string
  show_business_logo: number
  billed_by_source: string
  show_qr_code: number
  signature_path: string | null
}

interface OwnerInfo {
  name: string
  email: string | null
  phone: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string | null
  bank_account: string | null
}

interface CurrencyOption {
  code: string
  name: string
  symbol: string
}

interface StatusOption {
  id: string
  name: string
  color: string
}

interface BusinessInfo {
  id: string
  name: string
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string | null
  phone: string | null
  email: string | null
  logo_path: string | null
  bank_account: string | null
  website: string | null
}

function generateId() {
  return Math.random().toString(36).substring(2, 15)
}

function fmtCurrency(amount: number, symbol: string = "$") {
  return `${symbol}${amount.toFixed(2)}`
}

function fmtDate(date: Date | undefined) {
  if (!date) return "\u2014"
  return format(date, "MMM d, yyyy")
}

export default function EditInvoicePage() {
  const router = useRouter()
  const params = useParams()
  const invoiceId = params.id as string

  const [showPreview, setShowPreview] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(true)
  const [productPickerOpen, setProductPickerOpen] = React.useState(false)
  const [hasStockMovements, setHasStockMovements] = React.useState(false)


  // Data options
  const [clients, setClients] = React.useState<ClientOption[]>([])
  const [currencies, setCurrencies] = React.useState<CurrencyOption[]>([])
  const [statuses, setStatuses] = React.useState<StatusOption[]>([])
  const [tiers, setTiers] = React.useState<TierOption[]>([])
  const [taxRates, setTaxRates] = React.useState<TaxRateOption[]>([])
  const [paymentMethods, setPaymentMethods] = React.useState<PaymentMethodOption[]>([])
  const [invoiceSettings, setInvoiceSettings] = React.useState<InvoiceSettingsData | null>(null)
  const [business, setBusiness] = React.useState<BusinessInfo | null>(null)
  const [owner, setOwner] = React.useState<OwnerInfo | null>(null)

  // Form state
  const [selectedClientId, setSelectedClientId] = React.useState<string>("")
  const [clientName, setClientName] = React.useState("")
  const [clientEmail, setClientEmail] = React.useState("")
  const [clientAddress, setClientAddress] = React.useState("")
  const [invoiceNumber, setInvoiceNumber] = React.useState("")
  const [currencyCode, setCurrencyCode] = React.useState("")
  const [statusId, setStatusId] = React.useState("")
  const [issuedDate, setIssuedDate] = React.useState<Date | undefined>(undefined)
  const [dueDate, setDueDate] = React.useState<Date | undefined>(undefined)
  const [notes, setNotes] = React.useState("")
  const [selectedTaxRateId, setSelectedTaxRateId] = React.useState<string>("")
  const [taxRate, setTaxRate] = React.useState(0)
  const [selectedTierId, setSelectedTierId] = React.useState<string>("")
  const [discount, setDiscount] = React.useState(0)
  const [selectedPaymentMethodId, setSelectedPaymentMethodId] = React.useState<string>("")
  const [items, setItems] = React.useState<LineItem[]>([
    { id: generateId(), description: "", quantity: 1, unit_price: 0, total: 0, tax_rate_snapshot: 0, tax_amount: 0, discount_amount: 0, line_total: 0 },
  ])
  const [bundleComponentsMap, setBundleComponentsMap] = React.useState<Record<string, { product_name: string; quantity: number; product_sku?: string | null; product_price?: number; product_tax_rate?: number | null }[]>>({})
  const [bundleMetaMap, setBundleMetaMap] = React.useState<Record<string, { labor_price: number; labor_tax_rate: number; pricing_mode: string }>>({})

  // Fetch initial data + invoice
  React.useEffect(() => {
    Promise.all([
      fetch("/api/clients?limit=500").then(r => r.json()).catch(() => ({ clients: [] })),
      fetch("/api/currencies").then(r => r.json()).catch(() => []),
      fetch("/api/invoice-status").then(r => r.ok ? r.json() : []).catch(() => []),
      fetch(`/api/invoices/${invoiceId}`).then(r => {
        if (!r.ok) throw new Error("Invoice not found")
        return r.json()
      }),
      fetch("/api/businesses/active").then(r => r.json()).catch(() => ({ activeBusinessId: null })),
      fetch("/api/tiers").then(r => r.json()).catch(() => ({ tiers: [] })),
      fetch("/api/tax-rates").then(r => r.json()).catch(() => []),
      fetch("/api/payment-methods").then(r => r.json()).catch(() => []),
      fetch("/api/invoice-settings").then(r => r.json()).catch(() => ({ settings: null })),
    ]).then(async ([clientsData, currenciesData, statusesData, invoiceData, activeData, tiersData, taxRatesData, pmData, settingsData]) => {
      const clientsList = clientsData.clients || clientsData || []
      setClients(Array.isArray(clientsList) ? clientsList : [])

      const currList = Array.isArray(currenciesData) ? currenciesData : (currenciesData.currencies || [])
      setCurrencies(currList)

      const statusList = Array.isArray(statusesData) ? statusesData : []
      setStatuses(statusList.filter((s: any) => s.is_active))

      // Set tiers
      const tiersList = tiersData.tiers || tiersData || []
      const activeTiers = (Array.isArray(tiersList) ? tiersList : []).filter((t: any) => t.is_active !== 0)
      setTiers(activeTiers)

      // Set tax rates
      const ratesList = Array.isArray(taxRatesData) ? taxRatesData : (taxRatesData.taxRates || [])
      setTaxRates(ratesList)

      // Set payment methods
      const pmList = Array.isArray(pmData) ? pmData : (pmData.paymentMethods || [])
      setPaymentMethods(pmList)

      // Set invoice settings
      if (settingsData?.settings) {
        setInvoiceSettings(settingsData.settings)
      }

      // Populate form with invoice data
      const inv = invoiceData.invoice
      const invItems = invoiceData.items || []

      setInvoiceNumber(inv.invoice_number || "")
      setClientName(inv.client_name || "")
      setClientEmail(inv.client_email || "")
      setCurrencyCode(inv.currency_code || "USD")
      setStatusId(inv.status_id || "")
      if (inv.due_date) setDueDate(new Date(inv.due_date))
      if (inv.created_at) setIssuedDate(new Date(inv.created_at))
      setNotes(inv.notes || "")
      setClientAddress(inv.client_address || "")
      if (inv.payment_method_id) setSelectedPaymentMethodId(inv.payment_method_id)

      // Use stored client_id if available, otherwise fall back to name/email matching (legacy)
      const matchedClient = inv.client_id
        ? (Array.isArray(clientsList) ? clientsList : []).find((c: ClientOption) => c.id === inv.client_id)
        : (Array.isArray(clientsList) ? clientsList : []).find(
            (c: ClientOption) => c.name === inv.client_name || c.email === inv.client_email
          )
      if (matchedClient) {
        setSelectedClientId(matchedClient.id)
        if (matchedClient.tier_id) {
          setSelectedTierId(matchedClient.tier_id)
          const tier = activeTiers.find((t: TierOption) => t.id === matchedClient.tier_id)
          if (tier && tier.discount_percentage) {
            setDiscount(Math.abs(tier.discount_percentage))
          }
        }
      }

      // Load saved tax rate from invoice, or fall back to default
      if (inv.tax_rate_id) {
        const savedRate = ratesList.find((r: any) => r.id === inv.tax_rate_id)
        if (savedRate) {
          setSelectedTaxRateId(savedRate.id)
          setTaxRate(savedRate.rate)
        }
      } else if (inv.tax_rate && inv.tax_rate > 0) {
        // Invoice has a tax_rate value but no tax_rate_id — try to match by rate
        const matchedRate = ratesList.find((r: any) => r.rate === inv.tax_rate)
        if (matchedRate) {
          setSelectedTaxRateId(matchedRate.id)
          setTaxRate(matchedRate.rate)
        } else {
          setTaxRate(inv.tax_rate)
        }
      } else {
        // No saved tax rate — use default
        const defaultRate = ratesList.find((r: any) => r.is_default)
        if (defaultRate) {
          setSelectedTaxRateId(defaultRate.id)
          setTaxRate(defaultRate.rate)
        }
      }

      // Load saved discount from invoice (override tier discount if stored)
      if (inv.discount && inv.discount > 0) {
        setDiscount(inv.discount)
      }

      // Check if stock is currently decreased (locks item editing)
      // Items can be edited once stock is restored (cancelled/refunded)
      if (invoiceData.stockDecreased) {
        setHasStockMovements(true)
      }

      if (invItems.length > 0) {
        setItems(invItems.map((item: any) => ({
          id: item.id || generateId(),
          description: item.description || "",
          quantity: item.quantity || 1,
          unit_price: item.unit_price || 0,
          total: item.total || 0,
          product_id: item.product_id || null,
          item_name: item.item_name || item.description || "",
          sku_snapshot: item.sku_snapshot || null,
          unit_label: item.unit_label || null,
          tax_rate_id: item.tax_rate_id || null,
          tax_rate_snapshot: item.tax_rate_snapshot ?? 0,
          tax_amount: item.tax_amount ?? 0,
          discount_amount: item.discount_amount ?? 0,
          line_total: item.line_total ?? item.total ?? 0,
          bundle_id: item.bundle_id || null,
        })))

        // Fetch bundle components for any bundle line items
        const bundleIds = Array.from(new Set<string>(invItems.filter((i: any) => i.bundle_id).map((i: any) => String(i.bundle_id))))
        if (bundleIds.length > 0) {
          const componentMap: Record<string, { product_name: string; quantity: number; product_sku?: string | null; product_price?: number; product_tax_rate?: number | null }[]> = {}
          const metaMap: Record<string, { labor_price: number; labor_tax_rate: number; pricing_mode: string }> = {}
          await Promise.all(bundleIds.map(async (bid) => {
            try {
              const res = await fetch(`/api/bundles/${bid}`)
              if (res.ok) {
                const { bundle } = await res.json()
                componentMap[bid] = bundle.components.map((c: any) => ({
                  product_name: c.product_name,
                  quantity: c.quantity,
                  product_sku: c.product_sku,
                  product_price: c.product_price,
                  product_tax_rate: c.product_tax_rate ?? null,
                }))
                metaMap[bid] = {
                  labor_price: bundle.labor_price || 0,
                  labor_tax_rate: bundle.tax_rate ?? 0,
                  pricing_mode: bundle.pricing_mode || 'fixed_total',
                }
              }
            } catch {}
          }))
          setBundleComponentsMap(componentMap)
          setBundleMetaMap(metaMap)
        }
      }

      // Fetch business details and owner info
      if (activeData.activeBusinessId) {
        try {
          const [bizRes, meRes] = await Promise.all([
            fetch(`/api/businesses/${activeData.activeBusinessId}`),
            fetch("/api/auth/me"),
          ])
          if (bizRes.ok) {
            const bizData = await bizRes.json()
            setBusiness(bizData.business || bizData)
          }
          if (meRes.ok) {
            const meData = await meRes.json()
            setOwner({
              name: meData.name || "",
              email: meData.email || null,
              phone: meData.phone || null,
              address_line: meData.address_line || null,
              city: meData.city || null,
              state: meData.state || null,
              postal_code: meData.postal_code || null,
              country: meData.country || null,
              bank_account: meData.bank_account || null,
            })
          }
        } catch {}
      }

      setIsLoading(false)
    }).catch(err => {
      console.error("Error loading invoice:", err)
      router.push("/invoices")
    })
  }, [invoiceId, router])

  // Handle client selection from ClientSelector
  const handleClientSelect = (client: ClientOption) => {
    setClientName(client.name)
    setClientEmail(client.email || "")
    const addressParts = [client.address_line, client.city, client.postal_code, client.country].filter(Boolean)
    setClientAddress(addressParts.join(", "))

    // Auto-set tier from client's assigned tier
    if (client.tier_id) {
      setSelectedTierId(client.tier_id)
      const tier = tiers.find(t => t.id === client.tier_id)
      if (tier && tier.discount_percentage) {
        setDiscount(Math.abs(tier.discount_percentage))
      }
    }
  }

  // Handle tier selection
  const handleTierChange = (tierId: string) => {
    setSelectedTierId(tierId)
    const tier = tiers.find(t => t.id === tierId)
    if (tier && tier.discount_percentage) {
      setDiscount(Math.abs(tier.discount_percentage))
    } else {
      setDiscount(0)
    }
  }

  const handleAddNewTier = (newTier: TierOption) => {
    setTiers(prev => [...prev, newTier])
  }

  const handleAddNewClient = (client: ClientOption) => {
    setClients(prev => [...prev, client])
  }

  const handleAddNewCurrency = (currency: CurrencyOption) => {
    setCurrencies(prev => [...prev, currency])
  }

  // Recompute per-line amounts using canonical rules
  const recomputeLine = (item: LineItem): LineItem => {
    const amounts = computeLineAmounts(Number(item.quantity), Number(item.unit_price), item.tax_rate_snapshot, discount)
    return { ...item, ...amounts }
  }

  // Line item handlers
  const updateItem = (id: string, field: keyof LineItem, value: string | number) => {
    setItems(prev => prev.map(item => {
      if (item.id !== id) return item
      const updated = { ...item, [field]: value }
      return recomputeLine(updated)
    }))
  }

  const addItem = () => {
    setProductPickerOpen(true)
  }

  const handleItemPicked = (picked: PickedItem) => {
    const netTotal = picked.quantity * picked.unit_price
    const discountAmt = netTotal * (discount / 100)
    const netAfterDiscount = netTotal - discountAmt
    const taxSnapshot = picked.tax_rate_snapshot ?? 0
    const taxAmt = netAfterDiscount * (taxSnapshot / 100)
    const lineTotal = netAfterDiscount + taxAmt
    setItems(prev => [...prev, {
      id: generateId(),
      description: picked.description,
      quantity: picked.quantity,
      unit_price: picked.unit_price,
      total: netTotal,
      product_id: picked.product_id || null,
      item_name: picked.item_name || picked.description,
      sku_snapshot: picked.sku_snapshot || null,
      unit_label: picked.unit_label || null,
      tax_rate_id: picked.tax_rate_id || null,
      tax_rate_snapshot: taxSnapshot,
      tax_amount: taxAmt,
      discount_amount: discountAmt,
      line_total: lineTotal,
      bundle_id: picked.bundle_id || null,
    }])
    // Store bundle components for popover display
    if (picked.bundle_id && picked._bundleComponents) {
      setBundleComponentsMap(prev => ({ ...prev, [picked.bundle_id!]: picked._bundleComponents! }))
    }
    // Store bundle labor metadata
    if (picked.bundle_id && picked._bundlePricingMode) {
      setBundleMetaMap(prev => ({ ...prev, [picked.bundle_id!]: { labor_price: picked._bundleLaborPrice ?? 0, labor_tax_rate: picked._bundleLaborTaxRate ?? 0, pricing_mode: picked._bundlePricingMode! } }))
    }
  }

  const removeItem = (id: string) => {
    if (items.length <= 1) return
    setItems(prev => prev.filter(item => item.id !== id))
  }

  // Recompute all lines when discount changes (tier-level discount applies to all lines)
  React.useEffect(() => {
    setItems(prev => prev.map(item => recomputeLine(item)))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discount])

  // Calculations — derived from per-line amounts
  const subtotal = items.reduce((sum, item) => sum + item.total, 0)
  const totalDiscount = items.reduce((sum, item) => sum + item.discount_amount, 0)
  const totalTax = items.reduce((sum, item) => sum + item.tax_amount, 0)
  const grandTotal = items.reduce((sum, item) => sum + item.line_total, 0)

  const selectedCurrency = currencies.find(c => c.code === currencyCode)
  const currSymbol = selectedCurrency?.symbol || "$"

  const businessAddress = business
    ? [business.address_line, business.city, business.state, business.postal_code, business.country].filter(Boolean).join(", ")
    : ""

  // Owner address for preview
  const ownerAddress = owner
    ? [owner.address_line, owner.city, owner.state, owner.postal_code, owner.country].filter(Boolean).join(", ")
    : ""

  // Invoice labels based on language setting
  const labels = getInvoiceLabels(invoiceSettings?.invoice_language || "en")

  // Billed-by info based on settings
  const billedByName = invoiceSettings?.billed_by_source === "owner" && owner ? owner.name : (business?.name || "Your Business")
  const billedByEmail = invoiceSettings?.billed_by_source === "owner" && owner ? owner.email : business?.email
  const billedByAddress = invoiceSettings?.billed_by_source === "owner" && owner ? ownerAddress : businessAddress
  const billedByPhone = invoiceSettings?.billed_by_source === "owner" && owner ? owner.phone : business?.phone
  const billedByBankAccount = invoiceSettings?.billed_by_source === "owner" && owner ? owner.bank_account : business?.bank_account
  const showLogo = invoiceSettings?.show_business_logo !== 0
  const showQrCode = invoiceSettings?.show_qr_code !== 0 && !!business?.website

  // Save handler
  const handleSave = async () => {
    setIsSaving(true)
    try {
      const response = await fetch(`/api/invoices/${invoiceId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoice_number: invoiceNumber,
          client_name: clientName || null,
          client_email: clientEmail || null,
          client_id: selectedClientId || null,
          total_amount: grandTotal,
          currency_code: currencyCode,
          status_id: statusId || null,
          due_date: dueDate ? format(dueDate, "yyyy-MM-dd") : null,
          notes: notes || null,
          items: items.filter(i => i.description.trim()),
          payment_method_id: selectedPaymentMethodId || null,
          tax_rate_id: selectedTaxRateId || null,
          tax_rate: 0,
          discount: discount,
          client_address: clientAddress || null,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        if (data.itemsLocked) {
          toast.warning("Invoice Updated", { description: "Header fields were updated successfully. Line items cannot be modified because stock movements have been applied. Change status to Draft first to edit items." })
        } else {
          toast.success("Invoice Updated", { description: "Invoice has been updated successfully." })
        }
        router.push("/invoices")
      } else {
        const err = await response.json()
        toast.error("Error", { description: err.error || "Failed to update invoice" })
      }
    } catch (error) {
      console.error("Error updating invoice:", error)
      toast.error("Error", { description: "Failed to update invoice. Please try again." })
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Platform" }, { label: "Invoices", href: "/invoices" }, { label: "Edit Invoice" }]} />
        <PageLoader message="Loading invoice..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Platform" },
          { label: "Invoices", href: "/invoices" },
          { label: "Edit Invoice" },
        ]}
      />

      <section className="p-6">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between mb-6">
          <div className="flex items-center gap-3">
            <SmartBackButton fallbackHref="/invoices" size="icon" />
            <div>
              <h1 className="text-2xl font-semibold">Edit Invoice</h1>
              <p className="text-sm text-muted-foreground">Update invoice {invoiceNumber}.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setShowPreview(!showPreview)}>
              {showPreview ? <EyeOff className="size-4 mr-2" /> : <Eye className="size-4 mr-2" />}
              {showPreview ? "Hide Preview" : "Show Preview"}
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Save className="size-4 mr-2" />}
              Save Changes
            </Button>
          </div>
        </div>

        {/* Main Content: Form + Preview */}
        <div className={cn("grid gap-6", showPreview ? "lg:grid-cols-2" : "lg:grid-cols-1")}>
          {/* LEFT: Form */}
          <div className="space-y-6">
            {/* Invoice Details */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-base">Invoice Details</CardTitle>
                <CardDescription>Update invoice details.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Client Selection */}
                <ClientSelector
                  clients={clients}
                  value={selectedClientId}
                  onValueChange={setSelectedClientId}
                  onClientSelect={handleClientSelect}
                  onAddNewClient={handleAddNewClient}
                  label="Client"
                  required
                />

                {/* Client Name / Email row */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="clientName">Client Name</Label>
                    <Input id="clientName" value={clientName} onChange={e => setClientName(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="clientEmail">Client Email</Label>
                    <Input id="clientEmail" type="email" value={clientEmail} onChange={e => setClientEmail(e.target.value)} />
                  </div>
                </div>

                {/* Address */}
                <div className="space-y-2">
                  <Label htmlFor="address">Address</Label>
                  <Input id="address" value={clientAddress} onChange={e => setClientAddress(e.target.value)} />
                </div>

                {/* Invoice Number / Currency */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="invoiceNumber">Invoice Number</Label>
                    <Input id="invoiceNumber" value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} />
                  </div>
                  <CurrencySelector
                    currencies={currencies}
                    value={currencyCode}
                    onValueChange={setCurrencyCode}
                    onAddNewCurrency={handleAddNewCurrency}
                    label="Currency"
                    required
                  />
                </div>

                {/* Status */}
                <div className="space-y-2">
                  <Label>Status</Label>
                  <Select value={statusId} onValueChange={setStatusId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      {statuses.map(s => (
                        <SelectItem key={s.id} value={s.id}>
                          <div className="flex items-center gap-2">
                            <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                            {s.name}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Dates */}
                <div className="grid grid-cols-2 gap-4">
                  <DatePicker
                    value={issuedDate}
                    onValueChange={setIssuedDate}
                    label="Issued Date"
                    id="issuedDate"
                  />
                  <DatePicker
                    value={dueDate}
                    onValueChange={setDueDate}
                    label="Due Date"
                    placeholder="Pick due date"
                    id="dueDate"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Product Details / Line Items */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-base">Product Details</CardTitle>
                <CardDescription>Update product details.</CardDescription>
              </CardHeader>
              <CardContent>
                {hasStockMovements && (
                  <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30 p-3 text-sm text-amber-800 dark:text-amber-200 flex items-start gap-2">
                    <Lock className="size-4 mt-0.5 shrink-0" />
                    <span>Line items are locked because stock is currently deducted. Cancel or refund the invoice to restore stock, then you can edit items.</span>
                  </div>
                )}
                <div className="grid grid-cols-[1fr_60px_90px_60px_90px_32px] gap-2 mb-2">
                  <Label className="text-xs text-muted-foreground">Item</Label>
                  <Label className="text-xs text-muted-foreground">QTY</Label>
                  <Label className="text-xs text-muted-foreground">Price</Label>
                  <Label className="text-xs text-muted-foreground">Tax %</Label>
                  <Label className="text-xs text-muted-foreground text-right">Total</Label>
                  <div />
                </div>

                <div className="space-y-2">
                  {items.map((item) => (
                    <React.Fragment key={item.id}>
                      <div className="grid grid-cols-[1fr_60px_90px_60px_90px_32px] gap-2 items-center">
                        <div className="relative flex items-center">
                          {item.bundle_id && (
                            <Popover>
                              <PopoverTrigger asChild>
                                <button type="button" className="absolute left-2 z-10 rounded p-0.5 hover:bg-indigo-100 transition-colors" title="Bundle — click to view components">
                                  <Layers className="size-3.5 text-indigo-500" />
                                </button>
                              </PopoverTrigger>
                              <PopoverContent side="bottom" align="start" className="w-64 p-3">
                                <p className="text-xs font-semibold mb-2">Bundle Components</p>
                                {bundleComponentsMap[item.bundle_id] ? (
                                  <ul className="space-y-1">
                                    {bundleComponentsMap[item.bundle_id].map((c, i) => (
                                      <li key={i} className="text-xs flex items-center gap-1.5">
                                        <span className="font-medium tabular-nums">{c.quantity * item.quantity}×</span>
                                        <span className="truncate">{c.product_name}</span>
                                        {c.product_sku && <span className="text-muted-foreground font-mono text-[10px]">({c.product_sku})</span>}
                                      </li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-xs text-muted-foreground">No component details available.</p>
                                )}
                              </PopoverContent>
                            </Popover>
                          )}
                          <Input placeholder="Item description" value={item.description} onChange={e => updateItem(item.id, "description", e.target.value)} disabled={hasStockMovements} className={item.bundle_id ? "pl-8" : ""} />
                        </div>
                        <Input type="number" min={1} value={item.quantity} onChange={e => updateItem(item.id, "quantity", Number(e.target.value))} className="text-center" disabled={hasStockMovements} />
                        <Input type="number" min={0} step={0.01} value={item.unit_price || ""} placeholder="0.00" onChange={e => updateItem(item.id, "unit_price", Number(e.target.value))} disabled={hasStockMovements} />
                        <Input type="number" min={0} max={100} step={0.1} value={item.tax_rate_snapshot || ""} placeholder="0" onChange={e => updateItem(item.id, "tax_rate_snapshot", Number(e.target.value))} className="text-center" disabled={hasStockMovements} />
                        <Input value={fmtCurrency(item.line_total, currSymbol)} readOnly className="bg-muted/50 text-right" title={`Net: ${fmtCurrency(item.total, currSymbol)}${item.tax_amount > 0 ? ` + Tax: ${fmtCurrency(item.tax_amount, currSymbol)}` : ''}${item.discount_amount > 0 ? ` − Disc: ${fmtCurrency(item.discount_amount, currSymbol)}` : ''}`} />
                        <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-destructive" onClick={() => removeItem(item.id)} disabled={items.length <= 1 || hasStockMovements}>
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                      {/* Bundle component sub-rows (only for components_plus_labor) */}
                      {item.bundle_id && bundleComponentsMap[item.bundle_id] && bundleMetaMap[item.bundle_id]?.pricing_mode === 'components_plus_labor' && (
                        <>
                          {bundleComponentsMap[item.bundle_id].map((comp, ci) => {
                            const scaledQty = comp.quantity * item.quantity
                            const compPrice = comp.product_price ?? 0
                            const compTax = comp.product_tax_rate ?? 0
                            const compSubtotal = compPrice * scaledQty
                            return (
                              <div key={`${item.id}-comp-${ci}`} className="grid grid-cols-[1fr_60px_90px_60px_90px_32px] gap-2 items-center opacity-60">
                                <div className="flex items-center pl-4">
                                  <span className="text-muted-foreground mr-1.5 text-sm">↳</span>
                                  <Input value={comp.product_name} readOnly className="bg-muted/30 text-xs h-8" />
                                </div>
                                <Input value={scaledQty} readOnly className="text-center bg-muted/30 text-xs h-8" />
                                <Input value={compPrice.toFixed(2)} readOnly className="bg-muted/30 text-xs h-8" title="Component unit price (included in bundle price)" />
                                <Input value={compTax > 0 ? compTax : "0"} readOnly className="text-center bg-muted/30 text-xs h-8" title="Component's own tax rate" />
                                <Input value={fmtCurrency(compSubtotal * (1 + compTax / 100), currSymbol)} readOnly className="bg-muted/30 text-right text-xs h-8" title={`Subtotal incl. ${compTax}% tax (included in bundle price)`} />
                                <div className="size-8" />
                              </div>
                            )
                          })}
                          {/* Labor sub-row */}
                          {item.bundle_id && bundleMetaMap[item.bundle_id] && bundleMetaMap[item.bundle_id].pricing_mode === 'components_plus_labor' && bundleMetaMap[item.bundle_id].labor_price > 0 && (
                            <div className="grid grid-cols-[1fr_60px_90px_60px_90px_32px] gap-2 items-center opacity-60">
                              <div className="flex items-center pl-4">
                                <span className="text-muted-foreground mr-1.5 text-sm">↳</span>
                                <Input value="Labor / Markup" readOnly className="bg-amber-50 dark:bg-amber-950/30 text-xs h-8 font-medium" />
                              </div>
                              <Input value={item.quantity} readOnly className="text-center bg-amber-50 dark:bg-amber-950/30 text-xs h-8" />
                              <Input value={bundleMetaMap[item.bundle_id].labor_price.toFixed(2)} readOnly className="bg-amber-50 dark:bg-amber-950/30 text-xs h-8" title="Labor unit price" />
                              <Input value={bundleMetaMap[item.bundle_id].labor_tax_rate > 0 ? bundleMetaMap[item.bundle_id].labor_tax_rate : "0"} readOnly className="text-center bg-amber-50 dark:bg-amber-950/30 text-xs h-8" title="Tax rate applied to labor" />
                              <Input value={fmtCurrency(bundleMetaMap[item.bundle_id].labor_price * item.quantity * (1 + bundleMetaMap[item.bundle_id].labor_tax_rate / 100), currSymbol)} readOnly className="bg-amber-50 dark:bg-amber-950/30 text-right text-xs h-8" title={`Labor subtotal incl. ${bundleMetaMap[item.bundle_id].labor_tax_rate}% tax (included in bundle price)`} />
                              <div className="size-8" />
                            </div>
                          )}
                        </>
                      )}
                    </React.Fragment>
                  ))}
                </div>

                <Button variant="outline" size="sm" className="mt-3" onClick={addItem} disabled={hasStockMovements}>
                  <Plus className="size-4 mr-1" />
                  Add Item
                </Button>

                {/* Discount (Tier) */}
                <Separator className="my-4" />
                <TierSelector
                  tiers={tiers}
                  value={selectedTierId}
                  onValueChange={handleTierChange}
                  onAddNewTier={handleAddNewTier}
                  label="Discount (Tier)"
                  placeholder="Select tier for discount"
                />

                {/* Payment Method */}
                <Separator className="my-4" />
                <PaymentMethodSelector
                  paymentMethods={paymentMethods}
                  value={selectedPaymentMethodId}
                  onValueChange={setSelectedPaymentMethodId}
                  label="Payment Method"
                />
              </CardContent>
            </Card>

            {/* Notes */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-base">Notes</CardTitle>
                <CardDescription>Additional notes for the client.</CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} />
              </CardContent>
            </Card>
          </div>

          {/* RIGHT: Live Preview */}
          {showPreview && (
            <div className="lg:sticky lg:top-6 h-fit">
              <Card className="overflow-hidden relative">
                {/* Status Watermark */}
                {(() => {
                  const currentStatus = statuses.find(s => s.id === statusId)
                  return currentStatus ? (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 overflow-hidden">
                      <span
                        className="text-6xl font-extrabold uppercase tracking-widest opacity-10 -rotate-30 select-none whitespace-nowrap"
                        style={{ color: currentStatus.color || "#6B7280" }}
                      >
                        {getTranslatedStatus(currentStatus.name, invoiceSettings?.invoice_language || "en")}
                      </span>
                    </div>
                  ) : null
                })()}
                <CardContent className="p-8 relative z-0">
                  {/* Invoice Header with Logo & QR */}
                  <div className="flex items-start justify-between mb-6">
                    <div className="flex items-start gap-3">
                      {showLogo && (
                        business?.logo_path ? (
                          <img src={business.logo_path} alt={business.name} className="size-12 rounded-lg object-cover" />
                        ) : (
                          <div className="size-12 rounded-lg bg-muted flex items-center justify-center">
                            <Building2 className="size-6 text-muted-foreground" />
                          </div>
                        )
                      )}
                      <div>
                        <h2 className="text-2xl font-bold">{labels.invoice}</h2>
                        <p className="text-sm text-muted-foreground mt-1">
                          {labels.invoiceNumber}: <span className="font-medium text-foreground">{invoiceNumber || "\u2014"}</span>
                        </p>
                      </div>
                    </div>
                    {showQrCode && business?.website && (
                      <div className="flex flex-col items-center">
                        <QRCodeSVG value={business.website} size={56} />
                        <p className="text-[8px] text-muted-foreground mt-0.5 max-w-[64px] truncate text-center">{business.website.replace(/^https?:\/\//, "")}</p>
                      </div>
                    )}
                  </div>

                  {/* Billed by / Billed to */}
                  <div className="grid grid-cols-2 gap-6 mb-6">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{labels.billedBy}:</p>
                      <p className="text-sm font-medium">{billedByName}</p>
                      {billedByEmail && <p className="text-xs text-muted-foreground">{billedByEmail}</p>}
                      {billedByAddress && <p className="text-xs text-muted-foreground">{billedByAddress}</p>}
                      {billedByPhone && <p className="text-xs text-muted-foreground">{billedByPhone}</p>}
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{labels.billedTo}:</p>
                      <p className="text-sm font-medium">{clientName || "\u2014"}</p>
                      {clientEmail && <p className="text-xs text-muted-foreground">{clientEmail}</p>}
                      {clientAddress && <p className="text-xs text-muted-foreground">{clientAddress}</p>}
                    </div>
                  </div>

                  {/* Dates */}
                  <div className="grid grid-cols-2 gap-6 mb-4">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{labels.dateIssued}:</p>
                      <p className="text-sm font-medium">{fmtDate(issuedDate)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{labels.dueDate}:</p>
                      <p className="text-sm font-medium">{fmtDate(dueDate)}</p>
                    </div>
                  </div>

                  {/* Bank Details & Payment Method */}
                  {(billedByBankAccount || selectedPaymentMethodId) && (
                    <div className="grid grid-cols-2 gap-6 mb-4">
                      {billedByBankAccount && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">{labels.bankDetails}:</p>
                          <p className="text-sm font-medium">{billedByBankAccount}</p>
                        </div>
                      )}
                      {selectedPaymentMethodId && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">{labels.paymentMethod}:</p>
                          <p className="text-sm font-medium">{paymentMethods.find(pm => pm.id === selectedPaymentMethodId)?.name || "\u2014"}</p>
                        </div>
                      )}
                    </div>
                  )}

                  <Separator className="my-4" />

                  {/* Line Items Table */}
                  <table className="inv-items-table w-full mb-4 border-collapse text-sm">
                    <thead>
                      <tr className="text-xs text-muted-foreground font-medium border-b">
                        <th className="text-left py-1.5 pr-2 font-medium">{labels.item}</th>
                        <th className="text-center py-1.5 px-1 font-medium w-[50px]">{labels.qty}</th>
                        <th className="text-right py-1.5 px-1 font-medium w-[85px]">{labels.cost}</th>
                        <th className="text-right py-1.5 px-1 font-medium w-[50px]">{labels.tax}</th>
                        <th className="text-right py-1.5 pl-1 font-medium w-[90px]">{labels.total}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.filter(i => (i.item_name || i.description).trim()).map((item) => (
                        <React.Fragment key={item.id}>
                          <tr className="border-b">
                            <td className="py-1.5 pr-2 truncate max-w-0">{item.item_name || item.description}</td>
                            <td className="py-1.5 px-1 text-center whitespace-nowrap">{item.quantity}</td>
                            <td className="py-1.5 px-1 text-right whitespace-nowrap">{fmtCurrency(item.unit_price, currSymbol)}</td>
                            <td className="py-1.5 px-1 text-right text-muted-foreground whitespace-nowrap">
                              {item.tax_rate_snapshot > 0 ? `${item.tax_rate_snapshot}%` : '—'}
                            </td>
                            <td className="py-1.5 pl-1 text-right font-medium whitespace-nowrap">{fmtCurrency(item.line_total, currSymbol)}</td>
                          </tr>
                          {/* Bundle component sub-rows in preview (only for components_plus_labor) */}
                          {item.bundle_id && bundleComponentsMap[item.bundle_id] && bundleMetaMap[item.bundle_id]?.pricing_mode === 'components_plus_labor' && (
                            <>
                              {bundleComponentsMap[item.bundle_id].map((comp, ci) => (
                                <tr key={`prev-${item.id}-comp-${ci}`} className="text-muted-foreground" style={{ fontSize: '0.7rem' }}>
                                  <td className="py-0.5 pr-2 pl-3">↳ {comp.product_name}</td>
                                  <td className="py-0.5 px-1 text-center">{comp.quantity * item.quantity}</td>
                                  <td className="py-0.5 px-1 text-right">{fmtCurrency(comp.product_price ?? 0, currSymbol)}</td>
                                  <td className="py-0.5 px-1 text-right">{(comp.product_tax_rate ?? 0) > 0 ? `${comp.product_tax_rate}%` : '—'}</td>
                                  <td className="py-0.5 pl-1 text-right">{fmtCurrency((comp.product_price ?? 0) * comp.quantity * item.quantity * (1 + (comp.product_tax_rate ?? 0) / 100), currSymbol)}</td>
                                </tr>
                              ))}
                              {item.bundle_id && bundleMetaMap[item.bundle_id] && bundleMetaMap[item.bundle_id].pricing_mode === 'components_plus_labor' && bundleMetaMap[item.bundle_id].labor_price > 0 && (
                                <tr className="text-muted-foreground" style={{ fontSize: '0.7rem' }}>
                                  <td className="py-0.5 pr-2 pl-3">↳ Labor / Markup</td>
                                  <td className="py-0.5 px-1 text-center">{item.quantity}</td>
                                  <td className="py-0.5 px-1 text-right">{fmtCurrency(bundleMetaMap[item.bundle_id].labor_price, currSymbol)}</td>
                                  <td className="py-0.5 px-1 text-right">{bundleMetaMap[item.bundle_id].labor_tax_rate > 0 ? `${bundleMetaMap[item.bundle_id].labor_tax_rate}%` : '—'}</td>
                                  <td className="py-0.5 pl-1 text-right">{fmtCurrency(bundleMetaMap[item.bundle_id].labor_price * item.quantity * (1 + bundleMetaMap[item.bundle_id].labor_tax_rate / 100), currSymbol)}</td>
                                </tr>
                              )}
                            </>
                          )}
                        </React.Fragment>
                      ))}
                      {items.filter(i => i.description.trim()).length === 0 && (
                        <tr><td colSpan={5} className="text-muted-foreground py-4 text-center">{labels.noItemsYet}</td></tr>
                      )}
                    </tbody>
                  </table>

                  {/* Totals */}
                  <div className="space-y-1.5 ml-auto max-w-[260px] w-full">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{labels.subtotal}</span>
                      <span className="whitespace-nowrap">{fmtCurrency(subtotal, currSymbol)}</span>
                    </div>
                    {totalDiscount > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{labels.discount} ({discount}%)</span>
                        <span className="whitespace-nowrap">-{fmtCurrency(totalDiscount, currSymbol)}</span>
                      </div>
                    )}
                    {/* Per-rate VAT breakdown */}
                    {(() => {
                      const entries = buildVatBreakdown(items)
                      if (entries.length > 0) {
                        return entries.map(({ rate, amount }) => (
                          <div key={rate} className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{labels.tax} {rate}%</span>
                            <span className="whitespace-nowrap">{fmtCurrency(amount, currSymbol)}</span>
                          </div>
                        ))
                      }
                      if (totalTax > 0) {
                        return (
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{labels.tax}</span>
                            <span className="whitespace-nowrap">{fmtCurrency(totalTax, currSymbol)}</span>
                          </div>
                        )
                      }
                      return null
                    })()}
                    <Separator />
                    <div className="flex justify-between font-bold gap-4">
                      <span>{labels.total.toUpperCase()}</span>
                      <span className="whitespace-nowrap">{fmtCurrency(grandTotal, currSymbol)}</span>
                    </div>
                  </div>

                  {/* Notes */}
                  {notes && (
                    <>
                      <Separator className="my-6" />
                      <div>
                        <p className="text-xs text-muted-foreground font-medium mb-1">{labels.note}:</p>
                        <p className="text-sm text-muted-foreground italic">{notes}</p>
                      </div>
                    </>
                  )}

                  {/* Footer Text (terms & conditions) */}
                  {invoiceSettings?.footer_text && (
                    <>
                      <Separator className="my-4" />
                      <p className="text-xs text-muted-foreground whitespace-pre-line">{invoiceSettings.footer_text}</p>
                    </>
                  )}

                  {/* Thanks Message + Signature */}
                  {(invoiceSettings?.thanks_message || invoiceSettings?.signature_path) && (
                    <>
                      <Separator className="mt-6 mb-4" />
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex-1">
                          {invoiceSettings?.thanks_message && (
                            <p className="text-sm font-semibold uppercase tracking-wide">{invoiceSettings.thanks_message}</p>
                          )}
                        </div>
                        {invoiceSettings?.signature_path && (
                          <img src={invoiceSettings.signature_path} alt="Signature" className="max-h-20 object-contain shrink-0" />
                        )}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </section>


      {/* Product Picker Dialog */}
      <ProductPickerDialog
        open={productPickerOpen}
        onOpenChange={setProductPickerOpen}
        onItemSelected={handleItemPicked}
        onItemsSelected={(pickedItems) => {
          pickedItems.forEach(picked => handleItemPicked(picked))
        }}
        currencySymbol={currSymbol}
      />
    </div>
  )
}
