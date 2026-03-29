import { cn } from "@/lib/utils"

const roleBadges: Record<string, string> = {
  owner: "bg-amber-100 text-amber-900",
  admin: "bg-sky-100 text-sky-900",
  employee: "bg-slate-200 text-slate-800",
}

interface RoleBadgeProps {
  role: string
  className?: string
}

export function RoleBadge({ role, className }: RoleBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-1 text-xs font-medium",
        roleBadges[role] || "bg-gray-100 text-gray-800",
        className
      )}
    >
      {role.charAt(0).toUpperCase() + role.slice(1)}
    </span>
  )
}
