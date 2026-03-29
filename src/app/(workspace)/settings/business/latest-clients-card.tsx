"use client"

import { UserCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"

interface LatestClient {
  id: string
  name: string
  email?: string
  phone?: string
  created_at: string
  invoice_count?: number
  total_spent?: number
  currency_code?: string
  thumbnail_path?: string | null
}

interface LatestClientsCardProps {
  clients: LatestClient[]
  currentUserRole?: "owner" | "admin" | "employee"
}

export function LatestClientsCard({ clients, currentUserRole }: LatestClientsCardProps) {
  const router = useRouter()

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffTime = Math.abs(now.getTime() - date.getTime())
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
    
    if (diffDays === 0) return "Today"
    if (diffDays === 1) return "Yesterday"
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
    return `${Math.floor(diffDays / 30)} months ago`
  }

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2
    }).format(amount)
  }

  if (!clients || clients.length === 0) {
    return (
      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Latest clients</h2>
            <p className="text-sm text-muted-foreground">
              Recent clients added to this business.
            </p>
          </div>
          {(currentUserRole === "owner" || currentUserRole === "admin") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/clients-management/clients")}
              className="text-xs h-8 px-3 text-primary hover:text-primary/80"
            >
              View all
            </Button>
          )}
        </div>
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <UserCheck className="h-10 w-10 text-muted-foreground/50 mb-2" />
          <p className="text-xs text-muted-foreground">No clients yet</p>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold">Latest clients</h2>
          <p className="text-xs text-muted-foreground">
            Recent clients added to this business.
          </p>
        </div>
        {(currentUserRole === "owner" || currentUserRole === "admin") && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/clients-management/clients")}
            className="text-xs h-8 px-3 text-primary hover:text-primary/80"
          >
            View all
          </Button>
        )}
      </div>

      <div className="space-y-2">
        {clients.map((client) => (
          <div
            key={client.id}
            className="flex items-center gap-2 p-2 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors"
          >
            {client.thumbnail_path ? (
              <img
                src={client.thumbnail_path}
                alt={client.name}
                className="w-6 h-6 rounded-full object-cover flex-shrink-0"
              />
            ) : (
              <div className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-medium flex-shrink-0">
                {client.name.charAt(0).toUpperCase()}
              </div>
            )}
            
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{client.name}</p>
              {client.email && (
                <p className="text-xs text-muted-foreground truncate">{client.email}</p>
              )}
            </div>
            
            <div className="text-right flex-shrink-0">
              <p className="text-xs text-muted-foreground">
                {formatDate(client.created_at)}
              </p>
            </div>
          </div>
        ))}
      </div>

      {clients.length > 0 && (
        <div className="mt-3 pt-3 border-t">
          <p className="text-xs text-muted-foreground text-center">
            Latest {clients.length} clients
          </p>
        </div>
      )}
    </div>
  )
}
