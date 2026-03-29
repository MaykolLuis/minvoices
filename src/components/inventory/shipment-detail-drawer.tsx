"use client"

import * as React from "react"
import { format } from "date-fns"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import { PageLoader } from "@/components/ui/page-loader"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Package,
  MapPin,
  User,
  CalendarIcon,
  Truck,
  Hash,
  Loader2,
  StickyNote,
  Archive,
  ArchiveRestore,
  Printer,
  Download,
} from "lucide-react"
import { toast } from "sonner"
import { ArchiveShipmentDialog } from "./archive-shipment-dialog"
import { ShipmentReceiptDialog } from "./shipment-receipt-dialog"

interface ReceiptItem {
  id: string
  product_id: string
  product_name: string
  product_sku: string | null
  product_image: string | null
  quantity: number
  unit_label_snapshot: string | null
}

interface Receipt {
  id: string
  receipt_number: string | null
  location_id: string
  location_name: string
  supplier_name: string | null
  reference_number: string | null
  notes: string | null
  received_at: string
  status: string
  total_items: number
  total_quantity: number
  created_by: string | null
  created_by_name: string | null
  created_by_email: string | null
  created_by_image: string | null
  created_at: string
  archived_at: string | null
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { dot: string; text: string; label: string }> = {
    completed: { dot: "bg-green-500", text: "text-green-700 dark:text-green-400", label: "Completed" },
    archived: { dot: "bg-muted-foreground", text: "text-muted-foreground", label: "Archived" },
  }
  const c = config[status] || { dot: "bg-blue-500", text: "text-blue-700 dark:text-blue-400", label: status }
  return (
    <Badge variant="outline" className="gap-1.5 font-medium">
      <span className={`size-1.5 rounded-full ${c.dot}`} />
      <span className={c.text}>{c.label}</span>
    </Badge>
  )
}

interface ShipmentDetailDrawerProps {
  receiptId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onArchived?: () => void
}

export function ShipmentDetailDrawer({
  receiptId,
  open,
  onOpenChange,
  onArchived,
}: ShipmentDetailDrawerProps) {
  const [receipt, setReceipt] = React.useState<Receipt | null>(null)
  const [items, setItems] = React.useState<ReceiptItem[]>([])
  const [loading, setLoading] = React.useState(false)
  const [archiveDialogOpen, setArchiveDialogOpen] = React.useState(false)
  const [receiptDialogOpen, setReceiptDialogOpen] = React.useState(false)
  const [receiptDialogMode, setReceiptDialogMode] = React.useState<"pdf" | "print">("pdf")

  React.useEffect(() => {
    if (open && receiptId) {
      fetchDetail(receiptId)
    } else {
      setReceipt(null)
      setItems([])
    }
  }, [open, receiptId])

  const fetchDetail = async (id: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/inventory-receipts/${id}`)
      if (res.ok) {
        const data = await res.json()
        setReceipt(data.receipt)
        setItems(data.items || [])
      }
    } catch (err) {
      console.error("Failed to fetch shipment detail:", err)
    } finally {
      setLoading(false)
    }
  }

  const handleArchiveSuccess = () => {
    if (receiptId) fetchDetail(receiptId)
    onArchived?.()
  }

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
          {/* Header */}
          <SheetHeader className="px-6 py-5 border-b">
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full border bg-muted">
                <Truck className="h-4 w-4 text-muted-foreground" />
              </div>
              <div>
                <SheetTitle className="text-lg font-semibold">
                  {receipt?.receipt_number || "Shipment Detail"}
                </SheetTitle>
                <SheetDescription className="text-sm text-muted-foreground">
                  {receipt
                    ? `${receipt.total_items} item${receipt.total_items !== 1 ? "s" : ""} · ${receipt.total_quantity} unit${receipt.total_quantity !== 1 ? "s" : ""}`
                    : "Loading..."}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          {/* Scrollable body */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <PageLoader message="Loading shipment details..." />
            ) : !receipt ? (
              <div className="flex items-center justify-center py-16 text-sm text-muted-foreground">
                Shipment not found
              </div>
            ) : (
              <div className="space-y-5 px-6 py-5">
                {/* Status */}
                <StatusBadge status={receipt.status} />

                {/* Details grid */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" />
                      <span className="font-medium">Location</span>
                    </div>
                    <p>{receipt.location_name}</p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <CalendarIcon className="h-3.5 w-3.5" />
                      <span className="font-medium">Received</span>
                    </div>
                    <p>{format(new Date(receipt.received_at), "PPP")}</p>
                  </div>

                  {receipt.supplier_name && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Truck className="h-3.5 w-3.5" />
                        <span className="font-medium">Supplier</span>
                      </div>
                      <p>{receipt.supplier_name}</p>
                    </div>
                  )}

                  {receipt.reference_number && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Hash className="h-3.5 w-3.5" />
                        <span className="font-medium">PO / Reference</span>
                      </div>
                      <p className="font-mono text-xs">{receipt.reference_number}</p>
                    </div>
                  )}

                  {receipt.created_by_name && (
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <User className="h-3.5 w-3.5" />
                        <span className="font-medium">Received by</span>
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Avatar className="size-6">
                          {receipt.created_by_image && (
                            <AvatarImage src={receipt.created_by_image} alt={receipt.created_by_name} />
                          )}
                          <AvatarFallback className="text-[10px] font-medium bg-primary/10 text-primary">
                            {getInitials(receipt.created_by_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="text-sm leading-tight">{receipt.created_by_name}</p>
                          {receipt.created_by_email && (
                            <p className="text-[10px] text-muted-foreground leading-tight truncate">{receipt.created_by_email}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <CalendarIcon className="h-3.5 w-3.5" />
                      <span className="font-medium">Created</span>
                    </div>
                    <p>{format(new Date(receipt.created_at), "PPP p")}</p>
                  </div>
                </div>

                {/* Notes */}
                {receipt.notes && (
                  <>
                    <Separator />
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <StickyNote className="h-3.5 w-3.5" />
                        <span className="font-medium">Notes</span>
                      </div>
                      <p className="text-sm bg-muted/50 rounded-md p-3 whitespace-pre-wrap">{receipt.notes}</p>
                    </div>
                  </>
                )}

                <Separator />

                {/* Items table */}
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold">Items Received</h3>
                  <div className="rounded-md border overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="hover:bg-transparent">
                          <TableHead className="w-[40px]"></TableHead>
                          <TableHead>Product</TableHead>
                          <TableHead className="w-[80px] text-right">Qty</TableHead>
                          <TableHead className="w-[60px] text-center">Unit</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {items.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell className="py-2">
                              {item.product_image ? (
                                <img
                                  src={item.product_image}
                                  alt={item.product_name}
                                  className="size-8 rounded object-cover bg-muted"
                                />
                              ) : (
                                <div className="size-8 rounded bg-muted flex items-center justify-center">
                                  <Package className="h-3.5 w-3.5 text-muted-foreground" />
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="py-2">
                              <p className="text-sm font-medium">{item.product_name}</p>
                              {item.product_sku && (
                                <p className="text-xs text-muted-foreground font-mono">
                                  {item.product_sku}
                                </p>
                              )}
                            </TableCell>
                            <TableCell className="text-right tabular-nums font-medium py-2">
                              {item.quantity}
                            </TableCell>
                            <TableCell className="text-center text-xs text-muted-foreground py-2">
                              {item.unit_label_snapshot || "pcs"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <div className="flex items-center justify-between px-4 py-2.5 border-t bg-muted/30 text-sm">
                      <span className="text-muted-foreground">{items.length} product{items.length !== 1 ? "s" : ""}</span>
                      <span className="font-semibold">Total: {receipt.total_quantity} unit{receipt.total_quantity !== 1 ? "s" : ""}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          {receipt && (
            <div className="border-t px-6 py-4 flex items-center justify-between bg-background">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { setReceiptDialogMode("print"); setReceiptDialogOpen(true) }}
                >
                  <Printer className="mr-2 h-3.5 w-3.5" />
                  Print
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => { setReceiptDialogMode("pdf"); setReceiptDialogOpen(true) }}
                >
                  <Download className="mr-2 h-3.5 w-3.5" />
                  PDF
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setArchiveDialogOpen(true)}
                >
                  {receipt.status === "archived" ? (
                    <ArchiveRestore className="mr-2 h-3.5 w-3.5" />
                  ) : (
                    <Archive className="mr-2 h-3.5 w-3.5" />
                  )}
                  {receipt.status === "archived" ? "Unarchive" : "Archive"}
                </Button>
              </div>
              <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <ArchiveShipmentDialog
        open={archiveDialogOpen}
        onOpenChange={setArchiveDialogOpen}
        shipments={receipt ? [{
          id: receipt.id,
          receipt_number: receipt.receipt_number,
          status: receipt.status,
        }] : []}
        onSuccess={handleArchiveSuccess}
      />

      <ShipmentReceiptDialog
        open={receiptDialogOpen}
        onOpenChange={setReceiptDialogOpen}
        receiptId={receiptId}
        mode={receiptDialogMode}
      />
    </>
  )
}
