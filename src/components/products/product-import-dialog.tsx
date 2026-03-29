"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Upload,
  FileSpreadsheet,
  Download,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  HelpCircle,
} from "lucide-react"
import { cn } from "@/lib/utils"

// ── Constants ──

const PRODUCT_FIELDS = [
  { key: "name", label: "Name", required: true },
  { key: "type", label: "Type", required: true },
  { key: "sku", label: "SKU", required: false },
  { key: "description", label: "Description", required: false },
  { key: "unit_price", label: "Unit Price", required: false },
  { key: "cost_price", label: "Cost Price", required: false },
  { key: "currency_code", label: "Currency Code", required: false },
  { key: "category", label: "Category (by name)", required: false },
  { key: "unit", label: "Unit (by name/abbr)", required: false },
  { key: "tax_rate", label: "Tax Rate (by name/%)", required: false },
  { key: "track_inventory", label: "Track Inventory", required: false },
  { key: "opening_stock_qty", label: "Opening Stock Qty", required: false },
  { key: "opening_stock_location", label: "Opening Stock Location", required: false },
  { key: "is_active", label: "Is Active", required: false },
] as const

const AUTO_MAP_ALIASES: Record<string, string> = {
  name: "name",
  product_name: "name",
  "product name": "name",
  type: "type",
  product_type: "type",
  "product type": "type",
  sku: "sku",
  description: "description",
  desc: "description",
  unit_price: "unit_price",
  price: "unit_price",
  "sell price": "unit_price",
  "selling price": "unit_price",
  cost_price: "cost_price",
  cost: "cost_price",
  "cost price": "cost_price",
  currency_code: "currency_code",
  currency: "currency_code",
  category: "category",
  category_name: "category",
  "category name": "category",
  category_id: "category",
  unit: "unit",
  unit_name: "unit",
  "unit name": "unit",
  unit_id: "unit",
  tax_rate: "tax_rate",
  tax: "tax_rate",
  "tax rate": "tax_rate",
  vat: "tax_rate",
  track_inventory: "track_inventory",
  "track inventory": "track_inventory",
  tracked: "track_inventory",
  opening_stock_qty: "opening_stock_qty",
  "opening stock": "opening_stock_qty",
  "initial stock": "opening_stock_qty",
  stock: "opening_stock_qty",
  opening_stock_location: "opening_stock_location",
  "stock location": "opening_stock_location",
  location: "opening_stock_location",
  is_active: "is_active",
  active: "is_active",
  status: "is_active",
}

// ── CSV Parser ──

function parseCSV(text: string): { headers: string[]; rows: Record<string, string>[] } {
  // Detect delimiter: semicolon if more semicolons than commas in first line
  const firstLine = text.split("\n")[0] || ""
  const commaCount = (firstLine.match(/,/g) || []).length
  const semiCount = (firstLine.match(/;/g) || []).length
  const delimiter = semiCount > commaCount ? ";" : ","

  const lines: string[] = []
  let current = ""
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === "\n" && !inQuotes) {
      lines.push(current)
      current = ""
    } else if (ch === "\r" && !inQuotes) {
      // skip
    } else {
      current += ch
    }
  }
  if (current.trim()) lines.push(current)

  if (lines.length < 1) return { headers: [], rows: [] }

  const splitLine = (line: string): string[] => {
    const cells: string[] = []
    let cell = ""
    let q = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        if (q && line[i + 1] === '"') {
          cell += '"'
          i++
        } else {
          q = !q
        }
      } else if (ch === delimiter && !q) {
        cells.push(cell.trim())
        cell = ""
      } else {
        cell += ch
      }
    }
    cells.push(cell.trim())
    return cells
  }

  const headers = splitLine(lines[0])
  const rows: Record<string, string>[] = []

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue
    const cells = splitLine(lines[i])
    const row: Record<string, string> = {}
    headers.forEach((h, idx) => {
      row[h] = cells[idx] || ""
    })
    rows.push(row)
  }

  return { headers, rows }
}

// ── Validation ──

const VALID_TYPES = ["physical", "service", "digital", "fee", "product"]

interface ValidationResult {
  status: "ok" | "warning" | "error"
  messages: string[]
}

function validateRow(row: Record<string, string>, mapping: Record<string, string>): ValidationResult {
  const msgs: string[] = []
  let status: "ok" | "warning" | "error" = "ok"

  const get = (field: string) => {
    const csvCol = Object.entries(mapping).find(([, v]) => v === field)?.[0]
    return csvCol ? (row[csvCol] || "").trim() : ""
  }

  const name = get("name")
  if (!name) {
    msgs.push("Missing name")
    status = "error"
  }

  const type = get("type").toLowerCase()
  if (!type) {
    msgs.push("Missing type")
    status = "error"
  } else if (!VALID_TYPES.includes(type)) {
    msgs.push(`Invalid type: "${type}"`)
    status = "error"
  }

  const price = get("unit_price")
  if (price && (isNaN(Number(price)) || Number(price) < 0)) {
    msgs.push("Invalid unit_price")
    status = "error"
  }

  const cost = get("cost_price")
  if (cost && (isNaN(Number(cost)) || Number(cost) < 0)) {
    msgs.push("Invalid cost_price")
    status = "error"
  }

  const trackInv = get("track_inventory").toLowerCase()
  if (trackInv && ["true", "1", "yes"].includes(trackInv) && type !== "physical" && type !== "product") {
    msgs.push("track_inventory ignored for non-physical type")
    if (status === "ok") status = "warning"
  }

  if (status === "ok" && msgs.length === 0) {
    msgs.push("Ready to import")
  }

  return { status, messages: msgs }
}

// ── Props ──

interface ProductImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

// ── Component ──

export function ProductImportDialog({ open, onOpenChange, onSuccess }: ProductImportDialogProps) {
  const [step, setStep] = React.useState<1 | 2 | 3 | 4>(1)
  const [csvText, setCsvText] = React.useState<string | null>(null)
  const [fileName, setFileName] = React.useState<string | null>(null)
  const [headers, setHeaders] = React.useState<string[]>([])
  const [rows, setRows] = React.useState<Record<string, string>[]>([])
  const [mapping, setMapping] = React.useState<Record<string, string>>({})  
  const [duplicateMode, setDuplicateMode] = React.useState<"skip" | "replace">("skip")
  const [autoCreateRefs, setAutoCreateRefs] = React.useState(true)
  const [importing, setImporting] = React.useState(false)
  const [importResult, setImportResult] = React.useState<{ summary: any; results: any[] } | null>(null)
  const [existingProducts, setExistingProducts] = React.useState<{ name: string; sku: string | null }[]>([])

  const fileInputRef = React.useRef<HTMLInputElement>(null)

  // Fetch existing products when dialog opens for duplicate detection
  React.useEffect(() => {
    if (open) {
      fetch("/api/products?includeInactive=true")
        .then(r => r.json())
        .then(data => {
          const prods = (data.products || []).map((p: any) => ({ name: p.name, sku: p.sku }))
          setExistingProducts(prods)
        })
        .catch(() => setExistingProducts([]))
    }
  }, [open])

  // Lookup sets for duplicate detection
  const existingNameSet = React.useMemo(() => {
    return new Set(existingProducts.map(p => p.name.toLowerCase()))
  }, [existingProducts])

  const existingSkuSet = React.useMemo(() => {
    return new Set(existingProducts.filter(p => p.sku).map(p => p.sku!.toLowerCase()))
  }, [existingProducts])

  // Reset on close
  React.useEffect(() => {
    if (!open) {
      setStep(1)
      setCsvText(null)
      setFileName(null)
      setHeaders([])
      setRows([])
      setMapping({})
      setDuplicateMode("skip")
      setAutoCreateRefs(true)
      setImporting(false)
      setImportResult(null)
    }
  }, [open])

  // ── File handling ──

  const processFile = (file: File) => {
    if (!file.name.endsWith(".csv")) {
      toast.error("Please select a .csv file")
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("File too large (max 5MB)")
      return
    }
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      if (!text?.trim()) {
        toast.error("File is empty")
        return
      }
      setCsvText(text)
      setFileName(file.name)
      const parsed = parseCSV(text)
      if (parsed.headers.length === 0) {
        toast.error("Could not parse CSV headers")
        return
      }
      setHeaders(parsed.headers)
      setRows(parsed.rows)

      // Auto-map columns
      const autoMapping: Record<string, string> = {}
      for (const csvHeader of parsed.headers) {
        const normalized = csvHeader.toLowerCase().replace(/[_\- ]+/g, "_").trim()
        const match = AUTO_MAP_ALIASES[normalized] || AUTO_MAP_ALIASES[csvHeader.toLowerCase().trim()]
        if (match && !Object.values(autoMapping).includes(match)) {
          autoMapping[csvHeader] = match
        }
      }
      setMapping(autoMapping)

      setStep(2)
    }
    reader.readAsText(file)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) processFile(file)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) processFile(file)
  }

  // ── Mapping ──

  const setFieldMapping = (csvCol: string, productField: string) => {
    setMapping(prev => {
      const next = { ...prev }
      // Remove any existing mapping for this product field
      if (productField !== "__skip__") {
        for (const key of Object.keys(next)) {
          if (next[key] === productField) delete next[key]
        }
      }
      if (productField === "__skip__") {
        delete next[csvCol]
      } else {
        next[csvCol] = productField
      }
      return next
    })
  }

  const isMappingValid = React.useMemo(() => {
    const mappedFields = Object.values(mapping)
    return mappedFields.includes("name") && mappedFields.includes("type")
  }, [mapping])

  // ── Duplicate detection helper ──

  const checkDuplicate = React.useCallback((row: Record<string, string>): "name" | "sku" | null => {
    const getName = () => {
      const csvCol = Object.entries(mapping).find(([, v]) => v === "name")?.[0]
      return csvCol ? (row[csvCol] || "").trim().toLowerCase() : ""
    }
    const getSku = () => {
      const csvCol = Object.entries(mapping).find(([, v]) => v === "sku")?.[0]
      return csvCol ? (row[csvCol] || "").trim().toLowerCase() : ""
    }
    const sku = getSku()
    if (sku && existingSkuSet.has(sku)) return "sku"
    const name = getName()
    if (name && existingNameSet.has(name)) return "name"
    return null
  }, [mapping, existingNameSet, existingSkuSet])

  // ── Preview validation ──

  const previewRows = React.useMemo(() => {
    return rows.slice(0, 50).map((row, idx) => ({
      row,
      rowIndex: idx,
      validation: validateRow(row, mapping),
      duplicate: checkDuplicate(row),
    }))
  }, [rows, mapping, checkDuplicate])

  // Total duplicates across all rows (not just preview)
  const totalDuplicateCount = React.useMemo(() => {
    return rows.filter(row => checkDuplicate(row) !== null).length
  }, [rows, checkDuplicate])

  const validationSummary = React.useMemo(() => {
    let ok = 0, warning = 0, error = 0
    for (const r of previewRows) {
      if (r.validation.status === "ok") ok++
      else if (r.validation.status === "warning") warning++
      else error++
    }
    return { ok, warning, error, total: rows.length }
  }, [previewRows, rows.length])

  // ── Import ──

  const handleImport = async () => {
    setImporting(true)
    try {
      // Build mapped rows
      const mappedRows = rows.map(row => {
        const mapped: Record<string, string> = {}
        for (const [csvCol, field] of Object.entries(mapping)) {
          mapped[field] = row[csvCol] || ""
        }
        return mapped
      })

      const res = await fetch("/api/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: mappedRows,
          options: {
            updateBySku: duplicateMode === "replace",
            updateByName: duplicateMode === "replace",
            skipDuplicates: duplicateMode === "skip",
            autoCreateRefs,
          },
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || "Import failed")
      }

      const data = await res.json()
      setImportResult(data)
      setStep(4)

      if (data.summary.errors === 0) {
        toast.success(`Import complete: ${data.summary.created} created, ${data.summary.updated} updated`)
      } else {
        toast.warning(`Import finished with ${data.summary.errors} errors`)
      }

      onSuccess?.()
    } catch (err: any) {
      toast.error(err.message || "Import failed")
    } finally {
      setImporting(false)
    }
  }

  // ── Helper to get mapped value ──

  const getMappedValue = (row: Record<string, string>, field: string) => {
    const csvCol = Object.entries(mapping).find(([, v]) => v === field)?.[0]
    return csvCol ? row[csvCol] || "" : ""
  }

  // ── Render steps ──

  const renderStep1 = () => (
    <div className="space-y-6 py-4">
      <div className="rounded-lg border border-dashed border-muted-foreground/30 p-8 text-center hover:border-primary/50 transition-colors"
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      >
        <Upload className="size-10 mx-auto text-muted-foreground/50 mb-3" />
        <h3 className="text-sm font-medium mb-1">Drop your CSV file here</h3>
        <p className="text-xs text-muted-foreground mb-4">or click to browse. Max 5MB.</p>
        <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
          <FileSpreadsheet className="size-4 mr-2" />
          Select CSV File
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      <div className="flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-xs text-muted-foreground">or</span>
        <Separator className="flex-1" />
      </div>

      <div className="text-center">
        <Button variant="ghost" size="sm" asChild>
          <a href="/api/products/import/template" download>
            <Download className="size-4 mr-2" />
            Download CSV Template
          </a>
        </Button>
      </div>

      <div className="rounded-lg bg-muted/40 p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-medium">
          <HelpCircle className="size-4 text-muted-foreground" />
          How to import
        </div>
        <ul className="text-xs text-muted-foreground space-y-1 ml-6 list-disc">
          <li>Prepare your products in a spreadsheet (Excel, Google Sheets, etc.)</li>
          <li>Required columns: <strong>name</strong> and <strong>type</strong> (physical/service/digital/fee)</li>
          <li>Optional: sku, description, unit_price, cost_price, category, unit, tax_rate, track_inventory</li>
          <li>Save as CSV and upload here</li>
          <li>You'll map columns, preview results, then confirm the import</li>
        </ul>
      </div>
    </div>
  )

  const renderStep2 = () => (
    <div className="space-y-4 py-2">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">Map CSV Columns → Product Fields</p>
          <p className="text-xs text-muted-foreground">
            {fileName} — {rows.length} rows detected
          </p>
        </div>
        {!isMappingValid && (
          <Badge variant="outline" className="text-amber-600 border-amber-300">
            <AlertTriangle className="size-3 mr-1" />
            Map name & type
          </Badge>
        )}
      </div>

      <ScrollArea className="h-[340px]">
        <div className="space-y-2">
          {headers.map(csvCol => {
            const currentField = mapping[csvCol] || "__skip__"
            const sampleValues = rows.slice(0, 3).map(r => r[csvCol]).filter(Boolean).join(", ")
            return (
              <div key={csvCol} className="flex items-center gap-3 rounded-lg border px-3 py-2.5">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{csvCol}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {sampleValues || "(empty)"}
                  </p>
                </div>
                <ArrowRight className="size-4 text-muted-foreground shrink-0" />
                <Select value={currentField} onValueChange={(v) => setFieldMapping(csvCol, v)}>
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__skip__">— Skip —</SelectItem>
                    {PRODUCT_FIELDS.map(f => {
                      const alreadyMapped = Object.entries(mapping).some(([k, v]) => v === f.key && k !== csvCol)
                      return (
                        <SelectItem key={f.key} value={f.key} disabled={alreadyMapped}>
                          {f.label} {f.required ? "*" : ""}
                          {alreadyMapped ? " (mapped)" : ""}
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>
            )
          })}
        </div>
      </ScrollArea>

      <Separator />

      <div className="space-y-3">
        <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
          <div>
            <p className="text-sm font-medium">Auto-create missing</p>
            <p className="text-[11px] text-muted-foreground">Create categories/units if not found</p>
          </div>
          <Switch checked={autoCreateRefs} onCheckedChange={setAutoCreateRefs} />
        </div>
      </div>
    </div>
  )

  const renderStep3 = () => (
    <div className="space-y-3 py-2">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">Preview Import</p>
          <p className="text-xs text-muted-foreground">
            Showing first {Math.min(50, rows.length)} of {rows.length} rows
          </p>
        </div>
        <div className="flex items-center gap-2">
          {validationSummary.ok > 0 && (
            <Badge variant="secondary" className="text-green-600 gap-1">
              <CheckCircle2 className="size-3" /> {validationSummary.ok}
            </Badge>
          )}
          {validationSummary.warning > 0 && (
            <Badge variant="secondary" className="text-amber-600 gap-1">
              <AlertTriangle className="size-3" /> {validationSummary.warning}
            </Badge>
          )}
          {validationSummary.error > 0 && (
            <Badge variant="secondary" className="text-red-600 gap-1">
              <XCircle className="size-3" /> {validationSummary.error}
            </Badge>
          )}
        </div>
      </div>

      {totalDuplicateCount > 0 && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/30 p-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-500 shrink-0" />
              <p className="text-xs text-amber-700 dark:text-amber-400">
                <strong>{totalDuplicateCount}</strong> of {rows.length} products already exist (matched by name or SKU).
              </p>
            </div>
            <Select value={duplicateMode} onValueChange={(v) => setDuplicateMode(v as "skip" | "replace")}>
              <SelectTrigger className="w-44 h-7 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="skip">Skip duplicates</SelectItem>
                <SelectItem value="replace">Replace existing</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      <ScrollArea className="h-[340px]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">#</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Track Inv.</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead className="w-24">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {previewRows.map((pr) => (
              <TableRow key={pr.rowIndex} className={cn(
                pr.validation.status === "error" && "bg-red-50/50 dark:bg-red-950/20",
                pr.duplicate && duplicateMode === "skip" && "bg-amber-50/40 dark:bg-amber-950/15 opacity-60"
              )}>
                <TableCell className="text-xs text-muted-foreground">{pr.rowIndex + 1}</TableCell>
                <TableCell className="text-sm font-medium max-w-[140px]">
                  <span className="truncate block">{getMappedValue(pr.row, "name") || "—"}</span>
                  {pr.duplicate && (
                    <span className="text-[10px] text-amber-600 dark:text-amber-400">
                      {duplicateMode === "skip" ? "⏭ skip" : "↻ replace"} (by {pr.duplicate})
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-xs">{getMappedValue(pr.row, "type") || "—"}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{getMappedValue(pr.row, "sku") || "—"}</TableCell>
                <TableCell className="text-xs">{getMappedValue(pr.row, "unit_price") || "—"}</TableCell>
                <TableCell className="text-xs">{getMappedValue(pr.row, "category") || "—"}</TableCell>
                <TableCell className="text-xs">{getMappedValue(pr.row, "track_inventory") || "—"}</TableCell>
                <TableCell className="text-xs">{getMappedValue(pr.row, "opening_stock_qty") || "—"}</TableCell>
                <TableCell>
                  {pr.duplicate && duplicateMode === "skip" ? (
                    <Badge variant="outline" className="text-[10px] h-5 text-amber-600 border-amber-300">Skip</Badge>
                  ) : pr.validation.status === "ok" ? (
                    <CheckCircle2 className="size-4 text-green-500" />
                  ) : pr.validation.status === "warning" ? (
                    <div className="flex items-center gap-1" title={pr.validation.messages.join("; ")}>
                      <AlertTriangle className="size-4 text-amber-500" />
                    </div>
                  ) : (
                    <div className="flex items-center gap-1" title={pr.validation.messages.join("; ")}>
                      <XCircle className="size-4 text-red-500" />
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </ScrollArea>

      {validationSummary.error > 0 && (
        <div className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-950/30 p-3">
          <p className="text-xs text-red-700 dark:text-red-400">
            {validationSummary.error} row(s) have errors and will fail during import. Review your CSV or column mapping.
          </p>
        </div>
      )}
    </div>
  )

  const renderStep4 = () => {
    if (!importResult) return null
    const { summary } = importResult
    return (
      <div className="space-y-6 py-4">
        <div className="text-center">
          {summary.errors === 0 ? (
            <CheckCircle2 className="size-12 mx-auto text-green-500 mb-3" />
          ) : (
            <AlertTriangle className="size-12 mx-auto text-amber-500 mb-3" />
          )}
          <h3 className="text-lg font-semibold">
            {summary.errors === 0 ? "Import Complete" : "Import Finished with Errors"}
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            Processed {summary.total} rows
          </p>
        </div>

        <div className="grid grid-cols-4 gap-3">
          <div className="rounded-lg border p-3 text-center">
            <p className="text-2xl font-bold text-green-600">{summary.created}</p>
            <p className="text-xs text-muted-foreground">Created</p>
          </div>
          <div className="rounded-lg border p-3 text-center">
            <p className="text-2xl font-bold text-blue-600">{summary.updated}</p>
            <p className="text-xs text-muted-foreground">Updated</p>
          </div>
          <div className="rounded-lg border p-3 text-center">
            <p className="text-2xl font-bold text-muted-foreground">{summary.skipped}</p>
            <p className="text-xs text-muted-foreground">Skipped</p>
          </div>
          <div className="rounded-lg border p-3 text-center">
            <p className="text-2xl font-bold text-red-600">{summary.errors}</p>
            <p className="text-xs text-muted-foreground">Errors</p>
          </div>
        </div>

        {summary.errors > 0 && (
          <ScrollArea className="h-[200px]">
            <div className="space-y-1">
              {importResult.results
                .filter((r: any) => r.status === "error")
                .slice(0, 50)
                .map((r: any) => (
                  <div key={r.rowIndex} className="flex items-start gap-2 text-xs rounded-md border border-red-200 dark:border-red-800 px-2.5 py-2 bg-red-50/50 dark:bg-red-950/20">
                    <XCircle className="size-3.5 text-red-500 shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">Row {r.rowIndex + 1}:</span>
                    <span className="text-red-700 dark:text-red-400">{r.message}</span>
                  </div>
                ))}
            </div>
          </ScrollArea>
        )}
      </div>
    )
  }

  // ── Step navigation ──

  const stepLabels = ["Upload CSV", "Map Columns", "Preview", "Result"]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="size-5" />
            Import Products from CSV
          </DialogTitle>
          <DialogDescription className="sr-only">
            Step {step} of {stepLabels.length}: {stepLabels[step - 1]}
          </DialogDescription>
          <div className="flex items-center gap-1 mt-2">
            {stepLabels.map((label, idx) => (
              <React.Fragment key={label}>
                {idx > 0 && <span className="inline-block h-px w-4 bg-border" />}
                <Badge
                  variant={step === idx + 1 ? "default" : step > idx + 1 ? "secondary" : "outline"}
                  className={cn(
                    "text-[10px] h-5",
                    step > idx + 1 && "text-green-600"
                  )}
                >
                  {step > idx + 1 ? <CheckCircle2 className="size-2.5 mr-0.5" /> : null}
                  {label}
                </Badge>
              </React.Fragment>
            ))}
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
          {step === 4 && renderStep4()}
        </div>

        <DialogFooter className="flex-row justify-between border-t pt-3">
          <div>
            {step > 1 && step < 4 && (
              <Button variant="ghost" size="sm" onClick={() => setStep((step - 1) as any)}>
                <ArrowLeft className="size-4 mr-1" />
                Back
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {step === 4 ? (
              <Button size="sm" onClick={() => onOpenChange(false)}>
                Done
              </Button>
            ) : step === 3 ? (
              <Button
                size="sm"
                onClick={handleImport}
                disabled={importing}
              >
                {importing ? (
                  <Loader2 className="size-4 mr-2 animate-spin" />
                ) : (
                  <CheckCircle2 className="size-4 mr-2" />
                )}
                {importing ? "Importing..." : `Import ${duplicateMode === "skip" ? rows.length - totalDuplicateCount : rows.length} Products`}
              </Button>
            ) : step === 2 ? (
              <Button
                size="sm"
                onClick={() => setStep(3)}
                disabled={!isMappingValid}
              >
                Preview
                <ArrowRight className="size-4 ml-1" />
              </Button>
            ) : null}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
