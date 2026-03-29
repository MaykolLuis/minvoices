"use client"

import Link from "next/link"
import { ArchiveX, Ban, CircleCheckBig, CircleX, Star } from "lucide-react"
import { cn } from "@/lib/utils"

interface ClientsStatusCardProps {
  status: "active" | "inactive" | "blocked" | "archived" | "vip"
  count: number
  isActive: boolean
}

const statusConfig: Record<ClientsStatusCardProps["status"], { label: string; icon: typeof CircleCheckBig; color: string }> = {
  active: { label: "Active", icon: CircleCheckBig, color: "text-emerald-600" },
  inactive: { label: "Inactive", icon: Ban, color: "text-amber-600" },
  blocked: { label: "Blocked", icon: CircleX, color: "text-red-600" },
  archived: { label: "Archived", icon: ArchiveX, color: "text-slate-600" },
  vip: { label: "VIP", icon: Star, color: "text-amber-500" },
}

export function ClientsStatusCard({ status, count, isActive }: ClientsStatusCardProps) {
  const { label, icon: Icon, color } = statusConfig[status]
  const isDisabled = count === 0

  return (
    <Link
      href={isDisabled ? "#" : isActive ? "/clients-management/status" : `/clients-management/status?status=${status}`}
      aria-disabled={isDisabled}
      onClick={isDisabled ? (event) => event.preventDefault() : undefined}
      className={cn(
        "group flex items-center gap-3 rounded-lg border px-4 py-3 transition-all",
        isDisabled ? "opacity-50 cursor-not-allowed" : "hover:bg-accent/50",
        isActive && "bg-accent border-primary/20",
      )}
    >
      <div className="flex size-9 items-center justify-center rounded-md bg-muted">
        <Icon className={cn("size-4", color)} />
      </div>
      <div className="flex-1">
        <span className="text-sm font-medium">{label}</span>
        <div className="text-xs text-muted-foreground">Clients status</div>
      </div>
      <span className="text-lg font-semibold tabular-nums">{count}</span>
    </Link>
  )
}
