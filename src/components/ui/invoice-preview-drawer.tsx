"use client"

import * as React from "react"
import { Loader2, Pencil, Download, Printer, X } from "lucide-react"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import { InvoicePreview, type InvoicePreviewData } from "@/components/ui/invoice-preview"
import { PageLoader } from "@/components/ui/page-loader"
import { InvoicePdfDialog } from "@/components/ui/invoice-pdf-dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import { buildVatBreakdown } from "@/lib/vat"

interface InvoicePreviewDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoiceId: string | null
  onEdit?: (invoiceId: string) => void
  onDownloadPdf?: (invoiceId: string) => void
  onPrint?: (invoiceId: string) => void
}

export function InvoicePreviewDrawer({
  open,
  onOpenChange,
  invoiceId,
  onEdit,
  onDownloadPdf,
  onPrint,
}: InvoicePreviewDrawerProps) {
  const [isLoading, setIsLoading] = React.useState(false)
  const [previewData, setPreviewData] = React.useState<InvoicePreviewData | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [pdfMode, setPdfMode] = React.useState<"pdf" | "print" | null>(null)
  const [pdfInvoiceId, setPdfInvoiceId] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open || !invoiceId) {
      setPreviewData(null)
      setError(null)
      return
    }

    const fetchInvoice = async () => {
      setIsLoading(true)
      setError(null)

      try {
        // Same fetch pattern as the view invoice page
        const [invoiceData, activeData, settingsData, pmData, currData] = await Promise.all([
          fetch(`/api/invoices/${invoiceId}`).then(r => {
            if (!r.ok) throw new Error("Invoice not found")
            return r.json()
          }),
          fetch("/api/businesses/active").then(r => r.json()).catch(() => ({ activeBusinessId: null })),
          fetch("/api/invoice-settings").then(r => r.json()).catch(() => ({ settings: null })),
          fetch("/api/payment-methods").then(r => r.json()).catch(() => []),
          fetch("/api/currencies").then(r => r.json()).catch(() => []),
        ])

        const invoice = invoiceData.invoice
        const items = invoiceData.items || []
        const invoiceSettings = settingsData?.settings || null
        const paymentMethods = Array.isArray(pmData) ? pmData : (pmData.paymentMethods || [])
        const currencies = Array.isArray(currData) ? currData : (currData.currencies || [])

        let business: any = null
        let owner: any = null

        if (activeData.activeBusinessId) {
          try {
            const [bizRes, meRes] = await Promise.all([
              fetch(`/api/businesses/${activeData.activeBusinessId}`),
              fetch("/api/auth/me"),
            ])
            if (bizRes.ok) {
              const bizData = await bizRes.json()
              business = bizData.business || bizData
            }
            if (meRes.ok) {
              const meData = await meRes.json()
              owner = {
                name: meData.name || "",
                email: meData.email || null,
                phone: meData.phone || null,
                address_line: meData.address_line || null,
                city: meData.city || null,
                state: meData.state || null,
                postal_code: meData.postal_code || null,
                country: meData.country || null,
                bank_account: meData.bank_account || null,
              }
            }
          } catch {}
        }

        // Build addresses from parts (same as view invoice page)
        const buildAddress = (parts: (string | null | undefined)[]) =>
          parts.filter(Boolean).join(", ")

        const businessAddress = business
          ? buildAddress([business.address_line, business.city, business.state, business.postal_code, business.country])
          : ""

        const ownerAddress = owner
          ? buildAddress([owner.address_line, owner.city, owner.state, owner.postal_code, owner.country])
          : ""

        // Billed-by info (same logic as view invoice page)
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

        // Fetch bundle data for bundle line items
        const bundleIds = Array.from(new Set<string>(items.filter((i: any) => i.bundle_id).map((i: any) => String(i.bundle_id))))
        const bdMap: Record<string, { components: any[]; labor_price: number; tax_rate: number; pricing_mode: string }> = {}
        if (bundleIds.length > 0) {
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
        }

        // Compute items and totals from per-line fields
        const computedItems = items.map((item: any) => {
          const bid = item.bundle_id ? String(item.bundle_id) : null
          const bd = bid ? bdMap[bid] : null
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
          ? paymentMethods.find((pm: any) => pm.id === invoice.payment_method_id)?.name || null
          : null

        setPreviewData({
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
        })
      } catch {
        setError("Failed to load invoice preview")
      } finally {
        setIsLoading(false)
      }
    }

    fetchInvoice()
  }, [open, invoiceId])

  return (
    <>
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[85vh]">
        <DrawerHeader className="flex flex-row items-center justify-between pb-2">
          <div>
            <DrawerTitle>
              {previewData ? `Invoice ${previewData.invoiceNumber}` : "Invoice Preview"}
            </DrawerTitle>
            <DrawerDescription>
              {previewData?.clientName
                ? `For ${previewData.clientName}`
                : "Loading invoice details..."}
            </DrawerDescription>
          </div>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon" className="shrink-0">
              <X className="size-4" />
            </Button>
          </DrawerClose>
        </DrawerHeader>

        <ScrollArea className="flex-1 overflow-auto px-4 pb-2">
          {isLoading ? (
            <PageLoader message="Loading preview..." />
          ) : error ? (
            <div className="flex items-center justify-center py-16">
              <p className="text-sm text-muted-foreground">{error}</p>
            </div>
          ) : previewData ? (
            <div className="max-w-2xl mx-auto">
              <InvoicePreview data={previewData} />
            </div>
          ) : null}
        </ScrollArea>

        {previewData && !isLoading && (
          <DrawerFooter className="flex-row justify-end gap-2 border-t pt-3">
            {invoiceId && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (onDownloadPdf) {
                    onOpenChange(false)
                    onDownloadPdf(invoiceId)
                  } else {
                    setPdfInvoiceId(invoiceId)
                    setPdfMode("pdf")
                    onOpenChange(false)
                  }
                }}
              >
                <Download className="size-3.5 mr-1.5" />
                PDF
              </Button>
            )}
            {invoiceId && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (onPrint) {
                    onOpenChange(false)
                    onPrint(invoiceId)
                  } else {
                    setPdfInvoiceId(invoiceId)
                    setPdfMode("print")
                    onOpenChange(false)
                  }
                }}
              >
                <Printer className="size-3.5 mr-1.5" />
                Print
              </Button>
            )}
            {onEdit && invoiceId && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onOpenChange(false)
                  onEdit(invoiceId)
                }}
              >
                <Pencil className="size-3.5 mr-1.5" />
                Edit
              </Button>
            )}
          </DrawerFooter>
        )}
      </DrawerContent>
    </Drawer>

    <InvoicePdfDialog
      open={!!pdfMode}
      onOpenChange={(o) => { if (!o) { setPdfMode(null); setPdfInvoiceId(null) } }}
      invoiceId={pdfInvoiceId}
      mode={pdfMode || "pdf"}
    />
    </>
  )
}
