"use client"

import * as React from "react"
import { format } from "date-fns"
import { Download, Printer, Loader2 } from "lucide-react"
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

interface ReceiptItem {
  id: string
  product_name: string
  product_sku: string | null
  product_image: string | null
  quantity: number
  unit_label_snapshot: string | null
}

interface ReceiptData {
  id: string
  receipt_number: string | null
  location_name: string
  supplier_name: string | null
  reference_number: string | null
  notes: string | null
  received_at: string
  status: string
  total_items: number
  total_quantity: number
  created_by_name: string | null
  created_by_email: string | null
  created_at: string
}

interface BusinessData {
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

interface ShipmentReceiptDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  receiptId: string | null
  mode: "pdf" | "print"
}

export function ShipmentReceiptDialog({
  open,
  onOpenChange,
  receiptId,
  mode,
}: ShipmentReceiptDialogProps) {
  const [isLoading, setIsLoading] = React.useState(false)
  const [receipt, setReceipt] = React.useState<ReceiptData | null>(null)
  const [items, setItems] = React.useState<ReceiptItem[]>([])
  const [business, setBusiness] = React.useState<BusinessData | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [isGenerating, setIsGenerating] = React.useState(false)
  const printRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!open || !receiptId) {
      setReceipt(null)
      setItems([])
      setBusiness(null)
      setError(null)
      return
    }

    const fetchData = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const [receiptRes, activeRes] = await Promise.all([
          fetch(`/api/inventory-receipts/${receiptId}`),
          fetch("/api/businesses/active").then(r => r.json()).catch(() => ({ activeBusinessId: null })),
        ])

        if (!receiptRes.ok) throw new Error("Shipment not found")
        const data = await receiptRes.json()
        setReceipt(data.receipt)
        setItems(data.items || [])

        if (activeRes.activeBusinessId) {
          try {
            const bizRes = await fetch(`/api/businesses/${activeRes.activeBusinessId}`)
            if (bizRes.ok) {
              const bizData = await bizRes.json()
              setBusiness(bizData.business || bizData)
            }
          } catch {}
        }
      } catch {
        setError("Failed to load shipment")
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()
  }, [open, receiptId])

  const businessAddress = React.useMemo(() => {
    if (!business) return ""
    return [business.address_line, business.city, business.state, business.postal_code, business.country]
      .filter(Boolean)
      .join(", ")
  }, [business])

  const waitForImages = React.useCallback(async (el: HTMLElement) => {
    const imgs = el.querySelectorAll("img")
    await Promise.all(
      Array.from(imgs).map(
        (img) => new Promise<void>((r) => { if (img.complete) return r(); img.onload = () => r(); img.onerror = () => r() })
      )
    )
  }, [])

  const handleDownloadPdf = React.useCallback(async () => {
    if (!printRef.current || !receipt) return
    setIsGenerating(true)

    try {
      const html2canvas = (await import("html2canvas-pro")).default
      const { jsPDF } = await import("jspdf")

      // A4 dimensions in mm
      const PAGE_W_MM = 210
      const PAGE_H_MM = 297
      const PAD_T_MM = 12
      const PAD_B_MM = 14
      const PAD_LR_MM = 15
      const CONTENT_W_MM = PAGE_W_MM - PAD_LR_MM * 2
      const CONTENT_H_MM = PAGE_H_MM - PAD_T_MM - PAD_B_MM

      // Render width in px for html2canvas (higher = sharper)
      const RENDER_W_PX = 680

      const offscreen = document.createElement("div")
      offscreen.style.cssText = `position:fixed;left:-9999px;top:0;width:${RENDER_W_PX}px;padding:0;background:#fff;font-family:system-ui,-apple-system,sans-serif;font-size:13px;color:#1a1a1a;`
      offscreen.innerHTML = printRef.current.innerHTML
      document.body.appendChild(offscreen)

      await waitForImages(offscreen)
      await new Promise((r) => setTimeout(r, 300))

      const canvas = await html2canvas(offscreen, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        logging: false,
        width: RENDER_W_PX,
      })
      document.body.removeChild(offscreen)

      // Convert canvas to image dimensions on PDF
      const imgW = CONTENT_W_MM
      const imgH = (canvas.height / canvas.width) * imgW

      const pdf = new jsPDF("p", "mm", "a4")

      if (imgH <= CONTENT_H_MM) {
        // Fits on one page
        pdf.addImage(canvas.toDataURL("image/png"), "PNG", PAD_LR_MM, PAD_T_MM, imgW, imgH)
      } else {
        // Multi-page: slice the canvas into page-sized chunks
        const pxPerMm = canvas.width / imgW
        const sliceHPx = CONTENT_H_MM * pxPerMm
        const totalPages = Math.ceil(canvas.height / sliceHPx)

        for (let i = 0; i < totalPages; i++) {
          if (i > 0) pdf.addPage()

          const srcY = i * sliceHPx
          const srcH = Math.min(sliceHPx, canvas.height - srcY)
          const destH = (srcH / pxPerMm)

          // Create a slice canvas for this page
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

      pdf.save(`${receipt.receipt_number || "Shipment-Receipt"}.pdf`)
      onOpenChange(false)
    } catch (err) {
      console.error("PDF generation failed:", err)
      setError("Failed to generate PDF. Please try again.")
    } finally {
      setIsGenerating(false)
    }
  }, [receipt, onOpenChange, waitForImages])

  const handlePrint = React.useCallback(() => {
    if (!printRef.current || !receipt) return
    setIsGenerating(true)

    const printContent = printRef.current
    const printWindow = window.open("", "_blank")
    if (!printWindow) {
      setIsGenerating(false)
      alert("Please allow pop-ups to print.")
      return
    }

    const printCss = `
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        background: white;
        margin: 0;
        padding: 0;
        font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
        font-size: 13px;
        color: #1a1a1a;
      }
      .print-wrapper {
        max-width: 180mm;
        margin: 0 auto;
        padding: 10mm 0;
      }
      table { border-collapse: collapse; }
      img { max-width: 100%; }
      @media print {
        body {
          margin: 0;
          padding: 0;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        @page { size: A4; margin: 15mm; }
        .print-wrapper {
          max-width: none;
          padding: 0;
        }
      }
    `

    printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${receipt.receipt_number || "Shipment-Receipt"}</title>
<style>${printCss}</style>
</head>
<body>
<div class="print-wrapper">${printContent.innerHTML}</div>
<script>
window.onafterprint = function() { window.close(); };
window.onload = function() { setTimeout(function(){ window.print(); }, 300); };
</script>
</body>
</html>`)
    printWindow.document.close()

    setTimeout(() => { setIsGenerating(false) }, 3000)
  }, [receipt])

  const handleAction = mode === "pdf" ? handleDownloadPdf : handlePrint

  // Inline style constants for the receipt
  const S = {
    label: { color: "#6b7280", fontWeight: 500 as const, fontSize: 10, textTransform: "uppercase" as const, letterSpacing: "0.06em", marginBottom: 3 },
    value: { fontSize: 13, fontWeight: 500 as const, color: "#111827" },
    mono: { fontFamily: "'Courier New', Courier, monospace", fontSize: 12, fontWeight: 500 as const, color: "#111827" },
    thStyle: { textAlign: "left" as const, padding: "8px 8px", fontWeight: 600 as const, fontSize: 10, color: "#6b7280", textTransform: "uppercase" as const, letterSpacing: "0.06em", borderBottom: "2px solid #d1d5db" },
    tdStyle: { padding: "7px 8px", fontSize: 13, borderBottom: "1px solid #f3f4f6", verticalAlign: "top" as const },
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90vh] flex flex-col"
        style={{ maxWidth: "48rem" }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === "pdf" ? (
              <><Download className="size-5" /> Download Shipment PDF</>
            ) : (
              <><Printer className="size-5" /> Print Shipment Receipt</>
            )}
          </DialogTitle>
          <DialogDescription>
            {receipt
              ? `${receipt.receipt_number} — ${receipt.location_name}`
              : "Loading shipment..."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-auto border rounded-lg bg-white dark:bg-white p-6">
          {isLoading ? (
            <PageLoader message="Loading shipment..." />
          ) : error ? (
            <div className="flex items-center justify-center py-16">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          ) : receipt ? (
            <div ref={printRef}>
              <div style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", color: "#1a1a1a", fontSize: 13, lineHeight: 1.5 }}>

                {/* ── Business header + Receipt title ── */}
                <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 24 }}>
                  <tbody>
                    <tr>
                      <td style={{ verticalAlign: "top", width: "50%" }}>
                        {business?.logo_path ? (
                          <img src={business.logo_path} alt={business.name} style={{ maxHeight: 48, maxWidth: 160, marginBottom: 8, objectFit: "contain", display: "block" }} />
                        ) : business ? (
                          <div style={{ fontSize: 18, fontWeight: 700, color: "#111827", marginBottom: 4 }}>{business.name}</div>
                        ) : null}
                        {business && (
                          <div style={{ fontSize: 11, color: "#6b7280", lineHeight: 1.6 }}>
                            {businessAddress && <div>{businessAddress}</div>}
                            {business.phone && <div>{business.phone}</div>}
                            {business.email && <div>{business.email}</div>}
                          </div>
                        )}
                      </td>
                      <td style={{ verticalAlign: "top", textAlign: "right" }}>
                        <div style={{ fontSize: 22, fontWeight: 700, color: "#111827", marginBottom: 2 }}>
                          Shipment Receipt
                        </div>
                        {receipt.receipt_number && (
                          <div style={{ fontFamily: "'Courier New', Courier, monospace", fontSize: 15, fontWeight: 600, color: "#374151" }}>
                            {receipt.receipt_number}
                          </div>
                        )}
                        <div style={{ marginTop: 8, fontSize: 11, color: "#6b7280", lineHeight: 1.7 }}>
                          <div style={{ fontWeight: 600, textTransform: "uppercase", fontSize: 10, letterSpacing: "0.05em", color: receipt.status === "archived" ? "#9ca3af" : "#059669" }}>
                            {receipt.status === "archived" ? "ARCHIVED" : "COMPLETED"}
                          </div>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* ── Shipment details ── */}
                <div style={{ borderTop: "2px solid #e5e7eb", borderBottom: "1px solid #e5e7eb", padding: "16px 0", marginBottom: 20 }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <tbody>
                      <tr>
                        <td style={{ verticalAlign: "top", width: "25%", paddingRight: 16 }}>
                          <div style={S.label}>Location</div>
                          <div style={S.value}>{receipt.location_name}</div>
                        </td>
                        <td style={{ verticalAlign: "top", width: "25%", paddingRight: 16 }}>
                          <div style={S.label}>Received</div>
                          <div style={S.value}>{format(new Date(receipt.received_at), "MMM d, yyyy")}</div>
                          <div style={{ fontSize: 11, color: "#9ca3af" }}>{format(new Date(receipt.received_at), "HH:mm")}</div>
                        </td>
                        <td style={{ verticalAlign: "top", width: "25%", paddingRight: 16 }}>
                          {receipt.supplier_name ? (
                            <>
                              <div style={S.label}>Supplier</div>
                              <div style={S.value}>{receipt.supplier_name}</div>
                            </>
                          ) : receipt.reference_number ? (
                            <>
                              <div style={S.label}>PO / Reference</div>
                              <div style={S.mono}>{receipt.reference_number}</div>
                            </>
                          ) : (
                            <>
                              <div style={S.label}>Created</div>
                              <div style={S.value}>{format(new Date(receipt.created_at), "MMM d, yyyy")}</div>
                            </>
                          )}
                        </td>
                        <td style={{ verticalAlign: "top", width: "25%" }}>
                          {receipt.supplier_name && receipt.reference_number ? (
                            <>
                              <div style={S.label}>PO / Reference</div>
                              <div style={S.mono}>{receipt.reference_number}</div>
                            </>
                          ) : receipt.created_by_name ? (
                            <>
                              <div style={S.label}>Received by</div>
                              <div style={S.value}>{receipt.created_by_name}</div>
                            </>
                          ) : null}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* ── Extra row for fields that didn't fit ── */}
                {(receipt.supplier_name && receipt.reference_number && receipt.created_by_name) && (
                  <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 16 }}>
                    <tbody>
                      <tr>
                        <td style={{ verticalAlign: "top", width: "25%", paddingRight: 16 }}>
                          <div style={S.label}>Received by</div>
                          <div style={S.value}>{receipt.created_by_name}</div>
                        </td>
                        <td style={{ verticalAlign: "top", width: "25%", paddingRight: 16 }}>
                          <div style={S.label}>Created</div>
                          <div style={S.value}>{format(new Date(receipt.created_at), "MMM d, yyyy HH:mm")}</div>
                        </td>
                        <td style={{ width: "50%" }}></td>
                      </tr>
                    </tbody>
                  </table>
                )}

                {/* ── Notes ── */}
                {receipt.notes && (
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ ...S.label, marginBottom: 6 }}>Notes</div>
                    <div style={{ fontSize: 12, background: "#f9fafb", padding: "10px 12px", borderRadius: 4, border: "1px solid #e5e7eb", whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
                      {receipt.notes}
                    </div>
                  </div>
                )}

                {/* ── Items table ── */}
                <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
                  <colgroup>
                    <col style={{ width: "6%" }} />
                    <col style={{ width: "48%" }} />
                    <col style={{ width: "22%" }} />
                    <col style={{ width: "12%" }} />
                    <col style={{ width: "12%" }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th style={S.thStyle}>#</th>
                      <th style={S.thStyle}>Product</th>
                      <th style={S.thStyle}>SKU</th>
                      <th style={{ ...S.thStyle, textAlign: "right" }}>Qty</th>
                      <th style={{ ...S.thStyle, textAlign: "right" }}>Unit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => (
                      <tr key={item.id}>
                        <td style={{ ...S.tdStyle, color: "#9ca3af", fontSize: 12 }}>{idx + 1}</td>
                        <td style={{ ...S.tdStyle, fontWeight: 500 }}>{item.product_name}</td>
                        <td style={{ ...S.tdStyle, fontFamily: "'Courier New', Courier, monospace", fontSize: 12, color: "#6b7280" }}>{item.product_sku || "—"}</td>
                        <td style={{ ...S.tdStyle, textAlign: "right", fontWeight: 600 }}>{item.quantity}</td>
                        <td style={{ ...S.tdStyle, textAlign: "right", fontSize: 12, color: "#6b7280" }}>{item.unit_label_snapshot || "pcs"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* ── Totals ── */}
                <table style={{ width: "100%", borderCollapse: "collapse", borderTop: "2px solid #d1d5db" }}>
                  <tbody>
                    <tr>
                      <td style={{ padding: "10px 8px", fontSize: 13, color: "#6b7280" }}>
                        {receipt.total_items} product{receipt.total_items !== 1 ? "s" : ""}
                      </td>
                      <td style={{ padding: "10px 8px", textAlign: "right", fontSize: 15, fontWeight: 700 }}>
                        Total: {receipt.total_quantity} unit{receipt.total_quantity !== 1 ? "s" : ""}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* ── Footer ── */}
                <div style={{ marginTop: 32, paddingTop: 12, borderTop: "1px solid #e5e7eb", textAlign: "center", fontSize: 10, color: "#9ca3af" }}>
                  {business?.name && <span>{business.name} · </span>}
                  Generated on {format(new Date(), "MMM d, yyyy 'at' HH:mm")}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <DialogFooter className="flex-row justify-end gap-2 pt-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleAction}
            disabled={isLoading || !receipt || isGenerating}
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
