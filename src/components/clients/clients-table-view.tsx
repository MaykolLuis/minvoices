"use client"

import React, { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import {
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Star,
  MoreHorizontal,
  Eye,
  Send,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { StatusBadge } from "@/components/ui/status-badge"
import { TierBadge } from "@/components/ui/tier-badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import Link from "next/link"

interface Client {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  thumbnail_path?: string | null
  company_name?: string | null
  city?: string | null
  country?: string | null
  is_favorite?: number
  status?: "active" | "inactive" | "blocked" | "archived"
  created_at?: string
  tier_name?: string | null
  tier_discount_percentage?: number | null
  tags?: Array<{ id: string; name: string; color: string }>
}

interface ClientsTableViewProps {
  clients: Client[]
  onRefresh?: () => void
  pageSize?: number
  selectedIds?: Set<string>
  onSelectionChange?: (ids: Set<string>) => void
}

type SortField = "name" | "location" | "tier" | "status" | "created"
type SortDir = "asc" | "desc"

const PAGE_SIZE = 20

export function ClientsTableView({ clients, pageSize = PAGE_SIZE, selectedIds, onSelectionChange }: ClientsTableViewProps) {
  const router = useRouter()
  const [page, setPage] = useState(1)
  const [sortField, setSortField] = useState<SortField>("name")
  const [sortDir, setSortDir] = useState<SortDir>("asc")
  const [internalSelected, setInternalSelected] = useState<Set<string>>(new Set())

  const selected = selectedIds ?? internalSelected
  const setSelected = onSelectionChange ?? setInternalSelected

  React.useEffect(() => { setPage(1) }, [clients.length])

  const sorted = useMemo(() => {
    return [...clients].sort((a, b) => {
      let cmp = 0
      const locA = a.country ? `${a.country}${a.city ? `, ${a.city}` : ""}` : ""
      const locB = b.country ? `${b.country}${b.city ? `, ${b.city}` : ""}` : ""
      switch (sortField) {
        case "name": cmp = (a.name || "").localeCompare(b.name || ""); break
        case "location": cmp = locA.localeCompare(locB); break
        case "tier": cmp = (a.tier_name || "").localeCompare(b.tier_name || ""); break
        case "status": cmp = (a.status || "").localeCompare(b.status || ""); break
        case "created": cmp = (a.created_at || "").localeCompare(b.created_at || ""); break
      }
      return sortDir === "asc" ? cmp : -cmp
    })
  }, [clients, sortField, sortDir])

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize
    return sorted.slice(start, start + pageSize)
  }, [sorted, page, pageSize])

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(d => d === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDir("asc")
    }
  }

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return null
    return sortDir === "asc"
      ? <ChevronUp className="size-3.5 shrink-0 opacity-60" />
      : <ChevronDown className="size-3.5 shrink-0 opacity-60" />
  }

  const allPageSelected = paginated.length > 0 && paginated.every(c => selected.has(c.id))
  const somePageSelected = paginated.some(c => selected.has(c.id))

  const toggleAll = () => {
    const next = new Set(selected)
    if (allPageSelected) {
      paginated.forEach(c => next.delete(c.id))
    } else {
      paginated.forEach(c => next.add(c.id))
    }
    setSelected(next)
  }

  const toggleOne = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  if (clients.length === 0) return null

  return (
    <div className="space-y-4 pb-16">
      <div className="overflow-hidden rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-[38px]">
                <Checkbox
                  checked={allPageSelected || (somePageSelected && "indeterminate")}
                  onCheckedChange={toggleAll}
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead className="w-[280px]">
                <button className="flex items-center gap-1.5 -m-1 p-1 hover:bg-accent rounded" onClick={() => toggleSort("name")}>
                  Name <SortIcon field="name" />
                </button>
              </TableHead>
              <TableHead className="w-[180px]">
                <button className="flex items-center gap-1.5 -m-1 p-1 hover:bg-accent rounded" onClick={() => toggleSort("location")}>
                  Location <SortIcon field="location" />
                </button>
              </TableHead>
              <TableHead className="w-[180px]">Tags</TableHead>
              <TableHead className="w-[120px]">
                <button className="flex items-center gap-1.5 -m-1 p-1 hover:bg-accent rounded" onClick={() => toggleSort("tier")}>
                  Pricing Tier <SortIcon field="tier" />
                </button>
              </TableHead>
              <TableHead className="w-[80px]">
                <button className="flex items-center gap-1.5 -m-1 p-1 hover:bg-accent rounded" onClick={() => toggleSort("status")}>
                  Status <SortIcon field="status" />
                </button>
              </TableHead>
              <TableHead className="w-[60px]">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginated.map(client => {
              const initials = client.name
                .split(" ")
                .map(n => n[0])
                .join("")
                .toUpperCase()
                .slice(0, 2)
              const isSelected = selected.has(client.id)

              return (
                <TableRow
                  key={client.id}
                  className="group cursor-pointer"
                  data-state={isSelected && "selected"}
                  onClick={() => toggleOne(client.id)}
                >
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => toggleOne(client.id)}
                      aria-label={`Select ${client.name}`}
                    />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      {client.thumbnail_path ? (
                        <img
                          src={client.thumbnail_path}
                          alt={client.name}
                          className="size-8 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="size-8 rounded-full bg-muted flex items-center justify-center shrink-0 text-xs font-medium">
                          {initials}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium text-foreground truncate">{client.name}</span>
                          {client.is_favorite === 1 && (
                            <Star className="size-3.5 text-amber-500 fill-amber-500 shrink-0" />
                          )}
                        </div>
                        {client.email && (
                          <p className="text-xs text-muted-foreground truncate">{client.email}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-muted-foreground">
                      {client.country
                        ? `${client.country}${client.city ? `, ${client.city}` : ""}`
                        : "—"
                      }
                    </span>
                  </TableCell>
                  <TableCell>
                    {client.tags && client.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1 items-center">
                        {client.tags.slice(0, 2).map((tag) => (
                          <Badge
                            key={tag.id}
                            variant="outline"
                            className="text-xs border-0"
                            style={{
                              backgroundColor: `${tag.color}20`,
                              color: tag.color,
                            }}
                          >
                            {tag.name}
                          </Badge>
                        ))}
                        {client.tags.length > 2 && (
                          <span className="text-xs text-muted-foreground font-medium">+{client.tags.length - 2}</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {client.tier_name ? (
                      <TierBadge tierName={client.tier_name} discountPercentage={client.tier_discount_percentage} />
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={client.status || "active"} />
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8">
                          <MoreHorizontal className="size-4" />
                          <span className="sr-only">Actions</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem asChild>
                          <Link href={`/clients/${client.id}`}>
                            <Eye className="mr-2 size-4" /> View details
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem asChild>
                          <Link href={`/invoices/new?clientId=${client.id}`}>
                            <Send className="mr-2 size-4" /> Send invoice
                          </Link>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      {/* Sticky footer bar */}
      {clients.length > 0 && (
        <div className="fixed bottom-0 right-0 z-40 flex items-center justify-between px-6 py-3 border-t bg-background/95 backdrop-blur-sm shadow-[0_-2px_10px_rgba(0,0,0,0.05)]" style={{ left: 'var(--sidebar-width, 16rem)' }}>
          <div className="flex items-center gap-3">
            <p className="text-xs text-muted-foreground">
              {clients.length} client{clients.length !== 1 ? "s" : ""}
              {totalPages > 1 && <> · Page {page} of {totalPages}</>}
            </p>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="size-7" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}>
                  <ChevronLeft className="size-3.5" />
                </Button>
                {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                  let pageNum: number
                  if (totalPages <= 7) {
                    pageNum = i + 1
                  } else if (page <= 4) {
                    pageNum = i + 1
                  } else if (page >= totalPages - 3) {
                    pageNum = totalPages - 6 + i
                  } else {
                    pageNum = page - 3 + i
                  }
                  return (
                    <Button
                      key={pageNum}
                      variant={pageNum === page ? "default" : "outline"}
                      size="icon"
                      className="size-7 text-xs"
                      onClick={() => setPage(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  )
                })}
                <Button variant="outline" size="icon" className="size-7" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            )}
          </div>

          {/* Right: selection + action */}
          <div className="flex items-center gap-3">
            {selected.size > 0 && (
              <>
                <div className="flex items-center gap-1.5">
                  <Users className="size-3.5 text-muted-foreground" />
                  <span className="text-sm font-medium">{selected.size} selected</span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())} className="h-7 gap-1 text-xs">
                  Clear
                </Button>
                {selected.size === 1 && (
                  <Button
                    size="sm"
                    onClick={() => {
                      const clientId = Array.from(selected)[0]
                      router.push(`/invoices/new?clientId=${clientId}`)
                    }}
                    className="gap-1.5"
                  >
                    <Send className="size-3.5" />
                    Send invoice
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
