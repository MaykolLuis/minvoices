"use client"

import * as React from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  FileText, Truck, ClipboardCheck, Send, Zap,
} from "lucide-react"

const actions = [
  { label: "Create Invoice", href: "/invoices/new", icon: FileText, variant: "default" as const },
  { label: "Receive Shipment", href: "/inventory/receive", icon: Truck, variant: "outline" as const },
  { label: "Run Stock Take", href: "/inventory/stock-take", icon: ClipboardCheck, variant: "outline" as const },
  { label: "Send Reminders", href: "/invoices?filter=overdue", icon: Send, variant: "outline" as const },
]

export function QuickActions() {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Zap className="size-4 text-amber-500" />
          Quick Actions
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-2">
        {actions.map((a) => (
          <Button key={a.label} variant={a.variant} size="sm" className="justify-start h-9" asChild>
            <Link href={a.href}>
              <a.icon className="size-3.5 mr-2" />
              {a.label}
            </Link>
          </Button>
        ))}
      </CardContent>
    </Card>
  )
}
