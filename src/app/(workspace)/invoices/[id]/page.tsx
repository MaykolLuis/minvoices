"use client"

import * as React from "react"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, Pencil, Loader2, Download, Printer, Send, Copy, ArrowRightLeft } from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { InvoicePreview, type InvoicePreviewData } from "@/components/ui/invoice-preview"
import { buildVatBreakdown } from "@/lib/vat"
import { SmartBackButton } from "@/components/ui/smart-back-button"
import { DuplicateInvoiceDialog } from "@/components/ui/duplicate-invoice-dialog"
import { InvoicePdfDialog } from "@/components/ui/invoice-pdf-dialog"
import { StockLocationSelector, type StockSelectionsResult } from "@/components/inventory/stock-location-selector"
import Link from "next/link"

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

interface PaymentMethodOption {
  id: string
  name: string
  description: string | null
}

export default function ViewInvoicePage() {
  const router = useRouter()
  const params = useParams()
  const invoiceId = params.id as string

  const [isLoading, setIsLoading] = React.useState(true)
  const [invoice, setInvoice] = React.useState<any>(null)
  const [items, setItems] = React.useState<any[]>([])
  const [invoiceSettings, setInvoiceSettings] = React.useState<InvoiceSettingsData | null>(null)
  const [business, setBusiness] = React.useState<BusinessInfo | null>(null)
  const [owner, setOwner] = React.useState<OwnerInfo | null>(null)
  const [paymentMethods, setPaymentMethods] = React.useState<PaymentMethodOption[]>([])
  const [currencies, setCurrencies] = React.useState<any[]>([])
  const [duplicateOpen, setDuplicateOpen] = React.useState(false)
  const [pdfDialogOpen, setPdfDialogOpen] = React.useState(false)
  const [pdfDialogMode, setPdfDialogMode] = React.useState<"pdf" | "print">("pdf")
  const [bundleDataMap, setBundleDataMap] = React.useState<Record<string, { components: any[]; labor_price: number; tax_rate: number; pricing_mode: string }>>({})

  // Status change state
  const [invoiceStatuses, setInvoiceStatuses] = React.useState<{ id: string; name: string; color: string }[]>([])
  const [statusDialogOpen, setStatusDialogOpen] = React.useState(false)
  const [selectedNewStatusId, setSelectedNewStatusId] = React.useState("")
  const [isChangingStatus, setIsChangingStatus] = React.useState(false)
  const [restockOnRefund, setRestockOnRefund] = React.useState(false)

  // Stock location selector state
  const [stockSelectorOpen, setStockSelectorOpen] = React.useState(false)
  const [stockSelectorProducts, setStockSelectorProducts] = React.useState<any[]>([])
  const [stockSelectorLoading, setStockSelectorLoading] = React.useState(false)
  const [stockSelectorSubmitting, setStockSelectorSubmitting] = React.useState(false)

  React.useEffect(() => {
    Promise.all([
      fetch(`/api/invoices/${invoiceId}`).then(r => {
        if (!r.ok) throw new Error("Invoice not found")
        return r.json()
      }),
      fetch("/api/businesses/active").then(r => r.json()).catch(() => ({ activeBusinessId: null })),
      fetch("/api/invoice-settings").then(r => r.json()).catch(() => ({ settings: null })),
      fetch("/api/payment-methods").then(r => r.json()).catch(() => []),
      fetch("/api/currencies").then(r => r.json()).catch(() => []),
      fetch("/api/invoice-status").then(r => r.json()).catch(() => []),
    ]).then(async ([invoiceData, activeData, settingsData, pmData, currData, statusData]) => {
      setInvoice(invoiceData.invoice)
      const invItems = invoiceData.items || []
      setItems(invItems)

      if (settingsData?.settings) {
        setInvoiceSettings(settingsData.settings)
      }

      const pmList = Array.isArray(pmData) ? pmData : (pmData.paymentMethods || [])
      setPaymentMethods(pmList)

      const currList = Array.isArray(currData) ? currData : (currData.currencies || [])
      setCurrencies(currList)

      const statusList = Array.isArray(statusData) ? statusData : (statusData.statuses || [])
      setInvoiceStatuses(statusList)

      // Fetch bundle data for any bundle line items
      const bundleIds = Array.from(new Set<string>(invItems.filter((i: any) => i.bundle_id).map((i: any) => String(i.bundle_id))))
      if (bundleIds.length > 0) {
        const bdMap: Record<string, { components: any[]; labor_price: number; tax_rate: number; pricing_mode: string }> = {}
        await Promise.all(bundleIds.map(async (bid) => {
          try {
            const res = await fetch(`/api/bundles/${bid}`)
            if (res.ok) {
              const { bundle } = await res.json()
              bdMap[bid] = {
                components: (bundle.components || []).map((c: any) => ({
                  product_name: c.product_name,
                  quantity: c.quantity,
                  product_price: c.product_price,
                  product_tax_rate: c.product_tax_rate ?? null,
                })),
                labor_price: bundle.labor_price || 0,
                tax_rate: bundle.tax_rate ?? 0,
                pricing_mode: bundle.pricing_mode || 'fixed_total',
              }
            }
          } catch {}
        }))
        setBundleDataMap(bdMap)
      }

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

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Platform", href: "/dashboard" },
            { label: "Invoices", href: "/invoices" },
            { label: "View Invoice" },
          ]}
        />
        <PageLoader message="Loading invoice..." />
      </div>
    )
  }

  if (!invoice) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Platform", href: "/dashboard" },
            { label: "Invoices", href: "/invoices" },
            { label: "Not Found" },
          ]}
        />
        <div className="flex items-center justify-center py-20">
          <p className="text-muted-foreground">Invoice not found.</p>
        </div>
      </div>
    )
  }

  // Compute billed-by info
  const buildAddress = (parts: (string | null | undefined)[]) =>
    parts.filter(Boolean).join(", ")

  const businessAddress = business
    ? buildAddress([business.address_line, business.city, business.state, business.postal_code, business.country])
    : ""

  const ownerAddress = owner
    ? buildAddress([owner.address_line, owner.city, owner.state, owner.postal_code, owner.country])
    : ""

  const billedByName = invoiceSettings?.billed_by_source === "owner" && owner ? owner.name : (business?.name || "Your Business")
  const billedByEmail = invoiceSettings?.billed_by_source === "owner" && owner ? owner.email : business?.email
  const billedByAddress = invoiceSettings?.billed_by_source === "owner" && owner ? ownerAddress : businessAddress
  const billedByPhone = invoiceSettings?.billed_by_source === "owner" && owner ? owner.phone : business?.phone
  const billedByBankAccount = invoiceSettings?.billed_by_source === "owner" && owner ? owner.bank_account : business?.bank_account
  const showLogo = invoiceSettings?.show_business_logo !== 0
  const showQrCode = invoiceSettings?.show_qr_code !== 0 && !!business?.website

  // Currency symbol
  const curr = currencies.find((c: any) => c.code === invoice.currency_code)
  const currSymbol = curr?.symbol || "$"

  // Compute totals from per-line item fields
  const computedItems = items.map((item: any) => {
    const bid = item.bundle_id ? String(item.bundle_id) : null
    const bd = bid ? bundleDataMap[bid] : null
    return {
      id: item.id,
      description: item.description || "",
      item_name: item.item_name || item.description || "",
      unit_label: item.unit_label || null,
      quantity: item.quantity || 1,
      unit_price: item.unit_price || 0,
      total: item.total || 0,
      tax_rate_snapshot: item.tax_rate_snapshot ?? 0,
      tax_amount: item.tax_amount ?? 0,
      discount_amount: item.discount_amount ?? 0,
      line_total: item.line_total ?? item.total ?? 0,
      bundle_id: bid,
      _bundleComponents: bd?.components,
      _bundleLaborPrice: bd?.pricing_mode === 'components_plus_labor' ? bd.labor_price : undefined,
      _bundleLaborTaxRate: bd?.pricing_mode === 'components_plus_labor' ? bd.tax_rate : undefined,
      _bundlePricingMode: bd?.pricing_mode,
    }
  })

  const subtotal = computedItems.reduce((sum: number, item: any) => sum + item.total, 0)
  const discountTotal = computedItems.reduce((sum: number, item: any) => sum + (item.discount_amount || 0), 0)
  const taxTotal = computedItems.reduce((sum: number, item: any) => sum + (item.tax_amount || 0), 0)
  const grandTotal = computedItems.reduce((sum: number, item: any) => sum + (item.line_total || 0), 0)
  const discountPercent = invoice.discount || 0

  // Build VAT breakdown by rate
  const vatBreakdown = buildVatBreakdown(computedItems)

  // Payment method name
  const paymentMethodName = invoice.payment_method_id
    ? paymentMethods.find(pm => pm.id === invoice.payment_method_id)?.name || null
    : null

  const previewData: InvoicePreviewData = {
    invoiceNumber: invoice.invoice_number,
    clientName: invoice.client_name || "",
    clientEmail: invoice.client_email || "",
    clientAddress: invoice.client_address || "",
    issuedDate: invoice.created_at,
    dueDate: invoice.due_date,
    notes: invoice.notes || "",
    items: computedItems,
    currencySymbol: currSymbol,
    subtotal,
    discountTotal,
    taxTotal,
    grandTotal,
    discountPercent: discountPercent > 0 ? discountPercent : undefined,
    vatBreakdown: vatBreakdown.length > 0 ? vatBreakdown : undefined,
    paymentMethodName,
    billedByName,
    billedByEmail: billedByEmail || null,
    billedByAddress: billedByAddress || null,
    billedByPhone: billedByPhone || null,
    billedByBankAccount: billedByBankAccount || null,
    showLogo,
    logoPath: business?.logo_path || null,
    businessName: business?.name || "Business",
    showQrCode,
    businessWebsite: business?.website || null,
    thanksMessage: invoiceSettings?.thanks_message || null,
    footerText: invoiceSettings?.footer_text || null,
    language: invoiceSettings?.invoice_language || "en",
    signaturePath: invoiceSettings?.signature_path || null,
    statusName: invoice.status_name || null,
    statusColor: invoice.status_color || null,
  }

  const openStatusDialog = () => {
    setSelectedNewStatusId(invoice.status_id || "")
    setRestockOnRefund(false)
    setStatusDialogOpen(true)
  }

  const confirmChangeStatus = async () => {
    if (!selectedNewStatusId) return

    // Check if the new status is a stock-decrease status ("Sent")
    const selectedStatus = invoiceStatuses.find(s => s.id === selectedNewStatusId)
    const isStockDecrease = selectedStatus && selectedStatus.name.toLowerCase().trim() === "sent"

    if (isStockDecrease) {
      // Fetch stock location options to check if user needs to select locations
      setStockSelectorLoading(true)
      setStatusDialogOpen(false)
      try {
        const res = await fetch(`/api/invoices/${invoiceId}/stock-locations`)
        if (res.ok) {
          const data = await res.json()
          if (data.products && data.products.length > 0 && data.needsSelection) {
            // Show the stock location selector dialog
            setStockSelectorProducts(data.products)
            setStockSelectorLoading(false)
            setStockSelectorOpen(true)
            return
          }
          // No selection needed — auto-use suggested locations
          const autoSelections: Record<string, string> = {}
          for (const p of (data.products || [])) {
            if (p.suggested_location_id) autoSelections[p.product_id] = p.suggested_location_id
          }
          await executeStatusChange(Object.keys(autoSelections).length > 0 ? autoSelections : undefined)
          return
        }
      } catch (error) {
        console.error("Error fetching stock locations:", error)
      } finally {
        setStockSelectorLoading(false)
      }
    }

    // Non-stock or fallback: proceed directly
    await executeStatusChange()
  }

  const handleStockSelectorConfirm = async (selections: StockSelectionsResult) => {
    setStockSelectorSubmitting(true)
    await executeStatusChange(selections)
    setStockSelectorSubmitting(false)
    setStockSelectorOpen(false)
  }

  const executeStatusChange = async (stockSelections?: StockSelectionsResult) => {
    setIsChangingStatus(true)
    try {
      const payload: any = { status_id: selectedNewStatusId }
      if (restockOnRefund) payload.restock = true
      if (stockSelections) payload.stockSelections = stockSelections

      const res = await fetch(`/api/invoices/${invoiceId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (res.ok) {
        const data = await res.json()
        // Update local invoice state with new status
        setInvoice((prev: any) => ({
          ...prev,
          status_id: data.invoice?.status_id || selectedNewStatusId,
          status_name: data.invoice?.status_name || invoiceStatuses.find(s => s.id === selectedNewStatusId)?.name,
          status_color: data.invoice?.status_color || invoiceStatuses.find(s => s.id === selectedNewStatusId)?.color,
        }))
        const newStatusName = invoiceStatuses.find(s => s.id === selectedNewStatusId)?.name || "Updated"
        if (data.stockChanges?.length > 0) {
          const lines = data.stockChanges.map(
            (sc: any) => `${sc.direction === "decreased" ? "📉" : "📈"} ${sc.product_name}: ${sc.direction === "decreased" ? "-" : "+"}${sc.quantity}${sc.location_name ? ` (${sc.location_name})` : ""}`
          ).join("\n")
          toast.success(`Status: ${newStatusName}`, { description: `Invoice ${invoice.invoice_number} updated.\n${lines}` })
        } else {
          toast.success("Status Updated", { description: `Invoice ${invoice.invoice_number} is now "${newStatusName}".` })
        }
      } else {
        const err = await res.json()
        toast.error("Error", { description: err.error || "Failed to update status" })
      }
    } catch (error) {
      console.error("Error changing status:", error)
      toast.error("Error", { description: "Failed to update status." })
    } finally {
      setIsChangingStatus(false)
      setStatusDialogOpen(false)
      setRestockOnRefund(false)
    }
  }

  const handleDuplicate = async () => {
    try {
      const createRes = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoice_number: `${invoice.invoice_number}-COPY`,
          client_name: invoice.client_name,
          client_email: invoice.client_email,
          client_address: invoice.client_address,
          total_amount: invoice.total_amount,
          currency_code: invoice.currency_code,
          status_id: invoice.status_id,
          due_date: invoice.due_date,
          notes: invoice.notes,
          payment_method_id: invoice.payment_method_id,
          tax_rate_id: invoice.tax_rate_id,
          tax_rate: invoice.tax_rate,
          discount: invoice.discount,
          items: items.map((item: any) => ({
            description: item.description,
            quantity: item.quantity,
            unit_price: item.unit_price,
            total: item.total,
          })),
        }),
      })
      if (createRes.ok) {
        router.push("/invoices")
      }
    } catch (error) {
      console.error("Error duplicating invoice:", error)
    }
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Platform", href: "/dashboard" },
          { label: "Invoices", href: "/invoices" },
          { label: invoice.invoice_number },
        ]}
      />

      <section className="p-6">
        {/* Action bar */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <SmartBackButton fallbackHref="/invoices" label="Back" variant="outline" />
            {invoice.status_name && (
              <Badge
                variant="outline"
                style={{
                  borderColor: invoice.status_color || "#6B7280",
                  color: invoice.status_color || "#6B7280",
                }}
              >
                {invoice.status_name}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setDuplicateOpen(true)}>
              <Copy className="mr-2 size-4" />
              Duplicate
            </Button>
            <Button variant="outline" size="sm" onClick={openStatusDialog}>
              <ArrowRightLeft className="mr-2 size-4" />
              Change Status
            </Button>
            <Button variant="outline" size="sm" onClick={() => { setPdfDialogMode("print"); setPdfDialogOpen(true) }}>
              <Printer className="mr-2 size-4" />
              Print
            </Button>
            <Button variant="outline" size="sm" onClick={() => { setPdfDialogMode("pdf"); setPdfDialogOpen(true) }}>
              <Download className="mr-2 size-4" />
              PDF
            </Button>
            <Button variant="outline" size="sm" onClick={() => alert(`Send to ${invoice.client_email || "client"} — will be implemented soon.`)}>
              <Send className="mr-2 size-4" />
              Send
            </Button>
            <Button size="sm" asChild>
              <Link href={`/invoices/${invoiceId}/edit`}>
                <Pencil className="mr-2 size-4" />
                Edit
              </Link>
            </Button>
          </div>
        </div>

        {/* Invoice Preview */}
        <div className="max-w-2xl mx-auto">
          <InvoicePreview data={previewData} />
        </div>
      </section>

      <DuplicateInvoiceDialog
        open={duplicateOpen}
        onOpenChange={setDuplicateOpen}
        invoiceNumber={invoice.invoice_number}
        onConfirm={handleDuplicate}
      />

      <InvoicePdfDialog
        open={pdfDialogOpen}
        onOpenChange={setPdfDialogOpen}
        invoiceId={invoiceId}
        mode={pdfDialogMode}
      />

      {/* Change Status Dialog */}
      <AlertDialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change Invoice Status</AlertDialogTitle>
            <AlertDialogDescription>
              Select a new status for invoice <span className="font-medium">{invoice.invoice_number}</span>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4 space-y-4">
            <Select value={selectedNewStatusId} onValueChange={(val) => { setSelectedNewStatusId(val); setRestockOnRefund(false) }}>
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {invoiceStatuses.map(status => (
                  <SelectItem key={status.id} value={status.id}>
                    <div className="flex items-center gap-2">
                      <div className="size-2 rounded-full" style={{ backgroundColor: status.color }} />
                      {status.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(() => {
              const selectedStatus = invoiceStatuses.find(s => s.id === selectedNewStatusId)
              if (selectedStatus && selectedStatus.name.toLowerCase() === "refunded") {
                return (
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="restock-checkbox-detail"
                      checked={restockOnRefund}
                      onCheckedChange={(checked) => setRestockOnRefund(!!checked)}
                    />
                    <Label htmlFor="restock-checkbox-detail" className="text-sm cursor-pointer">
                      Restock items back to inventory
                    </Label>
                  </div>
                )
              }
              return null
            })()}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="px-4"
              onClick={confirmChangeStatus}
              disabled={isChangingStatus || !selectedNewStatusId || selectedNewStatusId === invoice.status_id}
            >
              {isChangingStatus ? "Updating..." : "Update Status"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Stock Location Selector for Send */}
      <StockLocationSelector
        open={stockSelectorOpen}
        onOpenChange={(open) => {
          setStockSelectorOpen(open)
          if (!open) setStockSelectorProducts([])
        }}
        invoiceNumber={invoice.invoice_number}
        products={stockSelectorProducts}
        isLoading={stockSelectorLoading}
        isSubmitting={stockSelectorSubmitting}
        onConfirm={handleStockSelectorConfirm}
      />

    </div>
  )
}
