"use client"

import * as React from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  Mail,
  Phone,
  MapPin,
  Building2,
  FileText,
  Globe,
  User,
  StickyNote,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { Client } from "@/lib/db"

interface ClientContactInfoProps {
  client: Client
  className?: string
}

interface DetailRowProps {
  icon: React.ElementType
  label: string
  sublabel?: string
  value: React.ReactNode
  valueAlign?: "left" | "right"
  className?: string
}

function DetailRow({ icon: Icon, label, sublabel, value, valueAlign = "right", className }: DetailRowProps) {
  return (
    <div className={cn("flex items-start gap-3 py-3", className)}>
      <div className="rounded-md bg-muted p-1.5 mt-0.5">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {sublabel && <p className="text-xs text-muted-foreground">{sublabel}</p>}
      </div>
      <div className={cn("text-right", valueAlign === "left" && "text-left")}>
        {typeof value === "string" ? (
          <p className="text-sm font-medium">{value}</p>
        ) : (
          value
        )}
      </div>
    </div>
  )
}

export function ClientContactInfo({ client, className }: ClientContactInfoProps) {
  const hasAddress = client.address_line || client.city || client.state || client.postal_code || client.country
  const hasContactInfo = client.email || client.phone || hasAddress
  const hasBusinessInfo = client.company_name || client.identification_number || client.vat_number

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="h-4 w-4 text-muted-foreground" />
          Client Details
        </CardTitle>
        <CardDescription>Contact and business information</CardDescription>
      </CardHeader>
      <CardContent>
        {/* Two-column layout on larger screens */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Contact Information Column */}
          <div>
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Contact Information
            </h4>
            <div className="space-y-0 divide-y">
              {client.email && (
                <DetailRow
                  icon={Mail}
                  label="Email"
                  sublabel="Primary contact"
                  value={
                    <a 
                      href={`mailto:${client.email}`}
                      className="text-sm font-medium text-primary hover:underline"
                    >
                      {client.email}
                    </a>
                  }
                />
              )}

              {client.phone && (
                <DetailRow
                  icon={Phone}
                  label="Phone"
                  sublabel="Direct line"
                  value={
                    <a 
                      href={`tel:${client.phone}`}
                      className="text-sm font-medium"
                    >
                      {client.phone}
                    </a>
                  }
                />
              )}

              {hasAddress && (
                <DetailRow
                  icon={MapPin}
                  label="Address"
                  sublabel="Billing address"
                  value={
                    <div className="text-sm font-medium text-right">
                      {client.address_line && <span className="block">{client.address_line}</span>}
                      {(client.city || client.postal_code) && (
                        <span className="block">{[client.city, client.postal_code].filter(Boolean).join(", ")}</span>
                      )}
                      {client.country && <span className="block text-muted-foreground">{client.country}</span>}
                    </div>
                  }
                />
              )}

              {!hasContactInfo && (
                <div className="py-4 text-center">
                  <p className="text-sm text-muted-foreground">No contact information</p>
                </div>
              )}
            </div>
          </div>

          {/* Business Information Column */}
          <div>
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Business Information
            </h4>
            <div className="space-y-0 divide-y">
              {client.company_name && (
                <DetailRow
                  icon={Building2}
                  label="Company"
                  sublabel="Organization"
                  value={client.company_name}
                />
              )}

              {client.identification_number && (
                <DetailRow
                  icon={FileText}
                  label="ID Number (IČO)"
                  sublabel="Business ID"
                  value={
                    <span className="font-mono text-sm">{client.identification_number}</span>
                  }
                />
              )}

              {client.vat_number && (
                <DetailRow
                  icon={Globe}
                  label="VAT Number (DIČ)"
                  sublabel="Tax ID"
                  value={
                    <span className="font-mono text-sm">{client.vat_number}</span>
                  }
                />
              )}

              {!hasBusinessInfo && (
                <div className="py-4 text-center">
                  <p className="text-sm text-muted-foreground">No business information</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Notes Section */}
        {client.notes && (
          <>
            <Separator className="my-6" />
            <div>
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                <StickyNote className="h-3 w-3" />
                Notes
              </h4>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap bg-muted/30 rounded-lg p-3">
                {client.notes}
              </p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
