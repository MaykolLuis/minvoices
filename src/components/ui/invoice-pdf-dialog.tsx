"use client"

import * as React from "react"
import { Download, Printer, Loader2, FileText, Receipt } from "lucide-react"
import { PageLoader } from "@/components/ui/page-loader"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { InvoicePreview, type InvoicePreviewData } from "@/components/ui/invoice-preview"
import { InvoiceReceiptPreview } from "@/components/ui/invoice-receipt-preview"
import { buildVatBreakdown } from "@/lib/vat"

interface InvoicePdfDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoiceId: string | null
  mode: "pdf" | "print"
}

export function InvoicePdfDialog({
  open,
  onOpenChange,
  invoiceId,
  mode,
}: InvoicePdfDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)
  const [previewData, setPreviewData] = React.useState<InvoicePreviewData | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [isGenerating, setIsGenerating] = React.useState(false)
  const [paperFormat, setPaperFormat] = React.useState<"a4" | "receipt">("a4")
  const printRef = React.useRef<HTMLDivElement>(null)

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
        setError("Failed to load invoice")
      } finally {
        setIsLoading(false)
      }
    }

    fetchInvoice()
  }, [open, invoiceId])

  // Helper: wait for all <img> in an element to load
  const waitForImages = React.useCallback(async (el: HTMLElement) => {
    const imgs = el.querySelectorAll("img")
    await Promise.all(
      Array.from(imgs).map(
        (img) => new Promise<void>((r) => { if (img.complete) return r(); img.onload = () => r(); img.onerror = () => r() })
      )
    )
  }, [])

  const handleDownloadPdf = React.useCallback(async () => {
    if (!printRef.current || !previewData) return
    setIsGenerating(true)

    try {
      const html2canvas = (await import("html2canvas-pro")).default
      const { jsPDF } = await import("jspdf")

      const isReceipt = paperFormat === "receipt"

      if (isReceipt) {
        // ── Receipt: single-render, variable height ──
        const containerWidth = 302
        const offscreen = document.createElement("div")
        offscreen.style.cssText = `position:fixed;left:-9999px;top:0;width:${containerWidth}px;padding:8px;background:#fff;font-family:'Courier New',Courier,monospace;`
        offscreen.innerHTML = printRef.current.innerHTML
        document.body.appendChild(offscreen)

        await waitForImages(offscreen)
        await new Promise((r) => setTimeout(r, 200))

        const canvas = await html2canvas(offscreen, {
          scale: 2, useCORS: true, allowTaint: true, backgroundColor: "#ffffff", logging: false, width: containerWidth,
        })
        document.body.removeChild(offscreen)

        const receiptWidthMm = 80
        const ratio = receiptWidthMm / canvas.width
        const receiptHeightMm = canvas.height * ratio
        const pdf = new jsPDF({ orientation: "p", unit: "mm", format: [receiptWidthMm, receiptHeightMm + 4] })
        pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 2, receiptWidthMm, receiptHeightMm)
        pdf.save(`${previewData.invoiceNumber || "Invoice"}-receipt.pdf`)
        onOpenChange(false)
        return
      }

      // ── A4: paginated PDF with header on every page ──
      // Pixel dimensions at 96 DPI (matches what html2canvas renders)
      const A4_W = 794   // 210mm
      const A4_H = 1123  // 297mm
      const PAD_T = 45   // ~12mm
      const PAD_LR = 57  // ~15mm
      const PAD_B = 53   // ~14mm
      const CONTENT_W = A4_W - PAD_LR * 2  // ~680px

      // ── Step 1: Measurement container ──
      const measure = document.createElement("div")
      measure.style.cssText = `position:fixed;left:-9999px;top:0;width:${CONTENT_W}px;background:#fff;font-family:system-ui,-apple-system,sans-serif;font-size:13px;color:#1a1a1a;`
      measure.innerHTML = printRef.current.innerHTML
      document.body.appendChild(measure)

      // Strip card chrome
      const cardEl = measure.querySelector("div") as HTMLElement | null
      if (cardEl) { cardEl.style.border = "none"; cardEl.style.boxShadow = "none"; cardEl.style.borderRadius = "0"; cardEl.style.minHeight = "auto" }
      const cardContent = cardEl?.querySelector(":scope > div:last-child") as HTMLElement | null
      if (cardContent) { cardContent.style.padding = "0"; cardContent.style.display = "block"; cardContent.style.minHeight = "auto" }

      await waitForImages(measure)
      await new Promise((r) => setTimeout(r, 200))

      // ── Step 2: Extract structure from the flat table ──
      const table = measure.querySelector(".inv-repeat-table") as HTMLTableElement | null
      const theadRows = table ? table.querySelectorAll("thead > tr") : null

      // Find watermark
      const watermarkEl = measure.querySelector(".inv-watermark") as HTMLElement | null
      const watermarkSpanHTML = watermarkEl?.querySelector("span")?.outerHTML || ""

      let pages: number[][] = [[]]  // default: single page with all items
      let headerHTML = ""
      let colHeaderHTML = ""
      let itemRowClones: HTMLElement[] = []
      let lastRowHTML = ""
      let totalPages = 1

      if (table && theadRows && theadRows.length >= 2) {
        // Extract header & column header HTML
        const headerTh = theadRows[0].querySelector("th")
        headerHTML = headerTh?.innerHTML || ""
        colHeaderHTML = theadRows[1].outerHTML

        // Extract tbody rows
        const tbodyRows = Array.from(table.querySelectorAll("tbody > tr"))
        const lastRow = tbodyRows[tbodyRows.length - 1]
        const itemRows = tbodyRows.slice(0, -1)

        // Clone rows before measuring (so we can reuse after removing measure)
        itemRowClones = itemRows.map(r => r.cloneNode(true) as HTMLElement)

        // Save last row (totals/footer) HTML
        const lastTd = lastRow?.querySelector("td")
        lastRowHTML = lastTd?.innerHTML || ""

        // Measure heights
        const headerH = theadRows[0].getBoundingClientRect().height
        const colH = theadRows[1].getBoundingClientRect().height
        const fullHeaderH = headerH + colH
        const lastRowH = lastRow?.getBoundingClientRect().height || 0
        const PAGE_NUM_H = 30
        // Content width matches in both containers (CONTENT_W), so no width scaling needed
        // 5% safety margin to account for minor rendering differences
        const availH = (A4_H - PAD_T - PAD_B - PAGE_NUM_H) * 0.95 - fullHeaderH
        const rowHeights = itemRows.map(r => r.getBoundingClientRect().height)

        // Split into pages
        pages = []
        let currentPage: number[] = []
        let usedH = 0

        for (let i = 0; i < itemRows.length; i++) {
          if (usedH + rowHeights[i] > availH && currentPage.length > 0) {
            pages.push(currentPage)
            currentPage = []
            usedH = 0
          }
          currentPage.push(i)
          usedH += rowHeights[i]
        }

        // Check if totals fit
        if (usedH + lastRowH > availH && currentPage.length > 0) {
          pages.push(currentPage)
          currentPage = []
        }
        pages.push(currentPage)
        totalPages = pages.length
      }

      // Remove measurement container
      document.body.removeChild(measure)

      // ── Step 3: Render each page as a canvas ──
      const pdf = new jsPDF("p", "mm", "a4")

      for (let p = 0; p < totalPages; p++) {
        if (p > 0) pdf.addPage()

        const page = document.createElement("div")
        page.style.cssText = `position:fixed;left:-9999px;top:0;width:${A4_W}px;min-height:${A4_H}px;padding:${PAD_T}px ${PAD_LR}px ${PAD_B}px;background:#fff;font-family:system-ui,-apple-system,sans-serif;font-size:13px;color:#1a1a1a;box-sizing:border-box;overflow:hidden;`

        // Watermark
        if (watermarkSpanHTML) {
          const wm = document.createElement("div")
          wm.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;overflow:hidden;z-index:0;"
          wm.innerHTML = watermarkSpanHTML
          page.appendChild(wm)
        }

        if (headerHTML) {
          // Multi-page aware: header + items table + (last page: totals)
          const hdr = document.createElement("div")
          hdr.style.cssText = "position:relative;z-index:1;"
          hdr.innerHTML = headerHTML
          page.appendChild(hdr)

          // Items table
          const tbl = document.createElement("table")
          tbl.style.cssText = "width:100%;border-collapse:collapse;font-size:13px;position:relative;z-index:1;"
          const thead = document.createElement("thead")
          thead.innerHTML = colHeaderHTML
          tbl.appendChild(thead)
          const tbody = document.createElement("tbody")
          for (const idx of pages[p]) {
            if (itemRowClones[idx]) tbody.appendChild(itemRowClones[idx].cloneNode(true))
          }
          tbl.appendChild(tbody)
          page.appendChild(tbl)

          // Last page: totals/notes/footer
          if (p === totalPages - 1 && lastRowHTML) {
            const fc = document.createElement("div")
            fc.style.cssText = "position:relative;z-index:1;padding-top:16px;"
            fc.innerHTML = lastRowHTML
            page.appendChild(fc)
          }
        } else {
          // Fallback: no table found, render full content
          page.innerHTML = printRef.current.innerHTML
          const fallbackCard = page.querySelector("div") as HTMLElement | null
          if (fallbackCard) { fallbackCard.style.border = "none"; fallbackCard.style.boxShadow = "none"; fallbackCard.style.borderRadius = "0" }
        }

        // Page number
        const pageNum = document.createElement("div")
        pageNum.style.cssText = "text-align:center;font-size:9px;color:#9ca3af;padding-top:16px;position:relative;z-index:1;"
        pageNum.textContent = totalPages > 1 ? `Page ${p + 1} of ${totalPages}` : (previewData.invoiceNumber || "Invoice")
        page.appendChild(pageNum)

        document.body.appendChild(page)
        await waitForImages(page)
        await new Promise((r) => setTimeout(r, 50))

        const canvas = await html2canvas(page, {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: "#ffffff",
          logging: false,
          width: A4_W,
        })

        document.body.removeChild(page)
        pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 210, 297)

        // Free canvas memory
        canvas.width = 0
        canvas.height = 0
      }

      pdf.save(`${previewData.invoiceNumber || "Invoice"}.pdf`)
      onOpenChange(false)
    } catch (err) {
      console.error("PDF generation failed:", err)
      setError("Failed to generate PDF. Please try again.")
    } finally {
      setIsGenerating(false)
    }
  }, [previewData, onOpenChange, paperFormat, waitForImages])

  const handlePrint = React.useCallback(() => {
    if (!printRef.current || !previewData) return
    setIsGenerating(true)

    const printContent = printRef.current
    const printWindow = window.open("", "_blank")
    if (!printWindow) {
      setIsGenerating(false)
      alert("Please allow pop-ups to print invoices.")
      return
    }

    // Collect stylesheets from the host page (for Tailwind utilities etc.)
    const styleSheets = Array.from(document.styleSheets)
    let cssText = ""
    styleSheets.forEach(sheet => {
      try {
        Array.from(sheet.cssRules).forEach(rule => {
          cssText += rule.cssText + "\n"
        })
      } catch {
        if (sheet.href) {
          cssText += `@import url("${sheet.href}");\n`
        }
      }
    })

    const isReceipt = paperFormat === "receipt"

    // ── Build the print-specific CSS ──
    // CRITICAL: @page { margin: 0 } eliminates browser-generated headers/footers
    // (about:blank, date, page numbers). We use padding on .print-wrapper instead.
    const printCss = isReceipt
      ? `
        /* ─── Receipt print rules ─── */
        @media print {
          body { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          @page { margin: 0; size: 80mm auto; }
          .print-wrapper { padding: 2mm; }
          .print-wrapper > div { border: none !important; box-shadow: none !important; border-radius: 0 !important; }
          .print-wrapper > div > div { padding: 0 !important; }
        }
        body { background: white; margin: 0; padding: 4px; font-family: 'Courier New', Courier, monospace; }
        .print-wrapper { max-width: 80mm; margin: 0 auto; }
        .print-wrapper > div { border: none !important; box-shadow: none !important; border-radius: 0 !important; }
      `
      : `
        /* ─── A4 multi-page print rules ─── */
        * { box-sizing: border-box; }

        body {
          background: white;
          margin: 0;
          padding: 0;
          font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
          font-size: 13px;
          color: #1a1a1a;
        }

        .print-wrapper {
          width: 180mm;
          margin: 0 auto;
          padding: 10mm 0;
        }

        /* Strip Card chrome and forced heights */
        .print-wrapper > div {
          border: none !important;
          box-shadow: none !important;
          border-radius: 0 !important;
          min-height: auto !important;
          height: auto !important;
        }
        .print-wrapper > div > div {
          padding: 0 !important;
          display: block !important;
          min-height: auto !important;
          height: auto !important;
        }

        /* Original flat table (screen preview / single-page fallback) */
        .inv-repeat-table {
          width: 100%;
          border-collapse: collapse;
          border: none;
        }
        .inv-repeat-table > thead > tr > th,
        .inv-repeat-table > thead > tr > td,
        .inv-repeat-table > tbody > tr > td {
          border: none;
          vertical-align: top;
        }

        .inv-footer { margin-top: 16px !important; }

        /* ── Paginated page blocks (created by JS) ── */
        .inv-page {
          width: 100%;
          position: relative;
          overflow: hidden;
        }
        .inv-page + .inv-page {
          page-break-before: always;
          break-before: page;
        }
        .inv-page-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }
        .inv-page-table th {
          text-align: left;
          padding: 6px 4px;
          font-weight: 500;
          font-size: 12px;
          color: #6b7280;
          border-bottom: 1.5px solid #d1d5db;
        }
        .inv-page-table td {
          padding: 6px 4px;
          border-bottom: 0.5px solid #e5e7eb;
        }
        /* Watermark overlay inside each page */
        .inv-page-watermark {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          overflow: hidden;
          z-index: 0;
        }
        .inv-page > .inv-page-header,
        .inv-page > .inv-page-table,
        .inv-page > div:last-child {
          position: relative;
          z-index: 1;
        }
        /* Page number footer at bottom of each page */
        .inv-page-number {
          text-align: center;
          font-size: 9px;
          color: #9ca3af;
          padding-top: 16px;
          position: relative;
          z-index: 1;
        }

        @media print {
          body {
            margin: 0;
            padding: 0;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          @page { size: A4; margin: 0; }

          /* Single-page: wrapper provides padding */
          .print-wrapper {
            width: auto;
            padding: 12mm 15mm 14mm 15mm;
          }

          /* Multi-page: wrapper padding removed, each .inv-page has its own */
          .print-wrapper.paginated {
            padding: 0 !important;
          }
          .inv-page {
            padding: 12mm 15mm 14mm 15mm;
            box-sizing: border-box;
            position: relative;
            overflow: hidden;
          }

          .print-wrapper > div {
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            min-height: auto !important;
            height: auto !important;
          }
          .print-wrapper > div > div {
            padding: 0 !important;
            display: block !important;
            min-height: auto !important;
            height: auto !important;
          }

          .inv-page + .inv-page {
            page-break-before: always;
            break-before: page;
          }

          .inv-page-table tbody tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }

          .inv-totals { break-inside: avoid; page-break-inside: avoid; margin-top: 8px; }
          .inv-notes { break-inside: avoid; page-break-inside: avoid; }
          .inv-footer { break-inside: avoid; page-break-inside: avoid; margin-top: 16px !important; }

          /* Hide old fixed footer — replaced by per-page .inv-page-number */
          .inv-page-footer-print { display: none !important; }
        }
      `

    // ── JavaScript pagination script (A4 only) ──
    // Runs BEFORE window.print(). Measures heights, splits item rows into pages,
    // and physically clones the full invoice header before each page.
    const paginationScript = !isReceipt ? `
    <script>
    window.onafterprint = function() { window.close(); };
    window.onload = function() {
      var wrapper = document.querySelector('.print-wrapper');
      var table = wrapper.querySelector('.inv-repeat-table');
      if (!table) { setTimeout(function(){ window.print(); }, 200); return; }

      var theadRows = table.querySelectorAll('thead > tr');
      if (theadRows.length < 2) { setTimeout(function(){ window.print(); }, 200); return; }

      // Extract header HTML (row 1: full invoice header in a <th colspan=5>)
      var headerTh = theadRows[0].querySelector('th');
      var headerHTML = headerTh ? headerTh.innerHTML : '';

      // Extract column header row HTML (row 2)
      var colHeaderHTML = theadRows[1].outerHTML;

      // Extract tbody rows
      var tbodyRows = Array.from(table.querySelectorAll('tbody > tr'));
      if (tbodyRows.length === 0) { setTimeout(function(){ window.print(); }, 200); return; }

      // Last row = totals/notes/footer
      var lastRow = tbodyRows[tbodyRows.length - 1];
      var itemRows = tbodyRows.slice(0, -1);

      // If no item rows (only totals row), skip pagination
      if (itemRows.length === 0) { setTimeout(function(){ window.print(); }, 200); return; }

      // Find watermark (if present)
      var watermarkEl = wrapper.querySelector('.inv-watermark');
      var watermarkHTML = watermarkEl ? watermarkEl.outerHTML.replace('inv-watermark', 'inv-page-watermark') : '';

      // Page content height: A4 297mm - 12mm top - 14mm bottom = 271mm
      // Reserve ~8mm for page number footer = 263mm usable
      // At 96 DPI: 263mm * 96/25.4 ≈ 992px. Use 93% safety margin.
      var PAGE_H = 263 * 96 / 25.4 * 0.93;

      // Measure the full header height (invoice header row + column header row)
      var headerH = theadRows[0].getBoundingClientRect().height;
      var colH = theadRows[1].getBoundingClientRect().height;
      var fullHeaderH = headerH + colH;

      // Measure totals/footer row height
      var lastRowH = lastRow.getBoundingClientRect().height;

      // Measure each item row
      var rowHeights = itemRows.map(function(r) { return r.getBoundingClientRect().height; });

      // Split rows into pages
      var pages = [];
      var currentPage = [];
      var usedH = 0;

      for (var i = 0; i < itemRows.length; i++) {
        var avail = PAGE_H - fullHeaderH;
        if (usedH + rowHeights[i] > avail && currentPage.length > 0) {
          pages.push(currentPage);
          currentPage = [];
          usedH = 0;
        }
        currentPage.push(i);
        usedH += rowHeights[i];
      }

      // Check if totals fit on the current (last) page
      var availLast = PAGE_H - fullHeaderH;
      if (usedH + lastRowH > availLast && currentPage.length > 0) {
        pages.push(currentPage);
        currentPage = [];
      }
      pages.push(currentPage);

      // If only 1 page, no need to paginate — the original table is fine
      if (pages.length <= 1) {
        setTimeout(function(){ window.print(); }, 200);
        return;
      }

      // ── Multi-page: build paginated pages ──

      // Mark wrapper as paginated (CSS removes its padding)
      wrapper.classList.add('paginated');

      // Hide original table and watermark
      table.style.display = 'none';
      if (watermarkEl) watermarkEl.style.display = 'none';

      // Hide the old fixed page footer
      var oldFooter = document.querySelector('.inv-page-footer-print');
      if (oldFooter) oldFooter.style.display = 'none';

      var totalPages = pages.length;
      var container = table.parentElement;

      for (var p = 0; p < totalPages; p++) {
        var pageDiv = document.createElement('div');
        pageDiv.className = 'inv-page';

        // Add watermark overlay (if present)
        if (watermarkHTML) {
          var wmDiv = document.createElement('div');
          wmDiv.innerHTML = watermarkHTML;
          pageDiv.appendChild(wmDiv.firstChild);
        }

        // Clone invoice header
        var hdr = document.createElement('div');
        hdr.className = 'inv-page-header';
        hdr.style.position = 'relative';
        hdr.style.zIndex = '1';
        hdr.innerHTML = headerHTML;
        pageDiv.appendChild(hdr);

        // Items table with column headers + rows for this page
        var tbl = document.createElement('table');
        tbl.className = 'inv-page-table';
        tbl.style.position = 'relative';
        tbl.style.zIndex = '1';

        var thead = document.createElement('thead');
        thead.innerHTML = colHeaderHTML;
        tbl.appendChild(thead);

        var tbody = document.createElement('tbody');
        for (var r = 0; r < pages[p].length; r++) {
          tbody.appendChild(itemRows[pages[p][r]].cloneNode(true));
        }
        tbl.appendChild(tbody);
        pageDiv.appendChild(tbl);

        // On last page, add totals/notes/footer
        if (p === totalPages - 1 && lastRow) {
          var lastTd = lastRow.querySelector('td');
          if (lastTd) {
            var footerContent = document.createElement('div');
            footerContent.style.position = 'relative';
            footerContent.style.zIndex = '1';
            footerContent.innerHTML = lastTd.innerHTML;
            pageDiv.appendChild(footerContent);
          }
        }

        // Page number footer
        var pageNum = document.createElement('div');
        pageNum.className = 'inv-page-number';
        pageNum.textContent = 'Page ' + (p + 1) + ' of ' + totalPages;
        pageDiv.appendChild(pageNum);

        container.appendChild(pageDiv);
      }

      setTimeout(function(){ window.print(); }, 200);
    };
    </script>
    ` : `
    <script>
    window.onafterprint = function() { window.close(); };
    window.onload = function() { setTimeout(function(){ window.print(); }, 300); };
    </script>
    `

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Invoice-${previewData.invoiceNumber || "draft"}</title>
        <style>
          ${cssText}
          ${printCss}
        </style>
      </head>
      <body>
        <div class="print-wrapper">${printContent.innerHTML}</div>
        ${!isReceipt ? `<div class="inv-page-footer-print" style="display:none">${previewData.invoiceNumber || "Invoice"}</div>` : ""}
        ${paginationScript}
      </body>
      </html>
    `)
    printWindow.document.close()

    setTimeout(() => { setIsGenerating(false) }, 3000)
  }, [previewData, paperFormat])

  const handleAction = mode === "pdf" ? handleDownloadPdf : handlePrint

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90vh] flex flex-col"
        style={{ maxWidth: paperFormat === "receipt" ? '28rem' : '56rem' }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === "pdf" ? (
              <><Download className="size-5" /> Download PDF</>
            ) : (
              <><Printer className="size-5" /> Print Invoice</>
            )}
          </DialogTitle>
          <DialogDescription>
            {previewData
              ? `${previewData.invoiceNumber} — ${previewData.clientName || "No client"}`
              : "Loading invoice..."}
          </DialogDescription>
        </DialogHeader>

        {/* Format toggle */}
        <div className="flex items-center gap-1 border rounded-lg p-1 w-fit">
          <button
            type="button"
            onClick={() => setPaperFormat("a4")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              paperFormat === "a4"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <FileText className="size-3.5" />
            A4
          </button>
          <button
            type="button"
            onClick={() => setPaperFormat("receipt")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              paperFormat === "receipt"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            <Receipt className="size-3.5" />
            Receipt (80mm)
          </button>
        </div>

        <div className="flex-1 overflow-auto border rounded-lg bg-white dark:bg-white p-4">
          {isLoading ? (
            <PageLoader message="Loading invoice..." />
          ) : error ? (
            <div className="flex items-center justify-center py-16">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          ) : previewData ? (
            <div ref={printRef}>
              {paperFormat === "receipt" ? (
                <InvoiceReceiptPreview data={previewData} />
              ) : (
                <div className="[&>div]:border-0 [&>div]:shadow-none [&>div]:rounded-none">
                  <InvoicePreview data={previewData} />
                </div>
              )}
            </div>
          ) : null}
        </div>

        <DialogFooter className="flex-row justify-end gap-2 pt-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleAction}
            disabled={isLoading || !previewData || isGenerating}
          >
            {isGenerating ? (
              <>
                <Loader2 className="size-4 mr-1.5 animate-spin" />
                {mode === "pdf" ? "Generating..." : "Preparing..."}
              </>
            ) : mode === "pdf" ? (
              <>
                <Download className="size-4 mr-1.5" />
                Download PDF
              </>
            ) : (
              <>
                <Printer className="size-4 mr-1.5" />
                Print
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
