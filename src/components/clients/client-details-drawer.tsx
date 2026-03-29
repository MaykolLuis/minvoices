"use client"

import * as React from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { StatusBadge } from "@/components/ui/status-badge"
import { ClientPurchaseHistoryDrawer } from "@/components/clients/client-purchase-history-drawer"
import { RecentPurchases } from "@/components/clients/recent-purchases"
import { InvoicePreviewDrawer } from "@/components/ui/invoice-preview-drawer"
import {
  Mail,
  Phone,
  MapPin,
  Calendar,
  Building2,
  FileText,
  Star,
  Coins,
} from "lucide-react"
import { TierBadge } from "@/components/ui/tier-badge"
import { Badge } from "@/components/ui/badge"
import { Tag } from "lucide-react"

interface Client {
  id: string
  name: string
  company_name: string | null
  email: string | null
  phone: string | null
  address_line: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string | null
  identification_number: string | null
  vat_number: string | null
  notes: string | null
  is_favorite?: number
  created_at: string
  updated_at: string
  archived_at?: string | null
  status?: "active" | "inactive" | "blocked" | "archived"
  tier_id?: string | null
  tier_name?: string | null
  tier_discount_percentage?: number | null
  tags?: Array<{ id?: string; name: string; color: string }>
  image_path?: string | null
  thumbnail_path?: string | null
}

interface ClientDetailsDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  client: Client | null
  onEditClick?: () => void
  canEdit?: boolean
}

export function ClientDetailsDrawer({ open, onOpenChange, client, onEditClick, canEdit = true }: ClientDetailsDrawerProps) {
  const [isPurchaseHistoryDrawerOpen, setIsPurchaseHistoryDrawerOpen] = React.useState(false)
  const [recentPurchases, setRecentPurchases] = React.useState<any[]>([])
  const [isLoadingPurchases, setIsLoadingPurchases] = React.useState(false)
  const [previewInvoiceId, setPreviewInvoiceId] = React.useState<string | null>(null)

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })
  }

  const fetchRecentPurchases = async () => {
    if (!client) return
    
    setIsLoadingPurchases(true)
    try {
      const response = await fetch(`/api/clients/${client.id}/purchases?limit=5`)
      if (response.ok) {
        const data = await response.json()
        setRecentPurchases(data.purchases || [])
      }
    } catch (error) {
      console.error("Failed to fetch recent purchases:", error)
    } finally {
      setIsLoadingPurchases(false)
    }
  }

  React.useEffect(() => {
    if (open && client) {
      fetchRecentPurchases()
    }
  }, [open, client])

  if (!client) return null

  const fullAddress = [client.address_line, client.city, client.state, client.postal_code, client.country]
    .filter(Boolean)
    .join(", ")

  const location = client.country ? `${client.country}${client.city ? `, ${client.city}` : ""}` : "—"
  const status = client.archived_at ? "archived" : "active"
  const isFavorite = client.is_favorite === 1

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[90vw] sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-6 py-5 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <SheetTitle className="text-lg font-semibold">Client Details</SheetTitle>
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                #{client.id.slice(0, 8)}
              </span>
            </div>
          </div>
          <SheetDescription className="sr-only">
            View details for {client.name}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">
            <section className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Client Information</h3>
              <div className="flex gap-4">
                {client.image_path ? (
                  <img
                    src={client.image_path}
                    alt={client.name}
                    className="h-14 w-14 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center shrink-0">
                    <span className="text-xl font-semibold text-muted-foreground">
                      {client.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="text-base font-semibold truncate">{client.name}</h4>
                    {isFavorite && (
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400 shrink-0" />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5" />
                      {client.phone || "No phone"}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5" />
                      {client.email || "No email"}
                    </span>
                  </div>
                </div>
              </div>

              {client.company_name && (
                <div className="bg-muted/50 rounded-lg p-3 border">
                  <span className="text-xs text-muted-foreground block mb-1">Company</span>
                  <p className="text-sm font-medium">{client.company_name}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground">Favorite</span>
                  <div className="flex items-center gap-1.5">
                    <Star className={`h-4 w-4 ${isFavorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
                    <span className="text-sm font-medium">{isFavorite ? "Yes" : "No"}</span>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground">Status</span>
                  <div>
                    <StatusBadge status={status} />
                  </div>
                </div>
              </div>

              {client.tags && client.tags.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground">Tags</span>
                  <div className="flex flex-wrap gap-1.5">
                    {client.tags.map((tag) => (
                      <Badge
                        key={tag.id || tag.name}
                        variant="outline"
                        className="text-xs border-0"
                        style={{
                          backgroundColor: `${tag.color}20`,
                          color: tag.color,
                        }}
                      >
                        {tag.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="text-xs text-muted-foreground">
                  Pricing Tier
                </span>
                <div>
                  {client.tier_name ? (
                    <TierBadge 
                      tierName={client.tier_name} 
                      discountPercentage={client.tier_discount_percentage} 
                    />
                  ) : (
                    <span className="text-sm text-muted-foreground">No tier assigned</span>
                  )}
                </div>
              </div>
            </section>

            <Separator />

            <section className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Account Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <MapPin className="h-3 w-3" />
                    Location
                  </span>
                  <p className="text-sm font-medium">{location}</p>
                </div>
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Calendar className="h-3 w-3" />
                    Client Since
                  </span>
                  <p className="text-sm font-medium">
                    {formatDate(client.created_at)}
                  </p>
                </div>
              </div>

              {fullAddress && (
                <div className="space-y-1.5">
                  <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Building2 className="h-3 w-3" />
                    Address
                  </span>
                  <p className="text-sm font-medium">{fullAddress}</p>
                </div>
              )}
            </section>

            {(client.identification_number || client.vat_number) && (
              <>
                <Separator />
                <section className="space-y-4">
                  <h3 className="text-sm font-medium text-foreground">Business Information</h3>
                  <div className="grid grid-cols-2 gap-4">
                    {client.identification_number && (
                      <div className="space-y-1.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <FileText className="h-3 w-3" />
                          ID Number (IČ)
                        </span>
                        <p className="text-sm font-medium font-mono">{client.identification_number}</p>
                      </div>
                    )}
                    {client.vat_number && (
                      <div className="space-y-1.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                          <FileText className="h-3 w-3" />
                          VAT Number (DIČ)
                        </span>
                        <p className="text-sm font-medium font-mono">{client.vat_number}</p>
                      </div>
                    )}
                  </div>
                </section>
              </>
            )}

            {client.notes && (
              <>
                <Separator />
                <section className="space-y-4">
                  <h3 className="text-sm font-medium text-foreground">Notes</h3>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{client.notes}</p>
                </section>
              </>
            )}

            <Separator />

            <section className="space-y-4">
              <RecentPurchases
                purchases={recentPurchases}
                clientName={client.name}
                onViewAll={() => setIsPurchaseHistoryDrawerOpen(true)}
                onViewPurchase={(purchaseId) => {
                  setPreviewInvoiceId(purchaseId)
                }}
              />
            </section>
          </div>
        </div>

        <div className="border-t p-4 flex items-center justify-end gap-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {canEdit && onEditClick && (
            <Button onClick={() => {
              onOpenChange(false)
              onEditClick()
            }}>
              Edit Client
            </Button>
          )}
        </div>

        <ClientPurchaseHistoryDrawer
          open={isPurchaseHistoryDrawerOpen}
          onOpenChange={setIsPurchaseHistoryDrawerOpen}
          client={client ? { id: client.id, name: client.name } : null}
        />

        <InvoicePreviewDrawer
          open={!!previewInvoiceId}
          onOpenChange={(open) => { if (!open) setPreviewInvoiceId(null) }}
          invoiceId={previewInvoiceId}
        />
      </SheetContent>
    </Sheet>
  )
}
