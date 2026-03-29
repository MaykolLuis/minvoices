"use client"

import Link from "next/link"
import { Crown, Shield, User } from "lucide-react"
import { cn } from "@/lib/utils"

interface RoleCardProps {
  role: "owner" | "admin" | "employee"
  count: number
  isActive: boolean
}

const roleConfig = {
  owner: {
    icon: Crown,
    label: "Owners",
    color: "text-amber-600",
  },
  admin: {
    icon: Shield,
    label: "Admins",
    color: "text-blue-600",
  },
  employee: {
    icon: User,
    label: "Employees",
    color: "text-emerald-600",
  },
}

export function RoleCard({ role, count, isActive }: RoleCardProps) {
  const config = roleConfig[role]
  const Icon = config.icon

  return (
    <Link
      href={isActive ? "/users/roles" : `/users/roles?role=${role}`}
      className={cn(
        "group flex items-center gap-3 rounded-lg border px-4 py-3 transition-all hover:bg-accent/50",
        isActive && "bg-accent border-primary/20"
      )}
    >
      <div className={cn("flex size-8 items-center justify-center rounded-md bg-muted")}>
        <Icon className={cn("size-4", config.color)} />
      </div>
      <div className="flex-1">
        <span className="text-sm font-medium">{config.label}</span>
      </div>
      <span className="text-lg font-semibold tabular-nums">{count}</span>
    </Link>
  )
}
