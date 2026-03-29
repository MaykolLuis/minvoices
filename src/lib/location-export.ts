import { format } from "date-fns"

// ─── Types ──────────────────────────────────────────────────────────

interface ExportProduct {
  product_name: string
  sku: string | null
  qty: number
  cost_price: number | null
  default_unit_price: number
  cost_value: number
  sales_value: number
}

interface ExportTotals {
  product_count: number
  total_qty: number
  total_cost_value: number
  total_sales_value: number
  missing_cost_count: number
}

interface ExportLocation {
  name: string
  code: string | null
}

interface BusinessInfo {
  name: string
  email: string | null
  phone: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string | null
  logo_path: string | null
}

export interface LocationExportData {
  location: ExportLocation
  currency: string
  totals: ExportTotals
  products: ExportProduct[]
  business?: BusinessInfo | null
}

export interface ExportColumnConfig {
  product: boolean
  sku: boolean
  qty: boolean
  costPrice: boolean
  salesPrice: boolean
  costValue: boolean
  salesValue: boolean
}

export interface ExportConfig {
  columns: ExportColumnConfig
  showSummary: boolean
  showMargin: boolean
  showWarnings: boolean
}

export const DEFAULT_EXPORT_CONFIG: ExportConfig = {
  columns: {
    product: true,
    sku: true,
    qty: true,
    costPrice: true,
    salesPrice: true,
    costValue: true,
    salesValue: true,
  },
  showSummary: true,
  showMargin: true,
  showWarnings: true,
}

// ─── Helpers ────────────────────────────────────────────────────────

function fmtCurrency(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
  } catch {
    return `${currency} ${value.toFixed(2)}`
  }
}

function fmtNumber(value: number): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)
}

function escCsv(v: string | null | undefined): string {
  if (!v) return ""
  const s = String(v)
  return s.includes(",") || s.includes('"') || s.includes("\n") ? `"${s.replace(/"/g, '""')}"` : s
}

// ─── Fetch business info ────────────────────────────────────────────

export async function fetchBusinessInfo(): Promise<BusinessInfo | null> {
  try {
    const activeRes = await fetch("/api/businesses/active").then(r => r.json()).catch(() => ({ activeBusinessId: null }))
    if (!activeRes.activeBusinessId) return null
    const bizRes = await fetch(`/api/businesses/${activeRes.activeBusinessId}`)
    if (!bizRes.ok) return null
    const bizData = await bizRes.json()
    return bizData.business || bizData
  } catch {
    return null
  }
}

// ─── Fetch location detail data ─────────────────────────────────────

export async function fetchLocationExportData(locationId: string): Promise<LocationExportData> {
  const [detailRes, business] = await Promise.all([
    fetch(`/api/storage-locations/${locationId}/details`),
    fetchBusinessInfo(),
  ])
  if (!detailRes.ok) throw new Error("Failed to fetch location data")
  const detail = await detailRes.json()
  return {
    location: detail.location,
    currency: detail.business_currency_code,
    totals: detail.totals,
    products: detail.products,
    business,
  }
}

// ─── CSV Export ─────────────────────────────────────────────────────

export function exportLocationCsv(data: LocationExportData, config: ExportConfig = DEFAULT_EXPORT_CONFIG) {
  const { location, currency, totals, products } = data
  const c = config.columns
  const rows: string[] = []

  rows.push(`Location Inventory Report: ${location.name}${location.code ? ` (${location.code})` : ""}`)
  rows.push(`Generated: ${format(new Date(), "MMM d, yyyy HH:mm")}`)

  if (config.showSummary) {
    rows.push("")
    rows.push(`Products,${totals.product_count}`)
    if (c.qty) rows.push(`Total Qty,${totals.total_qty}`)
    if (c.costValue) rows.push(`Stock Value (Cost),${totals.total_cost_value.toFixed(2)}`)
    if (c.salesValue) rows.push(`Sales Value,${totals.total_sales_value.toFixed(2)}`)
    rows.push(`Currency,${currency}`)
  }

  // Header row
  const headers: string[] = []
  if (c.product) headers.push("Product")
  if (c.sku) headers.push("SKU")
  if (c.qty) headers.push("Qty")
  if (c.costPrice) headers.push("Cost Price")
  if (c.salesPrice) headers.push("Sales Price")
  if (c.costValue) headers.push("Cost Value")
  if (c.salesValue) headers.push("Sales Value")

  rows.push("")
  rows.push(headers.join(","))

  for (const p of products) {
    const vals: string[] = []
    if (c.product) vals.push(escCsv(p.product_name))
    if (c.sku) vals.push(escCsv(p.sku))
    if (c.qty) vals.push(String(p.qty))
    if (c.costPrice) vals.push(p.cost_price != null ? String(p.cost_price) : "")
    if (c.salesPrice) vals.push(p.default_unit_price != null ? String(p.default_unit_price) : "")
    if (c.costValue) vals.push(p.cost_value.toFixed(2))
    if (c.salesValue) vals.push(p.sales_value.toFixed(2))
    rows.push(vals.join(","))
  }

  // Totals
  const totRow: string[] = []
  if (c.product) totRow.push("TOTAL")
  if (c.sku) totRow.push("")
  if (c.qty) totRow.push(String(totals.total_qty))
  if (c.costPrice) totRow.push("")
  if (c.salesPrice) totRow.push("")
  if (c.costValue) totRow.push(totals.total_cost_value.toFixed(2))
  if (c.salesValue) totRow.push(totals.total_sales_value.toFixed(2))
  rows.push("")
  rows.push(totRow.join(","))

  const csv = rows.join("\n")
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = `${location.name.replace(/[^a-zA-Z0-9]/g, "-")}-inventory-${format(new Date(), "yyyy-MM-dd")}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

// ─── PDF Export ─────────────────────────────────────────────────────

export async function exportLocationPdf(data: LocationExportData, config: ExportConfig = DEFAULT_EXPORT_CONFIG) {
  const { location, currency, totals, products, business } = data
  const c = config.columns

  const businessAddress = business
    ? [business.address_line, business.city, business.state, business.postal_code, business.country].filter(Boolean).join(", ")
    : ""

  const margin = data.totals.total_sales_value - data.totals.total_cost_value
  const marginPct = data.totals.total_sales_value > 0 ? (margin / data.totals.total_sales_value * 100).toFixed(1) : "0.0"

  // Build dynamic column definitions
  type Col = { key: string; label: string; align: string; render: (p: ExportProduct) => string; total?: string }
  const cols: Col[] = []
  if (c.product) cols.push({ key: "product", label: "Product", align: "left", render: p => p.product_name })
  if (c.sku) cols.push({ key: "sku", label: "SKU", align: "left", render: p => `<span style="font-family:monospace;font-size:11px;color:#6b7280;">${p.sku || "—"}</span>` })
  if (c.qty) cols.push({ key: "qty", label: "Qty", align: "right", render: p => fmtNumber(p.qty), total: fmtNumber(totals.total_qty) })
  if (c.costPrice) cols.push({ key: "costPrice", label: "Cost Price", align: "right", render: p => p.cost_price != null && p.cost_price > 0 ? fmtCurrency(p.cost_price, currency) : '<span style="color:#d97706;font-size:10px;">Missing</span>' })
  if (c.salesPrice) cols.push({ key: "salesPrice", label: "Sales Price", align: "right", render: p => p.default_unit_price ? fmtCurrency(p.default_unit_price, currency) : '<span style="color:#6b7280;font-size:10px;">—</span>' })
  if (c.costValue) cols.push({ key: "costValue", label: "Cost Value", align: "right", render: p => fmtCurrency(p.cost_value, currency), total: fmtCurrency(totals.total_cost_value, currency) })
  if (c.salesValue) cols.push({ key: "salesValue", label: "Sales Value", align: "right", render: p => fmtCurrency(p.sales_value, currency), total: fmtCurrency(totals.total_sales_value, currency) })

  // Summary cards (only visible ones)
  const summaryCards: { label: string; value: string }[] = []
  if (config.showSummary) {
    summaryCards.push({ label: "Products", value: String(totals.product_count) })
    if (c.qty) summaryCards.push({ label: "Total Qty", value: fmtNumber(totals.total_qty) })
    if (c.costValue) summaryCards.push({ label: "Stock Value", value: fmtCurrency(totals.total_cost_value, currency) })
    if (c.salesValue) summaryCards.push({ label: "Sales Value", value: fmtCurrency(totals.total_sales_value, currency) })
  }

  const cardWidth = summaryCards.length > 0 ? Math.floor(100 / summaryCards.length) : 25

  // Build HTML
  const html = `
    <div style="font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;font-size:13px;color:#1a1a1a;padding:0;max-width:680px;">
      <!-- Header -->
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
        <tr>
          <td style="vertical-align:top;width:50%;">
            ${business?.logo_path
              ? `<img src="${business.logo_path}" alt="${business.name}" style="max-height:48px;max-width:160px;margin-bottom:8px;object-fit:contain;display:block;" />`
              : business?.name
                ? `<div style="font-size:18px;font-weight:700;color:#111827;margin-bottom:4px;">${business.name}</div>`
                : ""
            }
            ${business ? `<div style="font-size:11px;color:#6b7280;line-height:1.6;">
              ${business.email ? `${business.email}<br/>` : ""}
              ${business.phone ? `${business.phone}<br/>` : ""}
              ${businessAddress ? `${businessAddress}` : ""}
            </div>` : ""}
          </td>
          <td style="vertical-align:top;text-align:right;">
            <div style="font-size:18px;font-weight:700;color:#111827;">Location Inventory</div>
            <div style="font-size:12px;color:#6b7280;margin-top:4px;">
              ${location.name}${location.code ? ` · <span style="font-family:monospace;">${location.code}</span>` : ""}
            </div>
            <div style="font-size:11px;color:#9ca3af;margin-top:4px;">
              Generated: ${format(new Date(), "MMM d, yyyy 'at' HH:mm")}
            </div>
          </td>
        </tr>
      </table>

      ${summaryCards.length > 0 ? `
      <!-- Summary -->
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;">
        <tr>
          ${summaryCards.map((card, i) => `
            ${i > 0 ? '<td style="width:8px;"></td>' : ""}
            <td style="padding:10px 14px;border:1px solid #e5e7eb;border-radius:6px;width:${cardWidth}%;text-align:center;">
              <div style="font-size:10px;text-transform:uppercase;color:#6b7280;letter-spacing:0.5px;margin-bottom:4px;">${card.label}</div>
              <div style="font-size:16px;font-weight:700;">${card.value}</div>
            </td>
          `).join("")}
        </tr>
      </table>
      ` : ""}

      ${config.showMargin && totals.total_cost_value > 0 && totals.total_sales_value > 0 ? `
      <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:6px;padding:8px 14px;margin-bottom:20px;display:flex;justify-content:space-between;font-size:12px;">
        <span style="color:#6b7280;">Potential margin</span>
        <span style="font-weight:600;">${fmtCurrency(margin, currency)} (${marginPct}%)</span>
      </div>
      ` : ""}

      ${config.showWarnings && totals.missing_cost_count > 0 ? `
      <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:6px;padding:8px 14px;margin-bottom:16px;font-size:12px;color:#92400e;">
        ⚠ ${totals.missing_cost_count} product${totals.missing_cost_count > 1 ? "s" : ""} missing cost price — stock value shown as 0 for those items.
      </div>
      ` : ""}

      <!-- Products table -->
      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead>
          <tr style="background:#f9fafb;">
            ${cols.map(col => `<th style="text-align:${col.align};padding:8px 10px;border-bottom:2px solid #e5e7eb;font-weight:600;color:#374151;">${col.label}</th>`).join("")}
          </tr>
        </thead>
        <tbody>
          ${products.map((p, i) => `
            <tr style="background:${i % 2 === 0 ? "#ffffff" : "#f9fafb"};">
              ${cols.map(col => `<td style="padding:6px 10px;border-bottom:1px solid #f3f4f6;text-align:${col.align};font-variant-numeric:tabular-nums;">${col.render(p)}</td>`).join("")}
            </tr>
          `).join("")}
          <tr style="background:#f3f4f6;font-weight:700;">
            ${cols.map((col, i) => {
              if (i === 0) return `<td style="padding:8px 10px;border-top:2px solid #e5e7eb;">Total (${products.length})</td>`
              if (col.total) return `<td style="padding:8px 10px;border-top:2px solid #e5e7eb;text-align:right;font-variant-numeric:tabular-nums;">${col.total}</td>`
              return `<td style="padding:8px 10px;border-top:2px solid #e5e7eb;"></td>`
            }).join("")}
          </tr>
        </tbody>
      </table>

      <!-- Footer -->
      <div style="margin-top:32px;padding-top:12px;border-top:1px solid #e5e7eb;text-align:center;font-size:10px;color:#9ca3af;">
        ${business?.name ? `${business.name} · ` : ""}Location: ${location.name}${location.code ? ` (${location.code})` : ""} · Generated on ${format(new Date(), "MMM d, yyyy 'at' HH:mm")}
      </div>
    </div>
  `

  // Render to PDF using html2canvas + jsPDF (same pattern as shipment receipt)
  const html2canvasModule = await import("html2canvas-pro")
  const html2canvas = html2canvasModule.default
  const { jsPDF } = await import("jspdf")

  const PAGE_W_MM = 210
  const PAGE_H_MM = 297
  const PAD_T_MM = 12
  const PAD_B_MM = 14
  const PAD_LR_MM = 15
  const CONTENT_W_MM = PAGE_W_MM - PAD_LR_MM * 2
  const CONTENT_H_MM = PAGE_H_MM - PAD_T_MM - PAD_B_MM
  const RENDER_W_PX = 680

  const offscreen = document.createElement("div")
  offscreen.style.cssText = `position:fixed;left:-9999px;top:0;width:${RENDER_W_PX}px;padding:0;background:#fff;font-family:system-ui,-apple-system,sans-serif;font-size:13px;color:#1a1a1a;`
  offscreen.innerHTML = html
  document.body.appendChild(offscreen)

  // Wait for any images to load
  const imgs = offscreen.querySelectorAll("img")
  await Promise.all(Array.from(imgs).map(img => new Promise<void>(r => { if (img.complete) return r(); img.onload = () => r(); img.onerror = () => r() })))
  await new Promise(r => setTimeout(r, 300))

  const canvas = await html2canvas(offscreen, {
    scale: 2,
    useCORS: true,
    allowTaint: true,
    backgroundColor: "#ffffff",
    logging: false,
    width: RENDER_W_PX,
  })
  document.body.removeChild(offscreen)

  const imgW = CONTENT_W_MM
  const imgH = (canvas.height / canvas.width) * imgW

  const pdf = new jsPDF("p", "mm", "a4")

  if (imgH <= CONTENT_H_MM) {
    pdf.addImage(canvas.toDataURL("image/png"), "PNG", PAD_LR_MM, PAD_T_MM, imgW, imgH)
  } else {
    const pxPerMm = canvas.width / imgW
    const sliceHPx = CONTENT_H_MM * pxPerMm
    const totalPages = Math.ceil(canvas.height / sliceHPx)

    for (let i = 0; i < totalPages; i++) {
      if (i > 0) pdf.addPage()
      const srcY = i * sliceHPx
      const srcH = Math.min(sliceHPx, canvas.height - srcY)
      const destH = srcH / pxPerMm

      const sliceCanvas = document.createElement("canvas")
      sliceCanvas.width = canvas.width
      sliceCanvas.height = srcH
      const ctx = sliceCanvas.getContext("2d")!
      ctx.fillStyle = "#ffffff"
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height)
      ctx.drawImage(canvas, 0, srcY, canvas.width, srcH, 0, 0, canvas.width, srcH)

      pdf.addImage(sliceCanvas.toDataURL("image/png"), "PNG", PAD_LR_MM, PAD_T_MM, imgW, destH)
      sliceCanvas.width = 0
      sliceCanvas.height = 0
    }
  }

  canvas.width = 0
  canvas.height = 0

  pdf.save(`${location.name.replace(/[^a-zA-Z0-9]/g, "-")}-inventory-${format(new Date(), "yyyy-MM-dd")}.pdf`)
}
