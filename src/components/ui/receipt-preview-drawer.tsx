"use client"

import * as React from "react"
import { format } from "date-fns"
import { Loader2, Package, MapPin, User, Calendar, Hash, X, ExternalLink } from "lucide-react"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer"
import { Button } from "@/components/ui/button"
import { PageLoader } from "@/components/ui/page-loader"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import Link from "next/link"

interface ReceiptItem {
  id: string
  product_id: string
  product_name: string
  product_sku: string | null
  product_image: string | null
  quantity: number
  unit_label_snapshot: string | null
}

interface ReceiptDetail {
  id: string
  receipt_number: string
  reference_number: string | null
  supplier_name: string | null
  notes: string | null
  received_at: string
  created_at: string
  location_name: string
  location_id: string
  total_items: number
  total_quantity: number
  status: string
  created_by_name: string | null
}

interface ReceiptPreviewDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  receiptId: string | null
}

export function ReceiptPreviewDrawer({ open, onOpenChange, receiptId }: ReceiptPreviewDrawerProps) {
  const [loading, setLoading] = React.useState(false)
  const [receipt, setReceipt] = React.useState<ReceiptDetail | null>(null)
  const [items, setItems] = React.useState<ReceiptItem[]>([])
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!open || !receiptId) {
      setReceipt(null)
      setItems([])
      setError(null)
      return
    }

    const fetchReceipt = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`/api/inventory-receipts/${receiptId}`)
        if (!res.ok) throw new Error("Receipt not found")
        const data = await res.json()
        setReceipt(data.receipt)
        setItems(data.items || [])
      } catch (err: any) {
        setError(err.message || "Failed to load receipt")
      } finally {
        setLoading(false)
      }
    }

    fetchReceipt()
  }, [open, receiptId])

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[85vh]">
        <DrawerHeader className="flex flex-row items-center justify-between pb-2">
          <div>
            <DrawerTitle>
              {receipt?.receipt_number || "Shipment Details"}
            </DrawerTitle>
            <DrawerDescription>
              {receipt ? `Received on ${format(new Date(receipt.received_at), "MMM d, yyyy")}` : "Loading shipment details..."}
            </DrawerDescription>
          </div>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon" className="shrink-0">
              <X className="size-4" />
            </Button>
          </DrawerClose>
        </DrawerHeader>

        <ScrollArea className="flex-1 overflow-auto px-4 pb-2">
          {loading ? (
            <PageLoader message="Loading shipment..." />
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          ) : receipt ? (
            <div className="max-w-2xl mx-auto space-y-5 py-4">
              {/* Summary */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mb-0.5">
                    <Hash className="size-3" /> Receipt Number
                  </p>
                  <p className="text-sm font-medium">{receipt.receipt_number}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mb-0.5">
                    <MapPin className="size-3" /> Location
                  </p>
                  <p className="text-sm font-medium">{receipt.location_name}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mb-0.5">
                    <Calendar className="size-3" /> Received
                  </p>
                  <p className="text-sm font-medium">{format(new Date(receipt.received_at), "MMM d, yyyy · HH:mm")}</p>
                </div>
                {receipt.created_by_name && (
                  <div>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mb-0.5">
                      <User className="size-3" /> Received by
                    </p>
                    <p className="text-sm font-medium">{receipt.created_by_name}</p>
                  </div>
                )}
                {receipt.supplier_name && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-0.5">Supplier</p>
                    <p className="text-sm font-medium">{receipt.supplier_name}</p>
                  </div>
                )}
                {receipt.reference_number && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-0.5">Reference</p>
                    <p className="text-sm font-medium font-mono">{receipt.reference_number}</p>
                  </div>
                )}
              </div>

              {receipt.notes && (
                <>
                  <Separator />
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Notes</p>
                    <p className="text-sm">{receipt.notes}</p>
                  </div>
                </>
              )}

              <Separator />

              {/* Totals */}
              <div className="flex items-center gap-4">
                <Badge variant="outline" className="text-xs gap-1">
                  <Package className="size-3" />
                  {receipt.total_items} product{receipt.total_items !== 1 ? "s" : ""}
                </Badge>
                <Badge variant="outline" className="text-xs font-mono tabular-nums">
                  {receipt.total_quantity} units total
                </Badge>
              </div>

              {/* Items table */}
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Product</TableHead>
                      <TableHead className="w-[100px] text-right">Qty</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{item.product_name}</p>
                            {item.product_sku && (
                              <p className="text-xs text-muted-foreground font-mono">{item.product_sku}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="font-mono text-sm font-semibold tabular-nums text-green-600">
                            +{item.quantity}
                          </span>
                          {item.unit_label_snapshot && (
                            <span className="text-xs text-muted-foreground ml-1">{item.unit_label_snapshot}</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          ) : null}
        </ScrollArea>

        {receipt && !loading && (
          <DrawerFooter className="flex-row justify-end gap-2 border-t pt-3">
            <Button variant="outline" size="sm" asChild>
              <Link href="/inventory/receive/history">
                <ExternalLink className="size-3.5 mr-1.5" />
                All Shipments
              </Link>
            </Button>
          </DrawerFooter>
        )}
      </DrawerContent>
    </Drawer>
  )
}
