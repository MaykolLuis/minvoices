"use client"

import * as React from "react"
import { format } from "date-fns"
import { PageHeader } from "@/components/page-header"
import { ActivityItem } from "@/components/dashboard/activity-item"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import {
  ChevronLeft, ChevronRight, CalendarIcon, Search, Filter,
  Loader2, X,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface ActivityEntry {
  id: string
  action: string
  details: string | null
  created_at: string
  user_id: string
  user_name: string
  user_email: string
  user_thumbnail: string | null
  user_role: string
}

interface ActivityUser {
  id: string
  name: string
  email: string
}

const ALL_VALUE = "__all__"

const ENTITY_TYPES = [
  { value: ALL_VALUE, label: "All Types" },
  { value: "invoice", label: "Invoices" },
  { value: "product", label: "Products" },
  { value: "client", label: "Clients" },
  { value: "shipment", label: "Shipments" },
  { value: "stock", label: "Stock" },
  { value: "bundle", label: "Bundles" },
  { value: "order", label: "Orders" },
  { value: "user", label: "Users" },
]

export default function ActivityPage() {
  const [entries, setEntries] = React.useState<ActivityEntry[]>([])
  const [users, setUsers] = React.useState<ActivityUser[]>([])
  const [loading, setLoading] = React.useState(true)
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [totalPages, setTotalPages] = React.useState(1)
  const pageSize = 20

  // Filters
  const [entityType, setEntityType] = React.useState(ALL_VALUE)
  const [userId, setUserId] = React.useState(ALL_VALUE)
  const [search, setSearch] = React.useState("")
  const [searchInput, setSearchInput] = React.useState("")
  const [dateFrom, setDateFrom] = React.useState<Date | undefined>()
  const [dateTo, setDateTo] = React.useState<Date | undefined>()

  const fetchData = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("pageSize", String(pageSize))
      if (entityType && entityType !== ALL_VALUE) params.set("entityType", entityType)
      if (userId && userId !== ALL_VALUE) params.set("userId", userId)
      if (search) params.set("search", search)
      if (dateFrom) params.set("dateFrom", dateFrom.toISOString().split("T")[0])
      if (dateTo) params.set("dateTo", dateTo.toISOString().split("T")[0])

      const res = await fetch(`/api/dashboard/activity?${params}`)
      const data = await res.json()
      setEntries(data.entries || [])
      setTotal(data.total || 0)
      setTotalPages(data.totalPages || 1)
      if (data.users) setUsers(data.users)
    } catch (err) {
      console.error("Failed to fetch activity:", err)
    } finally {
      setLoading(false)
    }
  }, [page, entityType, userId, search, dateFrom, dateTo])

  React.useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleSearch = () => {
    setSearch(searchInput)
    setPage(1)
  }

  const clearFilters = () => {
    setEntityType(ALL_VALUE)
    setUserId(ALL_VALUE)
    setSearch("")
    setSearchInput("")
    setDateFrom(undefined)
    setDateTo(undefined)
    setPage(1)
  }

  const hasFilters = (entityType && entityType !== ALL_VALUE) || (userId && userId !== ALL_VALUE) || search || dateFrom || dateTo

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Activity" }]} />
      <div className="flex flex-1 flex-col gap-4 p-4">

        {/* ── Filters ── */}
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Search */}
              <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search activity..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                    className="pl-8 h-8 text-sm"
                  />
                </div>
                <Button variant="outline" size="sm" className="h-8" onClick={handleSearch}>
                  <Search className="size-3.5" />
                </Button>
              </div>

              {/* Entity type */}
              <Select value={entityType} onValueChange={(v) => { setEntityType(v); setPage(1) }}>
                <SelectTrigger className="w-[140px] h-8 text-xs">
                  <Filter className="size-3 mr-1.5" />
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  {ENTITY_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* User filter */}
              {users.length > 0 && (
                <Select value={userId} onValueChange={(v) => { setUserId(v); setPage(1) }}>
                  <SelectTrigger className="w-[160px] h-8 text-xs">
                    <SelectValue placeholder="All Users" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>All Users</SelectItem>
                    {users.map(u => (
                      <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}

              {/* Date from */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className={cn("h-8 text-xs", dateFrom && "text-foreground")}>
                    <CalendarIcon className="size-3 mr-1.5" />
                    {dateFrom ? format(dateFrom, "MMM d, yyyy") : "From"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={dateFrom}
                    onSelect={(d) => { setDateFrom(d || undefined); setPage(1) }}
                  />
                </PopoverContent>
              </Popover>

              {/* Date to */}
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className={cn("h-8 text-xs", dateTo && "text-foreground")}>
                    <CalendarIcon className="size-3 mr-1.5" />
                    {dateTo ? format(dateTo, "MMM d, yyyy") : "To"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={dateTo}
                    onSelect={(d) => { setDateTo(d || undefined); setPage(1) }}
                  />
                </PopoverContent>
              </Popover>

              {hasFilters && (
                <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={clearFilters}>
                  <X className="size-3 mr-1" /> Clear
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* ── Activity List ── */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium">
                Activity Log
                <span className="text-muted-foreground ml-2 font-normal">({total} entries)</span>
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-[52px] rounded-lg" />
                ))}
              </div>
            ) : entries.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No activity found.</p>
            ) : (
              <div className="divide-y">
                {entries.map((entry) => (
                  <ActivityItem
                    key={entry.id}
                    action={entry.action}
                    details={entry.details}
                    createdAt={entry.created_at}
                    userName={entry.user_name}
                    userThumbnail={entry.user_thumbnail}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ── Pagination ── */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Page {page} of {totalPages} · {total} total entries
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-3.5" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                disabled={page >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              >
                <ChevronRight className="size-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
