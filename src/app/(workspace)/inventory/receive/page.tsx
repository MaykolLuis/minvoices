"use client"

import * as React from "react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import {
  Package,
  Plus,
  Trash2,
  Loader2,
  CalendarIcon,
  PackageCheck,
  Search,
  ScanBarcode,
  X,
  AlertCircle,
  Undo2,
  Save,
  FileText,
  AlertTriangle,
} from "lucide-react"
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import {
  ProductPickerDialog,
  type PickableProduct,
} from "@/components/inventory/product-picker-dialog"

interface Location {
  id: string
  name: string
  code: string | null
  is_active: number
}

interface ReceiveItem {
  id: string
  product: PickableProduct
  quantity: number
}

const DRAFT_KEY = "shipment_receive_draft"

interface DraftData {
  locationId: string
  supplierName: string
  referenceNumber: string
  notes: string
  receivedDate: string
  items: ReceiveItem[]
  savedAt: string
}

export default function ReceiveShipmentPage() {
  const { user } = useCurrentUser()

  // Meta state
  const [locations, setLocations] = React.useState<Location[]>([])
  const [loadingMeta, setLoadingMeta] = React.useState(true)

  // Form state
  const [locationId, setLocationId] = React.useState("")
  const [supplierName, setSupplierName] = React.useState("")
  const [referenceNumber, setReferenceNumber] = React.useState("")
  const [notes, setNotes] = React.useState("")
  const [receivedDate, setReceivedDate] = React.useState<Date>(new Date())
  const [datePickerOpen, setDatePickerOpen] = React.useState(false)

  // Items state
  const [items, setItems] = React.useState<ReceiveItem[]>([])
  const [pickerOpen, setPickerOpen] = React.useState(false)

  // Scanner mode
  const [scannerMode, setScannerMode] = React.useState(false)
  const [scanInput, setScanInput] = React.useState("")
  const [scanError, setScanError] = React.useState("")
  const [scanQuantity, setScanQuantity] = React.useState(1)
  const scanRef = React.useRef<HTMLInputElement>(null)
  const lastScanAction = React.useRef<{ type: "added" | "incremented"; productId: string; prevQty: number; itemId?: string } | null>(null)

  // Submit state
  const [submitting, setSubmitting] = React.useState(false)

  // Draft state
  const [hasDraft, setHasDraft] = React.useState(false)
  const [draftRestoredAt, setDraftRestoredAt] = React.useState<string | null>(null)
  const draftRestored = React.useRef(false)
  const skipAutoSave = React.useRef(false)

  // Duplicate ref warning
  const [dupWarning, setDupWarning] = React.useState<string | null>(null)
  const [dupConfirmOpen, setDupConfirmOpen] = React.useState(false)

  // Check for saved draft on mount
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (raw) setHasDraft(true)
    } catch {}
  }, [])

  // Auto-save draft when form has items
  React.useEffect(() => {
    if (skipAutoSave.current) { skipAutoSave.current = false; return }
    if (items.length === 0) {
      // Don't remove draft when items are empty on initial load
      if (draftRestored.current) {
        localStorage.removeItem(DRAFT_KEY)
        setHasDraft(false)
      }
      return
    }
    const draft: DraftData = {
      locationId,
      supplierName,
      referenceNumber,
      notes,
      receivedDate: receivedDate.toISOString(),
      items,
      savedAt: new Date().toISOString(),
    }
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    setHasDraft(true)
  }, [items, locationId, supplierName, referenceNumber, notes, receivedDate])

  const restoreDraft = React.useCallback(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY)
      if (!raw) return
      const draft: DraftData = JSON.parse(raw)
      if (draft.locationId) setLocationId(draft.locationId)
      if (draft.supplierName) setSupplierName(draft.supplierName)
      if (draft.referenceNumber) setReferenceNumber(draft.referenceNumber)
      if (draft.notes) setNotes(draft.notes)
      if (draft.receivedDate) setReceivedDate(new Date(draft.receivedDate))
      if (draft.items?.length) setItems(draft.items)
      draftRestored.current = true
      setDraftRestoredAt(draft.savedAt)
      toast.success("Draft restored", { description: `Saved ${format(new Date(draft.savedAt), "MMM d 'at' HH:mm")}` })
    } catch {
      toast.error("Failed to restore draft")
    }
  }, [])

  const clearDraft = React.useCallback(() => {
    localStorage.removeItem(DRAFT_KEY)
    setHasDraft(false)
    setDraftRestoredAt(null)
    setItems([])
    setSupplierName("")
    setReferenceNumber("")
    setNotes("")
    setReceivedDate(new Date())
    draftRestored.current = true
    toast.info("Draft cleared")
  }, [])

  // Fetch meta on mount
  React.useEffect(() => {
    fetchMeta()
  }, [])

  const fetchMeta = async () => {
    setLoadingMeta(true)
    try {
      const res = await fetch("/api/inventory-receipts/meta")
      if (res.ok) {
        const data = await res.json()
        setLocations(data.locations || [])
        if (data.defaultLocationId) {
          setLocationId(data.defaultLocationId)
        }
      }
    } catch (err) {
      console.error("Failed to fetch meta:", err)
    } finally {
      setLoadingMeta(false)
    }
  }

  const handleProductsSelected = (products: PickableProduct[]) => {
    setItems((prev) => {
      const existingIds = new Set(prev.map((i) => i.product.id))
      const newItems = products
        .filter((p) => !existingIds.has(p.id))
        .map((p) => ({
          id: crypto.randomUUID(),
          product: p,
          quantity: 1,
        }))
      return [...prev, ...newItems]
    })
  }

  const updateQuantity = (itemId: string, quantity: number) => {
    setItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, quantity: Math.max(0, quantity) } : i))
    )
  }

  const removeItem = (itemId: string) => {
    setItems((prev) => prev.filter((i) => i.id !== itemId))
  }

  const handleScanSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    let raw = scanInput.trim()
    if (!raw) return

    setScanError("")

    // Parse batch format: 5×SKU, 5*SKU, 5xSKU
    let qty = scanQuantity
    const batchMatch = raw.match(/^(\d+)\s*[×xX*]\s*(.+)$/)
    if (batchMatch) {
      qty = parseInt(batchMatch[1], 10) || 1
      raw = batchMatch[2].trim()
    }

    const sku = raw
    if (!sku) return

    try {
      const res = await fetch(`/api/products?search=${encodeURIComponent(sku)}&trackInventoryOnly=true`)
      if (!res.ok) throw new Error("Search failed")
      const data = await res.json()

      const match = (data.products || []).find(
        (p: any) =>
          p.sku?.toLowerCase() === sku.toLowerCase() &&
          p.track_inventory === 1 &&
          (p.type === "physical" || p.type === "product")
      )

      if (!match) {
        setScanError(`No product found with SKU "${sku}"`)
        setScanInput("")
        return
      }

      // If already in list, increment qty
      const existingIdx = items.findIndex((i) => i.product.id === match.id)
      if (existingIdx >= 0) {
        const prevQty = items[existingIdx].quantity
        lastScanAction.current = { type: "incremented", productId: match.id, prevQty }
        setItems((prev) =>
          prev.map((i, idx) =>
            idx === existingIdx ? { ...i, quantity: i.quantity + qty } : i
          )
        )
      } else {
        const newId = crypto.randomUUID()
        lastScanAction.current = { type: "added", productId: match.id, itemId: newId, prevQty: 0 }
        setItems((prev) => [
          ...prev,
          {
            id: newId,
            product: {
              id: match.id,
              name: match.name,
              sku: match.sku,
              stock_on_hand: match.stock_on_hand,
              image_path: match.image_path,
              thumbnail_path: match.thumbnail_path,
              unit_abbreviation: match.unit_abbreviation || null,
              type: match.type,
            },
            quantity: qty,
          },
        ])
      }

      setScanInput("")
      toast.success(`Added ${qty > 1 ? qty + "× " : ""}${match.name}`)
    } catch {
      setScanError("Failed to search for product")
    }

    scanRef.current?.focus()
  }

  const handleUndoLastScan = () => {
    const action = lastScanAction.current
    if (!action) return

    if (action.type === "added" && action.itemId) {
      setItems((prev) => prev.filter((i) => i.id !== action.itemId))
      toast.info("Undo: removed last scanned item")
    } else if (action.type === "incremented") {
      setItems((prev) =>
        prev.map((i) =>
          i.product.id === action.productId ? { ...i, quantity: action.prevQty } : i
        )
      )
      toast.info("Undo: reverted quantity")
    }
    lastScanAction.current = null
  }

  const totalUnits = items.reduce((sum, i) => sum + i.quantity, 0)
  const hasValidItems = items.some((i) => i.quantity > 0)

  // Check for duplicate reference number
  const checkDuplicateRef = React.useCallback(async (ref: string): Promise<boolean> => {
    if (!ref.trim()) return false
    try {
      const res = await fetch(`/api/inventory-receipts?checkRef=${encodeURIComponent(ref.trim())}`)
      if (res.ok) {
        const data = await res.json()
        if (data.exists) {
          setDupWarning(`A shipment with reference "${ref.trim()}" already exists (${data.receipt.receipt_number}). Submitting will create a duplicate.`)
          return true
        }
      }
    } catch {}
    setDupWarning(null)
    return false
  }, [])

  // Debounced duplicate check on reference change
  React.useEffect(() => {
    if (!referenceNumber.trim()) { setDupWarning(null); return }
    const timeout = setTimeout(() => { checkDuplicateRef(referenceNumber) }, 500)
    return () => clearTimeout(timeout)
  }, [referenceNumber, checkDuplicateRef])

  const handleSubmit = async () => {
    if (!locationId) {
      toast.error("Please select a destination location")
      return
    }
    if (!hasValidItems) {
      toast.error("Please add at least one item with quantity > 0")
      return
    }

    // Check duplicate reference before submitting
    if (referenceNumber.trim()) {
      const isDup = await checkDuplicateRef(referenceNumber)
      if (isDup) {
        setDupConfirmOpen(true)
        return
      }
    }

    doSubmit()
  }

  const doSubmit = async () => {
    setSubmitting(true)
    try {
      const res = await fetch("/api/inventory-receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location_id: locationId,
          supplier_name: supplierName || undefined,
          reference_number: referenceNumber || undefined,
          notes: notes || undefined,
          received_at: receivedDate.toISOString(),
          items: items
            .filter((i) => i.quantity > 0)
            .map((i) => ({
              product_id: i.product.id,
              quantity: i.quantity,
              unit_label: i.product.unit_abbreviation || undefined,
            })),
        }),
      })

      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error || "Failed to receive stock")
      }

      const data = await res.json()
      const locName = locations.find((l) => l.id === locationId)?.name || "selected location"

      toast.success(
        `Received ${data.itemCount} item${data.itemCount !== 1 ? "s" : ""} (${data.totalQuantity} units) into ${locName}`,
        { description: `Receipt ${data.receipt.receipt_number}` }
      )

      // Dispatch events for sidebar/other pages to refresh
      window.dispatchEvent(new Event("inventory-changed"))
      window.dispatchEvent(new Event("products-changed"))

      // Clear draft and reset form
      skipAutoSave.current = true
      localStorage.removeItem(DRAFT_KEY)
      setHasDraft(false)
      setDraftRestoredAt(null)
      setDupWarning(null)
      setItems([])
      setSupplierName("")
      setReferenceNumber("")
      setNotes("")
      setReceivedDate(new Date())
    } catch (err: any) {
      toast.error(err.message || "Failed to receive stock")
    } finally {
      setSubmitting(false)
    }
  }

  // Keyboard shortcuts: Ctrl+A = Add Products, Ctrl+S = Submit, Escape = close scanner
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && scannerMode) {
        setScannerMode(false)
        setScanError("")
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "a" && !pickerOpen) {
        e.preventDefault()
        setPickerOpen(true)
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault()
        if (hasValidItems && locationId && !submitting) {
          handleSubmit()
        }
        return
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [scannerMode, pickerOpen, hasValidItems, locationId, submitting]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loadingMeta) {
    return (
      <div className="flex min-h-full flex-col">
        <PageLoader message="Loading shipment form..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Shipments", href: "/inventory/receive" }, { label: "Receive Shipment" }]} />

      <section className="space-y-6 p-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Receive Shipment</h1>
          <p className="text-muted-foreground">Receive multiple products into a location in one operation.</p>
        </div>

        {/* Draft banner */}
        {hasDraft && items.length === 0 && (
          <div className="flex items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 px-4 py-3">
            <FileText className="size-5 text-blue-600 shrink-0" />
            <div className="flex-1 text-sm">
              <span className="font-medium text-blue-900 dark:text-blue-200">You have an unsaved draft.</span>{" "}
              <span className="text-blue-700 dark:text-blue-400">Resume where you left off?</span>
            </div>
            <Button variant="outline" size="sm" onClick={restoreDraft} className="border-blue-300 text-blue-700 hover:bg-blue-100">
              <Save className="mr-1.5 h-3.5 w-3.5" />
              Resume Draft
            </Button>
            <Button variant="ghost" size="sm" onClick={clearDraft} className="text-blue-600 hover:text-blue-800 hover:bg-blue-100">
              Discard
            </Button>
          </div>
        )}

        {/* Draft auto-save indicator */}
        {draftRestoredAt && items.length > 0 && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Save className="size-3.5" />
            Draft auto-saving. You can safely leave and come back.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Items area */}
        <div className="lg:col-span-2 space-y-4">
          {/* Toolbar */}
          <div className="flex items-center gap-2 flex-wrap">
            <Button onClick={() => setPickerOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Products
            </Button>

            <Button
              variant={scannerMode ? "secondary" : "outline"}
              onClick={() => {
                setScannerMode(!scannerMode)
                setScanError("")
                if (!scannerMode) setTimeout(() => scanRef.current?.focus(), 100)
              }}
            >
              <ScanBarcode className="mr-2 h-4 w-4" />
              {scannerMode ? "Scanner On" : "Scanner Mode"}
            </Button>

            {items.length > 0 && (
              <div className="ml-auto flex items-center gap-3 text-sm text-muted-foreground">
                <span>{items.length} line{items.length !== 1 ? "s" : ""}</span>
                <Separator orientation="vertical" className="h-4" />
                <span className="font-medium text-foreground">{totalUnits} unit{totalUnits !== 1 ? "s" : ""}</span>
                <Separator orientation="vertical" className="h-4" />
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-muted-foreground hover:text-destructive"
                  onClick={() => setItems([])}
                >
                  <Trash2 className="mr-1 h-3 w-3" />
                  Remove All
                </Button>
              </div>
            )}
          </div>

          {/* Scanner input */}
          {scannerMode && (
            <div className="space-y-2">
              <form onSubmit={handleScanSubmit} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <ScanBarcode className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    ref={scanRef}
                    placeholder="Scan SKU or type 5×SKU for batch..."
                    value={scanInput}
                    onChange={(e) => { setScanInput(e.target.value); setScanError("") }}
                    className="pl-9 font-mono"
                    autoFocus
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <Label htmlFor="scan-qty" className="text-xs text-muted-foreground whitespace-nowrap">Qty</Label>
                  <Input
                    id="scan-qty"
                    type="number"
                    min={1}
                    value={scanQuantity}
                    onChange={(e) => setScanQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-16 text-center tabular-nums font-mono h-9"
                  />
                </div>
                <Button type="submit" variant="secondary" size="sm">
                  Add
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleUndoLastScan}
                  disabled={!lastScanAction.current}
                  title="Undo last scan"
                >
                  <Undo2 className="h-4 w-4" />
                </Button>
              </form>
              <p className="text-xs text-muted-foreground">
                Tip: Type <code className="bg-muted px-1 rounded">5×OFF-001</code> or <code className="bg-muted px-1 rounded">5*OFF-001</code> to add 5 units at once, or set the Qty field.
              </p>
            </div>
          )}
          {scanError && (
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {scanError}
            </div>
          )}

          {/* Items table */}
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="rounded-full bg-muted p-4 mb-4">
                <Package className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-1">No products added</h3>
              <p className="text-sm text-muted-foreground max-w-sm mb-4">
                Click "Add Products" or press <kbd className="inline-flex items-center rounded border bg-muted px-1.5 py-0.5 text-[10px] font-mono font-medium">Ctrl+A</kbd> to search and select products, or enable Scanner Mode to scan barcodes.
              </p>
              <Button onClick={() => setPickerOpen(true)} variant="outline">
                <Plus className="mr-2 h-4 w-4" />
                Add Products
              </Button>
            </div>
          ) : (
            <div className="rounded-md border bg-background overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-[50px]"></TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead className="w-[100px] text-right">Current Stock</TableHead>
                    <TableHead className="w-[140px] text-center">Quantity</TableHead>
                    <TableHead className="w-[80px] text-center">Unit</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        {item.product.thumbnail_path || item.product.image_path ? (
                          <img
                            src={item.product.thumbnail_path || item.product.image_path || ""}
                            alt={item.product.name}
                            className="size-9 rounded object-cover bg-muted"
                          />
                        ) : (
                          <div className="size-9 rounded bg-muted flex items-center justify-center">
                            <Package className="h-4 w-4 text-muted-foreground" />
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm font-medium">{item.product.name}</p>
                          {item.product.sku && (
                            <p className="text-xs text-muted-foreground font-mono">
                              SKU: {item.product.sku}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm text-muted-foreground">
                        {item.product.stock_on_hand}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          step="any"
                          value={item.quantity || ""}
                          onChange={(e) =>
                            updateQuantity(item.id, parseFloat(e.target.value) || 0)
                          }
                          className="w-[100px] mx-auto text-center tabular-nums"
                        />
                      </TableCell>
                      <TableCell className="text-center text-xs text-muted-foreground">
                        {item.product.unit_abbreviation || "pcs"}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => removeItem(item.id)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Summary footer */}
              <div className="flex items-center justify-between px-4 py-3 border-t bg-muted/30">
                <span className="text-sm text-muted-foreground">
                  {items.length} product{items.length !== 1 ? "s" : ""}
                </span>
                <span className="text-sm font-semibold">
                  Total: {totalUnits} unit{totalUnits !== 1 ? "s" : ""}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right: Shipment details */}
        <div className="space-y-4">
          <Card>
            <CardContent className="pt-6 space-y-4">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Shipment Details
              </h3>

              <div className="space-y-2">
                <Label htmlFor="location">Destination Location *</Label>
                <Select value={locationId} onValueChange={setLocationId}>
                  <SelectTrigger id="location">
                    <SelectValue placeholder="Select location..." />
                  </SelectTrigger>
                  <SelectContent>
                    {locations
                      .filter((l) => l.is_active)
                      .map((l) => (
                        <SelectItem key={l.id} value={l.id}>
                          {l.name}
                          {l.code && ` (${l.code})`}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="received-date">Received Date</Label>
                <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      id="received-date"
                      variant="outline"
                      className={cn("w-full justify-start font-normal", !receivedDate && "text-muted-foreground")}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {receivedDate ? format(receivedDate, "PPP") : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={receivedDate}
                      onSelect={(d) => { if (d) setReceivedDate(d); setDatePickerOpen(false) }}
                      defaultMonth={receivedDate}
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <Separator />

              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Reference (Optional)
              </h3>

              <div className="space-y-2">
                <Label htmlFor="supplier">Supplier Name</Label>
                <Input
                  id="supplier"
                  placeholder="e.g. Acme Supplies"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="reference">Reference / PO Number</Label>
                <Input
                  id="reference"
                  placeholder="e.g. PO-2026-001"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className={dupWarning ? "border-amber-400 focus-visible:ring-amber-300" : ""}
                />
                {dupWarning && (
                  <div className="flex items-start gap-1.5 text-xs text-amber-600">
                    <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
                    <span>{dupWarning}</span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  placeholder="Additional notes about this shipment..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                />
              </div>

              <Separator />

              <Button
                className="w-full"
                size="lg"
                disabled={submitting || !hasValidItems || !locationId}
                onClick={handleSubmit}
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Receiving...
                  </>
                ) : (
                  <>
                    <PackageCheck className="mr-2 h-4 w-4" />
                    Receive Stock
                  </>
                )}
              </Button>

              {!hasValidItems && items.length > 0 && (
                <p className="text-xs text-destructive text-center">
                  At least one item must have a quantity greater than 0
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

        <ProductPickerDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          onSelect={handleProductsSelected}
          excludeIds={items.map((i) => i.product.id)}
        />

        <AlertDialog open={dupConfirmOpen} onOpenChange={setDupConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-2">
                <AlertTriangle className="size-5 text-amber-500" />
                Duplicate Reference Detected
              </AlertDialogTitle>
              <AlertDialogDescription>
                {dupWarning || `A shipment with reference "${referenceNumber.trim()}" already exists. Submitting will create a duplicate receipt.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction className="px-4" onClick={() => { setDupConfirmOpen(false); doSubmit() }}>
                Submit Anyway
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </section>
    </div>
  )
}
