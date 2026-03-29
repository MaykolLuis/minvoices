"use client"

import * as React from "react"
import { format } from "date-fns"
import { getInvoiceLabels, getTranslatedStatus, getTranslatedUnit } from "@/lib/invoice-labels"
import { QRCodeSVG } from "qrcode.react"
import type { InvoicePreviewData, InvoicePreviewItem } from "@/components/ui/invoice-preview"

function item_name_or_desc(item: InvoicePreviewItem): string {
  return item.item_name || item.description || ""
}

function fmtCurrency(amount: number, symbol: string = "$") {
  return `${symbol}\u2009${amount.toFixed(2)}`
}

function fmtDate(date: Date | string | undefined) {
  if (!date) return "—"
  const d = typeof date === "string" ? new Date(date) : date
  return format(d, "dd.MM.yyyy")
}

export function InvoiceReceiptPreview({ data }: { data: InvoicePreviewData }) {
  const labels = getInvoiceLabels(data.language || "en")

  return (
    <div className="bg-white text-black font-mono text-[11px] leading-tight w-[302px] mx-auto p-4">
      {/* Header */}
      <div className="text-center mb-3">
        {data.showLogo && data.logoPath && (
          <img
            src={data.logoPath}
            alt={data.businessName}
            className="size-10 rounded mx-auto mb-1 object-cover"
          />
        )}
        <p className="font-bold text-sm">{data.billedByName}</p>
        {data.billedByAddress && (
          <p className="text-[10px] text-gray-600">{data.billedByAddress}</p>
        )}
        {data.billedByPhone && (
          <p className="text-[10px] text-gray-600">{data.billedByPhone}</p>
        )}
        {data.billedByEmail && (
          <p className="text-[10px] text-gray-600">{data.billedByEmail}</p>
        )}
      </div>

      {/* Dashed separator */}
      <div className="border-t border-dashed border-gray-400 my-2" />

      {/* Invoice info */}
      <div className="mb-2">
        <div className="flex justify-between">
          <span className="text-gray-600">{labels.invoiceNumber}:</span>
          <span className="font-bold">{data.invoiceNumber}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-600">{labels.dateIssued}:</span>
          <span>{fmtDate(data.issuedDate)}</span>
        </div>
        {data.dueDate && (
          <div className="flex justify-between">
            <span className="text-gray-600">{labels.dueDate}:</span>
            <span>{fmtDate(data.dueDate)}</span>
          </div>
        )}
      </div>

      {/* Client */}
      {data.clientName && (
        <>
          <div className="border-t border-dashed border-gray-400 my-2" />
          <div className="mb-2">
            <p className="text-gray-600 text-[10px]">{labels.billedTo}:</p>
            <p className="font-bold">{data.clientName}</p>
            {data.clientEmail && <p className="text-[10px] text-gray-600">{data.clientEmail}</p>}
            {data.clientAddress && <p className="text-[10px] text-gray-600">{data.clientAddress}</p>}
          </div>
        </>
      )}

      {/* Items */}
      <div className="border-t border-dashed border-gray-400 my-2" />
      <div className="mb-1">
        {data.items.filter(i => item_name_or_desc(i).trim()).map((item) => (
          <div key={item.id} className="py-1 border-b border-dotted border-gray-200">
            <p className="font-medium">{item_name_or_desc(item)}</p>
            <div className="flex justify-between text-[10px] text-gray-600">
              <span>
                {item.quantity}{item.unit_label && item.unit_label !== '-' ? ` ${getTranslatedUnit(item.unit_label, data.language)}` : ''}
                {' × '}
                {fmtCurrency(item.unit_price, data.currencySymbol)}
              </span>
              <span className="font-medium text-black">{fmtCurrency(item.line_total ?? item.total, data.currencySymbol)}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Totals */}
      <div className="border-t border-dashed border-gray-400 my-2" />
      <div className="space-y-0.5">
        <div className="flex justify-between">
          <span className="text-gray-600">{labels.subtotal}</span>
          <span>{fmtCurrency(data.subtotal, data.currencySymbol)}</span>
        </div>
        {data.discountTotal > 0 && (
          <div className="flex justify-between">
            <span className="text-gray-600">{labels.discount}{data.discountPercent ? ` (${data.discountPercent}%)` : ''}</span>
            <span>-{fmtCurrency(data.discountTotal, data.currencySymbol)}</span>
          </div>
        )}
        {data.taxTotal > 0 && (
          <div className="flex justify-between">
            <span className="text-gray-600">{labels.tax}</span>
            <span>{fmtCurrency(data.taxTotal, data.currencySymbol)}</span>
          </div>
        )}
      </div>

      {/* Grand Total */}
      <div className="border-t-2 border-black my-2" />
      <div className="flex justify-between font-bold text-base mb-1">
        <span>{labels.total.toUpperCase()}</span>
        <span>{fmtCurrency(data.grandTotal, data.currencySymbol)}</span>
      </div>
      <div className="border-t-2 border-black mb-2" />

      {/* Payment method */}
      {data.paymentMethodName && (
        <div className="flex justify-between mb-1">
          <span className="text-gray-600">{labels.paymentMethod}:</span>
          <span>{data.paymentMethodName}</span>
        </div>
      )}

      {/* Bank details */}
      {data.billedByBankAccount && (
        <div className="flex justify-between mb-1">
          <span className="text-gray-600">{labels.bankDetails}:</span>
          <span className="text-right">{data.billedByBankAccount}</span>
        </div>
      )}

      {/* Status */}
      {data.statusName && (
        <div className="text-center my-2">
          <span
            className="font-bold text-sm uppercase tracking-wider"
            style={{ color: data.statusColor || "#000" }}
          >
            {getTranslatedStatus(data.statusName, data.language)}
          </span>
        </div>
      )}

      {/* Notes */}
      {data.notes && (
        <>
          <div className="border-t border-dashed border-gray-400 my-2" />
          <p className="text-[10px] text-gray-600">{labels.note}: {data.notes}</p>
        </>
      )}

      {/* QR Code */}
      {data.showQrCode && data.businessWebsite && (
        <div className="flex justify-center my-3">
          <QRCodeSVG value={data.businessWebsite} size={64} />
        </div>
      )}

      {/* Thanks + Signature */}
      {(data.thanksMessage || data.signaturePath) && (
        <>
          <div className="border-t border-dashed border-gray-400 my-2" />
          {data.thanksMessage && (
            <p className="text-center font-bold text-[10px] uppercase tracking-wide mb-1">{data.thanksMessage}</p>
          )}
          {data.signaturePath && (
            <div className="flex justify-center mt-1">
              <img src={data.signaturePath} alt="Signature" className="max-h-12 object-contain" />
            </div>
          )}
        </>
      )}

      {/* Footer */}
      {data.footerText && (
        <>
          <div className="border-t border-dashed border-gray-400 my-2" />
          <p className="text-[9px] text-gray-500 text-center whitespace-pre-line">{data.footerText}</p>
        </>
      )}
    </div>
  )
}
