import { cn } from "@/lib/utils"
import { Check, X, Star, Play, Pause, CircleCheck, CircleCheckBig, ArchiveX, Ban, CircleX } from "lucide-react"

const statusConfig = {
  active: { 
    icon: CircleCheckBig, 
    iconClass: "text-green-500 dark:text-green-400",
    text: "Active" 
  },
  inactive: { 
    icon: Ban, 
    iconClass: "text-red-500 dark:text-red-400",
    text: "Inactive" 
  },
  blocked: { 
    icon: CircleX, 
    iconClass: "text-red-600 dark:text-red-400",
    text: "Blocked" 
  },
  archived: { 
    icon: ArchiveX, 
    iconClass: "text-amber-500 dark:text-amber-400",
    text: "Archived" 
  },
  default: { 
    icon: Star, 
    iconClass: "text-blue-500 dark:text-blue-400",
    text: "Default" 
  },
  suspended: { 
    icon: Pause, 
    iconClass: "text-amber-500 dark:text-amber-400",
    text: "Suspended" 
  },
  // For user-specific contexts where active means "play"
  "user-active": { 
    icon: Play, 
    iconClass: "text-green-500 dark:text-green-400",
    text: "Active" 
  },
  // For business selection status
  selected: { 
    icon: CircleCheckBig, 
    iconClass: "fill-green-500 dark:fill-green-400",
    text: "Selected" 
  },
}

interface StatusBadgeProps {
  status: "active" | "inactive" | "blocked" | "archived" | "default" | "suspended" | "user-active" | "selected" | "Active" | "Inactive" | "Blocked" | "Default" | "Suspended" | "User-Active" | "Selected"
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const normalizedStatus = status.toLowerCase()
  const config = statusConfig[normalizedStatus as keyof typeof statusConfig] || statusConfig.inactive
  
  const Icon = config.icon
  
  return (
    <span 
      className={cn(
        "inline-flex items-center justify-center rounded-md border py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 gap-1 transition-[color,box-shadow] overflow-hidden",
        "text-muted-foreground px-1.5",
        className
      )}
    >
      <Icon 
        className={cn("size-3 pointer-events-none", config.iconClass)} 
        fill="currentColor" 
        stroke="none"
      />
      {config.text}
    </span>
  )
}
