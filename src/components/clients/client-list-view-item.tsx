"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { 
  MoreVertical, 
  Mail, 
  Phone, 
  ChevronRight, 
  FileText, 
  History, 
  ShoppingBag,
  Send,
  Building,
  Crown,
  Star,
  Globe
} from "lucide-react"
import { StatusBadge } from "@/components/ui/status-badge"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface Client {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  thumbnail_path?: string | null
  company_name?: string | null
  address_line?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country?: string | null
  tier_name?: string | null
  tier_discount_percentage?: number | null
  is_favorite?: number
  status?: "active" | "inactive" | "blocked" | "archived"
}

interface ClientListViewItemProps {
  client: Client
  onViewDetails: (client: Client) => void
  onSendInvoice?: (client: Client) => void
  onViewPurchaseHistory?: (client: Client) => void
  isSelected?: boolean
  onToggleSelect?: (client: Client) => void
}

export function ClientListViewItem({
  client,
  onViewDetails,
  onSendInvoice,
  onViewPurchaseHistory,
  isSelected = false,
  onToggleSelect,
}: ClientListViewItemProps) {
  return (
    <Card
      className={`hover:shadow-md transition-all h-full cursor-pointer ${isSelected ? "border-primary ring-2 ring-primary/20 shadow-md" : ""}`}
      onClick={() => onToggleSelect?.(client)}
    >
      <CardContent className="p-4 h-full flex flex-col">
        {/* Header with Avatar and Actions */}
        <div className="flex items-start gap-3">
          {/* Avatar - Responsive size */}
          {client.thumbnail_path ? (
            <img
              src={client.thumbnail_path}
              alt={client.name}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover flex-shrink-0"
            />
          ) : (
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <span className="text-sm font-medium text-primary">
                {client.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
              </span>
            </div>
          )}

          {/* Name and Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-medium text-sm truncate">{client.name}</h3>
              {client.is_favorite === 1 && (
                <Star className="h-3.5 w-3.5 text-yellow-500 fill-yellow-500 flex-shrink-0" />
              )}
            </div>
            {client.email && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
                <Mail className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">{client.email}</span>
              </div>
            )}
            {client.tier_name && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                <Crown className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">{client.tier_name}</span>
              </div>
            )}
          </div>

          {/* Actions Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 flex-shrink-0 -mt-1 -mr-1" onClick={(e) => e.stopPropagation()}>
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onClick={() => onSendInvoice?.(client)}>
                <Send className="mr-2 h-4 w-4" />
                Send invoice
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onViewPurchaseHistory?.(client)}>
                <ShoppingBag className="mr-2 h-4 w-4" />
                Purchase history
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => onViewDetails(client)}>
                <History className="mr-2 h-4 w-4" />
                View details
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Address Info - Collapsible on small screens */}
        {(client.address_line || client.city || client.country) && (
          <div className="mt-2 text-xs text-muted-foreground">
            <div className="flex items-start gap-1">
              <Globe className="h-3 w-3 flex-shrink-0 mt-0.5" />
              <span className="line-clamp-2">
                {[client.address_line, client.city, client.country].filter(Boolean).join(', ')}
              </span>
            </div>
          </div>
        )}

        {/* Spacer to push footer to bottom */}
        <div className="flex-1 min-h-2" />

        {/* Status Badge */}
        {client.status && (
          <div className="flex justify-end mt-2">
            <StatusBadge status={client.status} />
          </div>
        )}

        {/* Divider */}
        <div className="border-t mt-3 mb-3" />

        {/* Footer: Phone and See Details */}
        <div className="flex items-center justify-between">
          {client.phone ? (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Phone className="h-3 w-3 flex-shrink-0" />
              <span className="truncate max-w-[120px]">{client.phone}</span>
            </div>
          ) : (
            <div className="text-xs text-muted-foreground">No phone</div>
          )}

          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs text-primary font-medium cursor-pointer"
            onClick={(e) => { e.stopPropagation(); onViewDetails(client) }}
          >
            See details
            <ChevronRight className="h-3 w-3 ml-0.5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
