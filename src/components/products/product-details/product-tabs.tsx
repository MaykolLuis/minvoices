"use client"

import * as React from "react"
import {
  FileText,
  DollarSign,
  Image as ImageIcon,
  Activity,
  Receipt,
  Upload,
} from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

interface Product {
  id: string
  name: string
  description?: string | null
  type: "physical" | "product" | "service" | "digital" | "fee"
  default_unit_price: number
  currency_code: string
  tax_rate_name?: string | null
  tax_rate?: number | null
  image_path?: string | null
  created_at?: string
  updated_at?: string
}

interface ProductTabsProps {
  product: Product
  canEdit?: boolean
  onUploadImage?: () => void
  className?: string
}

function formatCurrency(amount: number, currencyCode: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currencyCode,
  }).format(amount)
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function EmptyState({ 
  icon: Icon, 
  title, 
  description,
  action,
}: { 
  icon: React.ElementType
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="rounded-full bg-muted p-4 mb-4">
        <Icon className="h-8 w-8 text-muted-foreground" />
      </div>
      <h3 className="text-lg font-semibold mb-1">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-sm mb-4">{description}</p>
      {action}
    </div>
  )
}

export function ProductTabs({ product, canEdit = false, onUploadImage, className }: ProductTabsProps) {
  return (
    <Tabs defaultValue="pricing-history" className={className}>
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="pricing-history" className="gap-2">
          <DollarSign className="h-4 w-4 hidden sm:block" />
          Pricing History
        </TabsTrigger>
        <TabsTrigger value="activity" className="gap-2">
          <Activity className="h-4 w-4 hidden sm:block" />
          Activity
        </TabsTrigger>
        <TabsTrigger value="invoices" className="gap-2">
          <Receipt className="h-4 w-4 hidden sm:block" />
          Invoices
        </TabsTrigger>
      </TabsList>

      <TabsContent value="pricing-history" className="mt-6">
        <Card>
          <CardHeader>
            <CardTitle>Pricing History</CardTitle>
            <CardDescription>Track price changes for this {product.type} over time</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8">
              <DollarSign className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Pricing History Coming Soon</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                This feature will track all price changes for this product, showing the history of adjustments 
                and the dates when prices were modified.
              </p>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="activity" className="mt-6">
        <Card>
          <CardHeader>
            <CardTitle>Activity Log</CardTitle>
            <CardDescription>
              Recent changes and updates to this {product.type}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {product.updated_at && (
                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-muted p-2">
                    <Activity className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Last updated</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(product.updated_at)}
                    </p>
                  </div>
                </div>
              )}
              {product.created_at && (
                <div className="flex items-start gap-3">
                  <div className="rounded-full bg-muted p-2">
                    <Activity className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Created</p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(product.created_at)}
                    </p>
                  </div>
                </div>
              )}
              <Separator />
              <p className="text-xs text-muted-foreground">
                Detailed activity log with user actions coming soon.
              </p>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="invoices" className="mt-6">
        <Card>
          <CardHeader>
            <CardTitle>Invoice History</CardTitle>
            <CardDescription>
              Invoices that include this {product.type}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={Receipt}
              title="Invoice history coming soon"
              description="Once invoicing is enabled, you'll see which invoices include this product and track revenue generated."
            />
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  )
}
