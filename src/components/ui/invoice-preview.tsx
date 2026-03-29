"use client"

import * as React from "react"
import { format } from "date-fns"
import { Building2 } from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { Card, CardContent } from "@/components/ui/card"
import { getInvoiceLabels, getTranslatedStatus, getTranslatedUnit } from "@/lib/invoice-labels"
import { QRCodeSVG } from "qrcode.react"

export interface InvoicePreviewItem {
  id: string
  description: string
  item_name?: string | null
  unit_label?: string | null
  quantity: number
  unit_price: number
  total: number
  tax_rate_snapshot?: number
  tax_amount?: number
  discount_amount?: number
  line_total?: number
  bundle_id?: string | null
  _bundleComponents?: { product_name: string; quantity: number; product_price?: number; product_tax_rate?: number | null }[]
  _bundleLaborPrice?: number
  _bundleLaborTaxRate?: number
  _bundlePricingMode?: string
}

function item_name_or_desc(item: InvoicePreviewItem): string {
  return item.item_name || item.description || ""
}

export interface VatBreakdownEntry {
  rate: number
  amount: number
}

export interface InvoicePreviewData {
  invoiceNumber: string
  clientName: string
  clientEmail: string
  clientAddress: string
  issuedDate: Date | string | undefined
  dueDate: Date | string | undefined
  notes: string
  items: InvoicePreviewItem[]
  currencySymbol: string
  subtotal: number
  discountTotal: number
  taxTotal: number
  grandTotal: number
  discountPercent?: number
  vatBreakdown?: VatBreakdownEntry[]
  paymentMethodName: string | null
  billedByName: string
  billedByEmail: string | null
  billedByAddress: string | null
  billedByPhone: string | null
  billedByBankAccount: string | null
  showLogo: boolean
  logoPath: string | null
  businessName: string
  showQrCode: boolean
  businessWebsite: string | null
  thanksMessage: string | null
  footerText: string | null
  language: string
  signaturePath?: string | null
  statusName?: string | null
  statusColor?: string | null
}

function fmtCurrency(amount: number, symbol: string = "$") {
  return `${symbol}\u2009${amount.toFixed(2)}`
}

function fmtDate(date: Date | string | undefined) {
  if (!date) return "—"
  const d = typeof date === "string" ? new Date(date) : date
  return format(d, "MMM d, yyyy")
}

export function InvoicePreview({ data }: { data: InvoicePreviewData }) {
  const labels = getInvoiceLabels(data.language || "en")

  return (
    <Card className="overflow-hidden relative flex flex-col min-h-[1040px]">
      {/* Status Watermark */}
      {data.statusName && (
        <div className="inv-watermark absolute inset-0 flex items-center justify-center pointer-events-none z-10 overflow-hidden">
          <span
            className="text-6xl font-extrabold uppercase tracking-widest opacity-10 -rotate-30 select-none whitespace-nowrap"
            style={{ color: data.statusColor || "#6B7280" }}
          >
            {getTranslatedStatus(data.statusName, data.language)}
          </span>
        </div>
      )}
      <CardContent className="p-8 relative z-0 flex-1 flex flex-col">
        {/*
          ─── Single flat table for repeating header on every printed page ───
          thead row 1: full invoice header (logo, billed by/to, dates, etc.) — colSpan=5
          thead row 2: column headers (Item, Qty, Cost, Tax, Total)
          tbody: one <tr> per item row + final <tr> with totals/notes/footer
          Browser repeats <thead> on every printed page automatically.
        */}
        <table className="inv-repeat-table w-full border-collapse text-sm">
          <thead>
            {/* Row 1: Full invoice header spanning all columns */}
            <tr>
              <th colSpan={5} className="p-0 text-left font-normal">
                <div className="inv-page-header">
                  {/* Invoice Header with Logo & QR */}
                  <div className="flex items-start justify-between mb-6">
                    <div className="flex items-start gap-3">
                      {data.showLogo && (
                        data.logoPath ? (
                          <img
                            src={data.logoPath}
                            alt={data.businessName}
                            className="size-12 rounded-lg object-cover"
                          />
                        ) : (
                          <div className="size-12 rounded-lg bg-muted flex items-center justify-center">
                            <Building2 className="size-6 text-muted-foreground" />
                          </div>
                        )
                      )}
                      <div>
                        <h2 className="text-2xl font-bold">{labels.invoice}</h2>
                        <p className="text-sm text-muted-foreground mt-1">
                          {labels.invoiceNumber}: <span className="font-medium text-foreground">{data.invoiceNumber || "—"}</span>
                        </p>
                      </div>
                    </div>
                    {data.showQrCode && data.businessWebsite && (
                      <div className="flex flex-col items-center">
                        <QRCodeSVG value={data.businessWebsite} size={56} />
                        <p className="text-[8px] text-muted-foreground mt-0.5 max-w-[64px] truncate text-center">{data.businessWebsite.replace(/^https?:\/\//, "")}</p>
                      </div>
                    )}
                  </div>

                  {/* Billed by / Billed to */}
                  <div className="grid grid-cols-2 gap-6 mb-6">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{labels.billedBy}:</p>
                      <p className="text-sm font-medium">{data.billedByName}</p>
                      {data.billedByEmail && <p className="text-xs text-muted-foreground">{data.billedByEmail}</p>}
                      {data.billedByAddress && <p className="text-xs text-muted-foreground">{data.billedByAddress}</p>}
                      {data.billedByPhone && <p className="text-xs text-muted-foreground">{data.billedByPhone}</p>}
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{labels.billedTo}:</p>
                      <p className="text-sm font-medium">{data.clientName || "—"}</p>
                      {data.clientEmail && <p className="text-xs text-muted-foreground">{data.clientEmail}</p>}
                      {data.clientAddress && <p className="text-xs text-muted-foreground">{data.clientAddress}</p>}
                    </div>
                  </div>

                  {/* Dates */}
                  <div className="grid grid-cols-2 gap-6 mb-4">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{labels.dateIssued}:</p>
                      <p className="text-sm font-medium">{fmtDate(data.issuedDate)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{labels.dueDate}:</p>
                      <p className="text-sm font-medium">{fmtDate(data.dueDate)}</p>
                    </div>
                  </div>

                  {/* Bank Details & Payment Method */}
                  {(data.billedByBankAccount || data.paymentMethodName) && (
                    <div className="grid grid-cols-2 gap-6 mb-4">
                      {data.billedByBankAccount && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">{labels.bankDetails}:</p>
                          <p className="text-sm font-medium">{data.billedByBankAccount}</p>
                        </div>
                      )}
                      {data.paymentMethodName && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">{labels.paymentMethod}:</p>
                          <p className="text-sm font-medium">{data.paymentMethodName}</p>
                        </div>
                      )}
                    </div>
                  )}

                  <Separator className="my-4" />
                </div>
              </th>
            </tr>
            {/* Row 2: Column headers */}
            <tr className="text-xs text-muted-foreground font-medium border-b">
              <th className="text-left py-1.5 pr-2 font-medium">{labels.item}</th>
              <th className="text-center py-1.5 px-1 font-medium w-[50px]">{labels.qty}</th>
              <th className="text-right py-1.5 px-1 font-medium w-[85px]">{labels.cost}</th>
              <th className="text-right py-1.5 px-1 font-medium w-[50px]">{labels.tax}</th>
              <th className="text-right py-1.5 pl-1 font-medium w-[90px]">{labels.total}</th>
            </tr>
          </thead>

          <tbody>
            {/* ─── Item rows ─── */}
            {data.items.filter(i => (item_name_or_desc(i)).trim()).map((item) => (
              <React.Fragment key={item.id}>
                <tr className="border-b">
                  <td className="py-1.5 pr-2 truncate max-w-0">{item_name_or_desc(item)}</td>
                  <td className="py-1.5 px-1 text-center whitespace-nowrap">{item.quantity}{item.unit_label && item.unit_label !== '-' ? ` ${getTranslatedUnit(item.unit_label, data.language)}` : ''}</td>
                  <td className="py-1.5 px-1 text-right whitespace-nowrap">{fmtCurrency(item.unit_price, data.currencySymbol)}</td>
                  <td className="py-1.5 px-1 text-right text-muted-foreground whitespace-nowrap">
                    {(item.tax_rate_snapshot ?? 0) > 0 ? `${item.tax_rate_snapshot}%` : '—'}
                  </td>
                  <td className="py-1.5 pl-1 text-right font-medium whitespace-nowrap">{fmtCurrency(item.line_total ?? item.total, data.currencySymbol)}</td>
                </tr>
                {/* Bundle component sub-rows (only for components_plus_labor) */}
                {item._bundleComponents && item._bundleComponents.length > 0 && item._bundlePricingMode === 'components_plus_labor' && (
                  <>
                    {item._bundleComponents.map((comp, ci) => (
                      <tr key={`${item.id}-comp-${ci}`} className="text-muted-foreground" style={{ fontSize: '0.7rem' }}>
                        <td className="py-0.5 pr-2 pl-3">↳ {comp.product_name}</td>
                        <td className="py-0.5 px-1 text-center">{comp.quantity * item.quantity}</td>
                        <td className="py-0.5 px-1 text-right">{fmtCurrency(comp.product_price ?? 0, data.currencySymbol)}</td>
                        <td className="py-0.5 px-1 text-right">{(comp.product_tax_rate ?? 0) > 0 ? `${comp.product_tax_rate}%` : '—'}</td>
                        <td className="py-0.5 pl-1 text-right">{fmtCurrency((comp.product_price ?? 0) * comp.quantity * item.quantity * (1 + (comp.product_tax_rate ?? 0) / 100), data.currencySymbol)}</td>
                      </tr>
                    ))}
                    {(item._bundleLaborPrice ?? 0) > 0 && (
                      <tr className="text-muted-foreground" style={{ fontSize: '0.7rem' }}>
                        <td className="py-0.5 pr-2 pl-3">↳ Labor / Markup</td>
                        <td className="py-0.5 px-1 text-center">{item.quantity}</td>
                        <td className="py-0.5 px-1 text-right">{fmtCurrency(item._bundleLaborPrice!, data.currencySymbol)}</td>
                        <td className="py-0.5 px-1 text-right">{(item._bundleLaborTaxRate ?? 0) > 0 ? `${item._bundleLaborTaxRate}%` : '—'}</td>
                        <td className="py-0.5 pl-1 text-right">{fmtCurrency(item._bundleLaborPrice! * item.quantity * (1 + (item._bundleLaborTaxRate ?? 0) / 100), data.currencySymbol)}</td>
                      </tr>
                    )}
                  </>
                )}
              </React.Fragment>
            ))}
            {data.items.filter(i => item_name_or_desc(i).trim()).length === 0 && (
              <tr><td colSpan={5} className="text-muted-foreground py-4 text-center">{labels.noItemsYet}</td></tr>
            )}

            {/* ─── Final row: Totals + Notes + Footer ─── */}
            <tr>
              <td colSpan={5} className="p-0 pt-4">
                {/* Totals */}
                <div className="inv-totals space-y-1.5 ml-auto max-w-[260px] w-full">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{labels.subtotal}</span>
                    <span className="whitespace-nowrap">{fmtCurrency(data.subtotal, data.currencySymbol)}</span>
                  </div>
                  {data.discountTotal > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{labels.discount}{data.discountPercent ? ` (${data.discountPercent}%)` : ''}</span>
                      <span className="whitespace-nowrap">-{fmtCurrency(data.discountTotal, data.currencySymbol)}</span>
                    </div>
                  )}
                  {data.vatBreakdown && data.vatBreakdown.length > 0 ? (
                    data.vatBreakdown.map((vat) => (
                      <div key={vat.rate} className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{labels.tax} {vat.rate}%</span>
                        <span className="whitespace-nowrap">{fmtCurrency(vat.amount, data.currencySymbol)}</span>
                      </div>
                    ))
                  ) : data.taxTotal > 0 ? (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{labels.tax}</span>
                      <span className="whitespace-nowrap">{fmtCurrency(data.taxTotal, data.currencySymbol)}</span>
                    </div>
                  ) : null}
                  <Separator />
                  <div className="flex justify-between font-bold gap-4">
                    <span>{labels.total.toUpperCase()}</span>
                    <span className="whitespace-nowrap">{fmtCurrency(data.grandTotal, data.currencySymbol)}</span>
                  </div>
                </div>

                {/* Notes */}
                {data.notes && (
                  <div className="inv-notes">
                    <Separator className="my-6" />
                    <div>
                      <p className="text-xs text-muted-foreground font-medium mb-1">{labels.note}:</p>
                      <p className="text-sm text-muted-foreground italic">{data.notes}</p>
                    </div>
                  </div>
                )}

                {/* Footer */}
                <div className="inv-footer" style={{ marginTop: 16 }}>
                  {data.footerText && (
                    <>
                      <Separator className="my-4" />
                      <p className="text-xs text-muted-foreground whitespace-pre-line">{data.footerText}</p>
                    </>
                  )}

                  {(data.thanksMessage || data.signaturePath) && (
                    <>
                      <Separator className="mt-6 mb-4" />
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex-1">
                          {data.thanksMessage && (
                            <p className="text-sm font-semibold uppercase tracking-wide">{data.thanksMessage}</p>
                          )}
                        </div>
                        {data.signaturePath && (
                          <img
                            src={data.signaturePath}
                            alt="Signature"
                            className="max-h-20 object-contain shrink-0"
                          />
                        )}
                      </div>
                    </>
                  )}
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </CardContent>
    </Card>
  )
}
