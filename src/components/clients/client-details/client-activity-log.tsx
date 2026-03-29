"use client"

import * as React from "react"
import { Activity, Loader2, Search, ChevronLeft, ChevronRight } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { PageLoader } from "@/components/ui/page-loader"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { RoleBadge } from "@/components/ui/role-badge"
import { ActionSelect } from "@/components/audit/action-select"

interface ActivityLog {
  id: string
  action: string
  details: string | null
  user_name: string | null
  user_email: string | null
  user_role: string | null
  created_at: string
}

interface ClientActivityLogProps {
  clientId: string
  className?: string
}

const ACTION_OPTIONS = [
  { value: "all", label: "All Actions" },
  { value: "client_created", label: "Created" },
  { value: "client_updated", label: "Updated" },
  { value: "client_favorited", label: "Favorited" },
  { value: "client_unfavorited", label: "Unfavorited" },
  { value: "client_archived", label: "Archived" },
  { value: "client_restored", label: "Restored" },
  { value: "client_tier_changed", label: "Tier Changed" },
  { value: "client_tags_updated", label: "Tags Updated" },
  { value: "client_status_changed", label: "Status Changed" },
  { value: "client_image_updated", label: "Image Updated" },
]

const ROLE_OPTIONS = [
  { value: "all", label: "All roles" },
  { value: "owner", label: "Owner" },
  { value: "admin", label: "Admin" },
  { value: "employee", label: "Employee" },
]

export function ClientActivityLog({ clientId, className }: ClientActivityLogProps) {
  const [logs, setLogs] = React.useState<ActivityLog[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [actionFilter, setActionFilter] = React.useState("all")
  const [roleFilter, setRoleFilter] = React.useState("all")
  const [page, setPage] = React.useState(1)
  const [totalPages, setTotalPages] = React.useState(1)
  const [total, setTotal] = React.useState(0)
  const pageSize = 10

  const fetchLogs = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
      })
      if (search) params.set('search', search)
      if (actionFilter && actionFilter !== 'all') params.set('action', actionFilter)
      if (roleFilter && roleFilter !== 'all') params.set('role', roleFilter)
      
      const response = await fetch(`/api/clients/${clientId}/activity?${params}`)
      if (response.ok) {
        const data = await response.json()
        setLogs(data.logs || [])
        setTotalPages(data.totalPages || 1)
        setTotal(data.total || 0)
      }
    } catch (err) {
      console.error("Failed to fetch activity logs:", err)
    } finally {
      setLoading(false)
    }
  }, [clientId, page, search, actionFilter, roleFilter])

  React.useEffect(() => {
    fetchLogs()
  }, [fetchLogs])

  const handleSearch = (value: string) => {
    setSearch(value)
    setPage(1)
  }

  const handleActionFilter = (value: string) => {
    setActionFilter(value)
    setPage(1)
  }

  const handleRoleFilter = (value: string) => {
    setRoleFilter(value)
    setPage(1)
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-muted-foreground" />
          Activity Log
          {total > 0 && <span className="text-xs text-muted-foreground font-normal">({total})</span>}
        </CardTitle>
        <CardDescription>Recent changes and updates to this client</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Search and Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search activity..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <ActionSelect
            options={ACTION_OPTIONS}
            value={actionFilter}
            onValueChange={handleActionFilter}
            placeholder="All Actions"
            searchPlaceholder="Search actions..."
            className="w-full sm:w-[180px]"
          />
          <Select value={roleFilter} onValueChange={handleRoleFilter}>
            <SelectTrigger className="w-full sm:w-[140px]">
              <SelectValue placeholder="All roles" />
            </SelectTrigger>
            <SelectContent>
              {ROLE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="relative min-h-[300px]">
          {/* Loading overlay */}
          {loading && (
            <div className="absolute inset-0 bg-background/60 flex items-center justify-center z-10">
              <PageLoader message="Loading activity..." />
            </div>
          )}

          {logs.length === 0 && !loading ? (
            <div className="text-center py-8">
              <Activity className="h-10 w-10 mx-auto text-muted-foreground/30 mb-2" />
              <p className="text-sm text-muted-foreground">
                {search || actionFilter !== 'all' || roleFilter !== 'all' ? "No matching activity found." : "No activity recorded yet."}
              </p>
            </div>
          ) : logs.length > 0 ? (
            <>
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Action</TableHead>
                      <TableHead className="w-[35%]">Details</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell>
                          <Badge variant="outline" className="text-xs capitalize">
                            {log.action?.replace(/_/g, ' ').replace('client ', '') || 'Unknown'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm line-clamp-2">{log.details || '-'}</span>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">{log.user_name || log.user_email || 'System'}</span>
                        </TableCell>
                        <TableCell>
                          {log.user_role ? <RoleBadge role={log.user_role} /> : <span className="text-xs text-muted-foreground">-</span>}
                        </TableCell>
                        <TableCell>
                          <span className="text-sm text-muted-foreground whitespace-nowrap">
                            {formatDate(log.created_at)}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm text-muted-foreground">
                    Page {page} of {totalPages} ({total} entries)
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page === 1 || loading}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages || loading}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
