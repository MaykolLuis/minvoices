"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Download, FileText, Loader2 } from "lucide-react"
import { toast } from "sonner"
import {
  type LocationExportData,
  type ExportConfig,
  type ExportColumnConfig,
  DEFAULT_EXPORT_CONFIG,
  fetchLocationExportData,
  exportLocationCsv,
  exportLocationPdf,
} from "@/lib/location-export"

// ─── Presets ────────────────────────────────────────────────────────

interface Preset {
  label: string
  description: string
  config: ExportConfig
}

const PRESETS: Preset[] = [
  {
    label: "Full Report",
    description: "All columns, summary, margin & warnings",
    config: DEFAULT_EXPORT_CONFIG,
  },
  {
    label: "Products & Quantities",
    description: "Product list with SKU and quantities only",
    config: {
      columns: { product: true, sku: true, qty: true, costPrice: false, salesPrice: false, costValue: false, salesValue: false },
      showSummary: true,
      showMargin: false,
      showWarnings: false,
    },
  },
  {
    label: "Stock Value (Cost)",
    description: "Products with cost prices and cost values",
    config: {
      columns: { product: true, sku: true, qty: true, costPrice: true, salesPrice: false, costValue: true, salesValue: false },
      showSummary: true,
      showMargin: false,
      showWarnings: true,
    },
  },
  {
    label: "Sales Value",
    description: "Products with sales prices and sales values",
    config: {
      columns: { product: true, sku: false, qty: true, costPrice: false, salesPrice: true, costValue: false, salesValue: true },
      showSummary: true,
      showMargin: false,
      showWarnings: false,
    },
  },
  {
    label: "Cost vs Sales",
    description: "Compare cost and sales values with margin",
    config: {
      columns: { product: true, sku: false, qty: true, costPrice: false, salesPrice: false, costValue: true, salesValue: true },
      showSummary: true,
      showMargin: true,
      showWarnings: true,
    },
  },
]

// ─── Column definitions ─────────────────────────────────────────────

const COLUMN_DEFS: { key: keyof ExportColumnConfig; label: string }[] = [
  { key: "product", label: "Product Name" },
  { key: "sku", label: "SKU" },
  { key: "qty", label: "Quantity" },
  { key: "costPrice", label: "Cost Price" },
  { key: "salesPrice", label: "Sales Price" },
  { key: "costValue", label: "Cost Value" },
  { key: "salesValue", label: "Sales Value" },
]

// ─── Component ──────────────────────────────────────────────────────

interface LocationExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  locationId: string | null
  locationName?: string
}

export function LocationExportDialog({
  open,
  onOpenChange,
  locationId,
  locationName,
}: LocationExportDialogProps) {
  const [config, setConfig] = React.useState<ExportConfig>(DEFAULT_EXPORT_CONFIG)
  const [exporting, setExporting] = React.useState<"csv" | "pdf" | null>(null)
  const [cachedData, setCachedData] = React.useState<LocationExportData | null>(null)
  const [fetching, setFetching] = React.useState(false)

  // Reset config when dialog opens
  React.useEffect(() => {
    if (open) {
      setConfig(DEFAULT_EXPORT_CONFIG)
      setCachedData(null)
    }
  }, [open])

  // Pre-fetch data when dialog opens
  React.useEffect(() => {
    if (open && locationId && !cachedData) {
      setFetching(true)
      fetchLocationExportData(locationId)
        .then(d => setCachedData(d))
        .catch(() => {})
        .finally(() => setFetching(false))
    }
  }, [open, locationId, cachedData])

  const toggleColumn = (key: keyof ExportColumnConfig) => {
    // Don't allow disabling product (always need at least one identifier)
    if (key === "product") return
    setConfig(prev => ({
      ...prev,
      columns: { ...prev.columns, [key]: !prev.columns[key] },
    }))
  }

  const applyPreset = (preset: Preset) => {
    setConfig(preset.config)
  }

  const getData = async (): Promise<LocationExportData> => {
    if (cachedData) return cachedData
    if (!locationId) throw new Error("No location")
    const data = await fetchLocationExportData(locationId)
    setCachedData(data)
    return data
  }

  const handleExportCsv = async () => {
    setExporting("csv")
    try {
      const data = await getData()
      exportLocationCsv(data, config)
      toast.success(`Exported ${data.products.length} products to CSV`)
      onOpenChange(false)
    } catch {
      toast.error("Failed to export CSV")
    }
    setExporting(null)
  }

  const handleExportPdf = async () => {
    setExporting("pdf")
    try {
      const data = await getData()
      await exportLocationPdf(data, config)
      toast.success("PDF downloaded")
      onOpenChange(false)
    } catch {
      toast.error("Failed to export PDF")
    }
    setExporting(null)
  }

  const enabledColCount = Object.values(config.columns).filter(Boolean).length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export Location Inventory</DialogTitle>
          <DialogDescription>
            {locationName || "Location"} — choose what to include in the export.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          {/* Presets */}
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Quick Presets</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map(preset => {
                const isActive = JSON.stringify(preset.config) === JSON.stringify(config)
                return (
                  <button
                    key={preset.label}
                    onClick={() => applyPreset(preset)}
                    className={`text-xs px-2.5 py-1.5 rounded-md border transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background hover:bg-accent border-border"
                    }`}
                    title={preset.description}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </div>

          <Separator />

          {/* Table Columns */}
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Table Columns</p>
            <div className="grid grid-cols-2 gap-2.5">
              {COLUMN_DEFS.map(col => (
                <div key={col.key} className="flex items-center gap-2">
                  <Switch
                    id={`col-${col.key}`}
                    checked={config.columns[col.key]}
                    onCheckedChange={() => toggleColumn(col.key)}
                    disabled={col.key === "product"}
                    className="scale-75"
                  />
                  <Label htmlFor={`col-${col.key}`} className="text-sm cursor-pointer">
                    {col.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Sections */}
          <div>
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Sections</p>
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Switch
                  id="show-summary"
                  checked={config.showSummary}
                  onCheckedChange={(v) => setConfig(prev => ({ ...prev, showSummary: v }))}
                  className="scale-75"
                />
                <Label htmlFor="show-summary" className="text-sm cursor-pointer">Summary cards</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="show-margin"
                  checked={config.showMargin}
                  onCheckedChange={(v) => setConfig(prev => ({ ...prev, showMargin: v }))}
                  className="scale-75"
                />
                <Label htmlFor="show-margin" className="text-sm cursor-pointer">Potential margin</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="show-warnings"
                  checked={config.showWarnings}
                  onCheckedChange={(v) => setConfig(prev => ({ ...prev, showWarnings: v }))}
                  className="scale-75"
                />
                <Label htmlFor="show-warnings" className="text-sm cursor-pointer">Missing cost warnings</Label>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-row gap-2 sm:justify-between">
          <p className="text-xs text-muted-foreground self-center">
            {enabledColCount} column{enabledColCount !== 1 ? "s" : ""} selected
            {fetching && " · Loading data..."}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={!!exporting || fetching}>
              {exporting === "csv" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-2 h-3.5 w-3.5" />}
              CSV
            </Button>
            <Button size="sm" onClick={handleExportPdf} disabled={!!exporting || fetching}>
              {exporting === "pdf" ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <FileText className="mr-2 h-3.5 w-3.5" />}
              PDF
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
