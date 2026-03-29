"use client"

import * as React from "react"
import { Download, Loader2, FileJson, FileSpreadsheet } from "lucide-react"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface BulkExportInvoicesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoiceIds: string[]
  invoiceCount: number
  onExport: (invoiceIds: string[]) => Promise<{ invoices: any[] }>
}

function downloadFile(data: string, filename: string, type: string) {
  const blob = new Blob([data], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function invoicesToCsv(invoices: any[]): string {
  const headers = [
    "Invoice Number",
    "Client Name",
    "Client Email",
    "Total Amount",
    "Currency",
    "Status",
    "Due Date",
    "Created At",
    "Notes",
    "Items Count",
  ]

  const rows = invoices.map(inv => [
    inv.invoice_number,
    inv.client_name || "",
    inv.client_email || "",
    inv.total_amount,
    inv.currency_code || "",
    inv.status || "",
    inv.due_date || "",
    inv.created_at || "",
    (inv.notes || "").replace(/"/g, '""'),
    inv.items?.length || 0,
  ])

  const csvContent = [
    headers.join(","),
    ...rows.map(row =>
      row.map(cell => {
        const str = String(cell)
        return str.includes(",") || str.includes('"') || str.includes("\n")
          ? `"${str}"`
          : str
      }).join(",")
    ),
  ].join("\n")

  return csvContent
}

export function BulkExportInvoicesDialog({
  open,
  onOpenChange,
  invoiceIds,
  invoiceCount,
  onExport,
}: BulkExportInvoicesDialogProps) {
  const [format, setFormat] = React.useState<"csv" | "json">("csv")
  const [isExporting, setIsExporting] = React.useState(false)

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const data = await onExport(invoiceIds)
      const timestamp = new Date().toISOString().slice(0, 10)
      const filename = `invoices-${timestamp}`

      if (format === "json") {
        downloadFile(JSON.stringify(data.invoices, null, 2), `${filename}.json`, "application/json")
      } else {
        downloadFile(invoicesToCsv(data.invoices), `${filename}.csv`, "text/csv")
      }

      onOpenChange(false)
    } catch (err) {
      console.error("Export failed:", err)
    } finally {
      setIsExporting(false)
    }
  }

  const handleClose = (open: boolean) => {
    if (!open) {
      setFormat("csv")
    }
    onOpenChange(open)
  }

  return (
    <AlertDialog open={open} onOpenChange={handleClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <Download className="size-5" />
            Export {invoiceCount} Invoice{invoiceCount !== 1 ? "s" : ""}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Choose a format to export the selected invoice{invoiceCount !== 1 ? "s" : ""}.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="py-2 space-y-3">
          <Label className="text-sm font-medium">Export format</Label>
          <Select value={format} onValueChange={(val) => setFormat(val as "csv" | "json")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="csv">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="size-4" />
                  CSV (Spreadsheet)
                </div>
              </SelectItem>
              <SelectItem value="json">
                <div className="flex items-center gap-2">
                  <FileJson className="size-4" />
                  JSON (Data)
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isExporting}>Cancel</AlertDialogCancel>
          <Button onClick={handleExport} disabled={isExporting} className="px-4">
            {isExporting ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                Exporting...
              </>
            ) : (
              <>
                <Download className="mr-2 size-4" />
                Export
              </>
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
