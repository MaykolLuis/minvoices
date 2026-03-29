"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { FileText, ArrowRight } from "lucide-react"
import { PurchaseHistoryItem } from "@/components/clients/purchase-history-item"

interface Purchase {
  id: string
  invoice_number: string
  total_amount: number
  currency: string
  status: string
  status_color?: string
  issue_date: string
  due_date?: string
}

interface RecentPurchasesProps {
  purchases: Purchase[]
  clientName: string
  onViewAll: () => void
  onViewPurchase: (purchaseId: string) => void
}

export function RecentPurchases({ purchases, clientName, onViewAll, onViewPurchase }: RecentPurchasesProps) {

  if (purchases.length === 0) {
    return (
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <FileText className="h-24 w-24 text-muted-foreground scale-150 mb-2" />
            <p className="text-sm text-muted-foreground">No purchase history found</p>
            <p className="text-xs text-muted-foreground mt-1">
              Invoices will appear here once they're created for {clientName}
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-medium text-foreground">Recent Purchases</h4>
        <Button
          variant="ghost"
          size="sm"
          onClick={onViewAll}
          className="text-xs h-7 px-2"
        >
          View All
          <ArrowRight className="ml-1 h-3 w-3" />
        </Button>
      </div>

      <div className="space-y-2">
        {purchases.map((purchase) => (
          <PurchaseHistoryItem
            key={purchase.id}
            purchase={purchase}
            onView={onViewPurchase}
            compact={true}
          />
        ))}
      </div>

      {purchases.length >= 5 && (
        <Button
          variant="outline"
          size="sm"
          onClick={onViewAll}
          className="w-full"
        >
          View All Purchases
          <ArrowRight className="ml-2 h-4 w-4" />
        </Button>
      )}
    </div>
  )
}
