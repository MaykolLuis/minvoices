"use client"

import * as React from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Progress } from "@/components/ui/progress"
import {
  User,
  Building2,
  Pencil,
  Star,
  Tag,
  Percent,
} from "lucide-react"
import type { Client } from "@/lib/db"

interface ClientTag {
  id: string
  name: string
  color: string
}

interface Tier {
  id: string
  name: string
  discount_percentage: number | null
}

interface InvoiceStats {
  invoiceCount: number
  totalSpent: number
  lastOrderDate: string | null
  currencyCode: string | null
}

interface ClientProfileCardProps {
  client: Client
  tags: ClientTag[]
  tier: Tier | null
  invoiceStats?: InvoiceStats | null
  onEdit?: () => void
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function calculateProfileCompletion(client: Client): number {
  const fields = [
    client.name,
    client.email,
    client.phone,
    client.address_line,
    client.city,
    client.country,
    client.company_name,
    client.identification_number,
  ]
  const filledFields = fields.filter((f) => f && f.trim() !== "").length
  return Math.round((filledFields / fields.length) * 100)
}

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency || "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatRelativeDate(dateString: string | null): string {
  if (!dateString) return "-"
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  if (diffDays === 0) return "Today"
  if (diffDays === 1) return "Yesterday"
  if (diffDays < 7) return `${diffDays}d ago`
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
}

export function ClientProfileCard({ client, tags, tier, invoiceStats, onEdit }: ClientProfileCardProps) {
  const profileCompletion = calculateProfileCompletion(client)
  const hasImage = client.image_path || client.thumbnail_path

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        {/* Profile Header */}
        <div className="relative bg-gradient-to-br from-primary/10 via-primary/5 to-background pt-8 pb-12 px-6">
          <div className="flex flex-col items-center">
            <Avatar className="h-24 w-24 border-4 border-background shadow-lg">
              {hasImage ? (
                <AvatarImage 
                  src={client.thumbnail_path || client.image_path || ""} 
                  alt={client.name} 
                />
              ) : null}
              <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                {getInitials(client.name)}
              </AvatarFallback>
            </Avatar>
            
            <div className="mt-4 text-center">
              <div className="flex items-center justify-center gap-2">
                <h3 className="text-lg font-semibold">{client.name}</h3>
                {client.is_favorite === 1 && (
                  <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                )}
              </div>
              {client.company_name && (
                <p className="text-sm text-muted-foreground flex items-center justify-center gap-1 mt-1">
                  <Building2 className="h-3 w-3" />
                  {client.company_name}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-3 divide-x border-b">
          <div className="px-2 py-4 text-center min-w-0">
            <p className="text-2xl font-bold text-primary truncate">{invoiceStats?.invoiceCount ?? 0}</p>
            <p className="text-xs text-muted-foreground">Invoices</p>
          </div>
          <div className="px-2 py-4 text-center min-w-0">
            <p className="text-lg font-bold text-primary truncate" title={formatCurrency(invoiceStats?.totalSpent ?? 0, invoiceStats?.currencyCode || "USD")}>{formatCurrency(invoiceStats?.totalSpent ?? 0, invoiceStats?.currencyCode || "USD")}</p>
            <p className="text-xs text-muted-foreground">Total Spent</p>
          </div>
          <div className="px-2 py-4 text-center min-w-0">
            <p className="text-lg font-bold text-primary truncate">{formatRelativeDate(invoiceStats?.lastOrderDate ?? null)}</p>
            <p className="text-xs text-muted-foreground">Last Order</p>
          </div>
        </div>

        {/* Profile Completion */}
        <div className="p-4 border-b">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium">Profile Completion</span>
            <span className="text-sm text-muted-foreground">{profileCompletion}%</span>
          </div>
          <Progress value={profileCompletion} className="h-2" />
        </div>

        {/* Tier & Tags */}
        <div className="p-4 space-y-4">
          {/* Tier */}
          {tier && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm">
                <Percent className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Pricing Tier</span>
              </div>
              <Badge variant="secondary">
                {tier.name}
                {tier.discount_percentage ? ` (${tier.discount_percentage}% off)` : ""}
              </Badge>
            </div>
          )}

          {/* Tags */}
          {tags.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <Tag className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Tags</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <Badge
                    key={tag.id}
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

          {/* Edit Button */}
          {onEdit && (
            <Button 
              variant="outline" 
              className="w-full mt-2" 
              onClick={onEdit}
            >
              <Pencil className="h-4 w-4 mr-2" />
              Edit Profile
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
