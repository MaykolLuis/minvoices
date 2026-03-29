"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { useSearchParams } from "next/navigation"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { Download, Loader2, Search, ExternalLink, Filter, X, Users, UserPlus, FolderOpen, SlidersHorizontal } from "lucide-react"
import { exportToCsv } from "@/lib/export-csv"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import Link from "next/link"
import { ClientsListView } from "@/components/clients/clients-list-view"
import { ClientsTableView } from "@/components/clients/clients-table-view"
import { ViewModeSwitcher, type ViewMode } from "@/components/ui/view-mode-switcher"
import { SearchableSelect } from "@/components/ui/searchable-select"
import {
  ClientAdvancedFiltersSheet,
  type ClientAdvancedFilters,
  isEmptyClientFilters,
  countActiveClientFilters,
  getClientFilterChips,
} from "@/components/ui/client-advanced-filters-sheet"
import { cn } from "@/lib/utils"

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
  identification_number?: string | null
  vat_number?: string | null
  notes?: string | null
  is_favorite?: number
  status?: "active" | "inactive" | "blocked" | "archived"
  created_at?: string
  tier_id?: string | null
  tier_name?: string | null
  tier_discount_percentage?: number | null
  tags?: Array<{ id: string; name: string; color: string }>
}

interface Tier {
  id: string
  name: string
  discount_percentage?: number | null
}

interface Tag {
  id: string
  name: string
  color: string
  clientCount?: number
}

export default function ClientsPage() {
  const { user } = useCurrentUser()
  const searchParams = useSearchParams()
  
  const [clients, setClients] = useState<Client[]>([])
  const [filteredClients, setFilteredClients] = useState<Client[]>([])
  const [initialLoading, setInitialLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  
  // Filter states
  const [tiers, setTiers] = useState<Tier[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [selectedTier, setSelectedTier] = useState<string>("all")
  const [selectedTag, setSelectedTag] = useState<string>("all")

  // Sync tag filter from URL search params (sidebar links)
  useEffect(() => {
    const tagFromUrl = searchParams.get("tag")
    if (tagFromUrl) {
      setSelectedTag(tagFromUrl)
    }
  }, [searchParams])
  const [showVipOnly, setShowVipOnly] = useState(false)

  // View mode
  const [viewMode, setViewMode] = useState<ViewMode>("grid")
  const handleViewModeChange = useCallback((mode: ViewMode) => {
    setViewMode(mode)
    fetch("/api/user-preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pageKey: "clients", viewMode: mode }),
    }).catch(() => {})
  }, [])

  // Shared selection state across views
  const [selectedClientIds, setSelectedClientIds] = useState<Set<string>>(new Set())

  // Advanced filters
  const [advancedFiltersOpen, setAdvancedFiltersOpen] = useState(false)
  const [advancedFilters, setAdvancedFilters] = useState<ClientAdvancedFilters>({})

  // Fetch clients
  const fetchClients = useCallback(async () => {
    try {
      setInitialLoading(true)
      setError(null)
      
      const response = await fetch("/api/clients?status=active")
      
      if (!response.ok) {
        throw new Error("Failed to fetch clients")
      }
      
      const data = await response.json()
      setClients(data.clients || [])
      setFilteredClients(data.clients || [])
    } catch (err) {
      console.error("Failed to fetch clients:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch clients")
    } finally {
      setInitialLoading(false)
    }
  }, [])

  // Fetch tiers and tags for filters
  const fetchFilters = useCallback(async () => {
    try {
      const [tiersRes, tagsRes] = await Promise.all([
        fetch("/api/client-tiers"),
        fetch("/api/client-tags"),
      ])
      
      if (tiersRes.ok) {
        const tiersData = await tiersRes.json()
        setTiers(tiersData.tiers || [])
      }
      
      if (tagsRes.ok) {
        const tagsData = await tagsRes.json()
        setTags(tagsData.tags || [])
      }
    } catch (err) {
      console.error("Failed to fetch filters:", err)
    }
  }, [])

  // Load saved preferences
  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const res = await fetch("/api/user-preferences")
        if (res.ok) {
          const prefs = await res.json()
          const clientsPref = prefs.find((p: any) => p.page_key === "clients")
          if (clientsPref?.view_mode) {
            setViewMode(clientsPref.view_mode as ViewMode)
          }
        }
      } catch (err) {
        console.error("Failed to load preferences:", err)
      }
    }
    loadPreferences()
  }, [])

  useEffect(() => {
    fetchClients()
    fetchFilters()
  }, [fetchClients, fetchFilters])

  // Apply filters
  useEffect(() => {
    let result = [...clients]
    
    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      result = result.filter(
        (client) =>
          client.name.toLowerCase().includes(query) ||
          client.email?.toLowerCase().includes(query) ||
          client.company_name?.toLowerCase().includes(query) ||
          client.phone?.includes(query)
      )
    }
    
    // Tier filter
    if (selectedTier !== "all") {
      result = result.filter((client) => client.tier_id === selectedTier)
    }
    
    // Tag filter
    if (selectedTag !== "all") {
      result = result.filter((client) => 
        client.tags?.some((tag) => tag.id === selectedTag)
      )
    }
    
    // VIP filter
    if (showVipOnly) {
      result = result.filter((client) => client.is_favorite === 1)
    }

    // Advanced filters
    if (advancedFilters.status) {
      result = result.filter(c => c.status === advancedFilters.status)
    }
    if (advancedFilters.isFavorite === "yes") {
      result = result.filter(c => c.is_favorite === 1)
    } else if (advancedFilters.isFavorite === "no") {
      result = result.filter(c => c.is_favorite !== 1)
    }
    if (advancedFilters.tierId) {
      result = result.filter(c => c.tier_id === advancedFilters.tierId)
    }
    if (advancedFilters.tagId) {
      result = result.filter(c => c.tags?.some(t => t.id === advancedFilters.tagId))
    }
    if (advancedFilters.country) {
      result = result.filter(c => c.country === advancedFilters.country)
    }
    if (advancedFilters.city) {
      result = result.filter(c => c.city === advancedFilters.city)
    }
    if (advancedFilters.hasEmail === "yes") {
      result = result.filter(c => c.email && c.email.trim().length > 0)
    } else if (advancedFilters.hasEmail === "no") {
      result = result.filter(c => !c.email || c.email.trim().length === 0)
    }
    if (advancedFilters.hasPhone === "yes") {
      result = result.filter(c => c.phone && c.phone.trim().length > 0)
    } else if (advancedFilters.hasPhone === "no") {
      result = result.filter(c => !c.phone || c.phone.trim().length === 0)
    }
    if (advancedFilters.createdFrom) {
      result = result.filter(c => c.created_at && c.created_at >= advancedFilters.createdFrom!)
    }
    if (advancedFilters.createdTo) {
      const to = advancedFilters.createdTo + "T23:59:59"
      result = result.filter(c => c.created_at && c.created_at <= to)
    }
    
    setFilteredClients(result)
  }, [searchQuery, clients, selectedTier, selectedTag, showVipOnly, advancedFilters])

  const clearFilters = () => {
    setSearchQuery("")
    setSelectedTier("all")
    setSelectedTag("all")
    setShowVipOnly(false)
    setAdvancedFilters({})
  }

  const hasActiveFilters = searchQuery || selectedTier !== "all" || selectedTag !== "all" || showVipOnly || !isEmptyClientFilters(advancedFilters)
  const advancedFilterCount = countActiveClientFilters(advancedFilters)

  // Derive unique countries and cities from loaded clients
  const uniqueCountries = useMemo(() => {
    const set = new Set<string>()
    for (const c of clients) {
      if (c.country && c.country.trim()) set.add(c.country.trim())
    }
    return Array.from(set).sort()
  }, [clients])

  const uniqueCities = useMemo(() => {
    const set = new Set<string>()
    for (const c of clients) {
      if (c.city && c.city.trim()) set.add(c.city.trim())
    }
    return Array.from(set).sort()
  }, [clients])

  const advancedChips = getClientFilterChips(advancedFilters, { tiers, tags })

  const handleRemoveAdvancedChip = (key: keyof ClientAdvancedFilters) => {
    const paired: Record<string, (keyof ClientAdvancedFilters)[]> = {
      createdFrom: ["createdFrom", "createdTo"],
    }
    const keysToRemove = paired[key] || [key]
    const next = { ...advancedFilters }
    for (const k of keysToRemove) delete next[k]
    setAdvancedFilters(next)
  }

  if (initialLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Platform" },
            { label: "Clients" },
          ]}
        />
        <PageLoader message="Loading clients..." />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Platform" },
            { label: "Clients" },
          ]}
        />
        <section className="space-y-6 p-6">
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Platform" },
          { label: "Clients" },
        ]}
      />
      <section className="space-y-6 p-6">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Clients</h1>
            <p className="text-sm text-muted-foreground">
              Browse your active clients. Select a client to view details or send an invoice.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" size="sm" className="gap-2" onClick={() => {
              if (filteredClients.length === 0) return
              exportToCsv("clients", filteredClients, [
                { key: "name", header: "Name", accessor: (c: Client) => c.name },
                { key: "email", header: "Email", accessor: (c: Client) => c.email },
                { key: "phone", header: "Phone", accessor: (c: Client) => c.phone },
                { key: "company_name", header: "Company", accessor: (c: Client) => c.company_name },
                { key: "city", header: "City", accessor: (c: Client) => c.city },
                { key: "country", header: "Country", accessor: (c: Client) => c.country },
                { key: "tier_name", header: "Tier", accessor: (c: Client) => c.tier_name },
                { key: "identification_number", header: "ID Number", accessor: (c: Client) => c.identification_number },
                { key: "vat_number", header: "VAT Number", accessor: (c: Client) => c.vat_number },
                { key: "status", header: "Status", accessor: (c: Client) => c.status },
                { key: "created_at", header: "Created At", accessor: (c: Client) => c.created_at },
              ])
            }}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
            {(user?.role === "owner" || user?.role === "admin") && (
              <Button variant="outline" size="sm" asChild>
                <Link href="/clients-management/clients">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Manage Clients
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:flex-wrap">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, company, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Tier Filter */}
          <SearchableSelect
            options={[
              { value: "all", label: "All Tiers" },
              ...tiers.map((tier) => ({
                value: tier.id, 
                label: tier.name,
                labelComponent: tier.discount_percentage ? (
                  <span className="flex items-center gap-2">
                    <span>{tier.name}</span>
                    <span className="text-muted-foreground text-xs">
                      ({tier.discount_percentage}%)
                    </span>
                  </span>
                ) : undefined
              }))
            ]}
            value={selectedTier}
            onValueChange={setSelectedTier}
            placeholder="All Tiers"
            searchPlaceholder="Search tiers..."
            emptyMessage="No tiers found."
            className="w-[200px]"
          />

          {/* Tag Filter */}
          <SearchableSelect
            options={[
              { value: "all", label: "All Tags" },
              ...(tags || []).map((tag) => ({
                value: tag.id,
                label: tag.name,
                labelComponent: (
                  <span className="flex items-center gap-2">
                    <div 
                      className="w-2 h-2 rounded-full flex-shrink-0" 
                      style={{ backgroundColor: tag.color }}
                    />
                    <span>{tag.name}</span>
                    {tag.clientCount !== undefined && (
                      <span className="text-muted-foreground text-xs">
                        ({tag.clientCount})
                      </span>
                    )}
                  </span>
                )
              }))
            ]}
            value={selectedTag}
            onValueChange={setSelectedTag}
            placeholder="All Tags"
            searchPlaceholder="Search tags..."
            emptyMessage="No tags found."
            className="w-[200px]"
          />

          {/* Advanced Filters */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAdvancedFiltersOpen(true)}
            className={cn(advancedFilterCount > 0 && "border-primary/50 bg-primary/5")}
          >
            <SlidersHorizontal aria-hidden="true" className="-ms-1 opacity-60" size={16} />
            Advanced
            {advancedFilterCount > 0 && (
              <Badge className="ml-1 min-w-5 px-1 h-5 bg-primary text-primary-foreground">
                {advancedFilterCount}
              </Badge>
            )}
          </Button>

          {/* VIP Toggle */}
          <Button
            variant={showVipOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setShowVipOnly(!showVipOnly)}
            className="gap-1"
          >
            ⭐ VIP Only
          </Button>

          {/* Clear Filters */}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="gap-1 text-muted-foreground"
            >
              <X className="h-4 w-4" />
              Clear filters
            </Button>
          )}

          {/* View Switcher - right aligned */}
          <div className="ml-auto">
            <ViewModeSwitcher
              value={viewMode}
              onValueChange={handleViewModeChange}
              modes={["grid", "table"]}
            />
          </div>
        </div>

        {/* Advanced filter chips */}
        {advancedChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {advancedChips.map(chip => (
              <Badge key={chip.key} variant="secondary" className="gap-1 pr-1">
                {chip.label}
                <button
                  type="button"
                  onClick={() => handleRemoveAdvancedChip(chip.key)}
                  className="ml-0.5 rounded-full hover:bg-black/10 p-0.5"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            ))}
            <button
              type="button"
              onClick={() => setAdvancedFilters({})}
              className="text-xs text-muted-foreground hover:text-foreground underline"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Results count */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>
            Showing {filteredClients.length} of {clients.length} clients
          </span>
          {hasActiveFilters && (
            <Badge variant="secondary" className="text-xs">
              Filtered
            </Badge>
          )}
        </div>

        {/* Clients Views */}
        {viewMode === "grid" && (
          <ClientsListView 
            clients={filteredClients} 
            onRefresh={fetchClients}
            selectedIds={selectedClientIds}
            onSelectionChange={setSelectedClientIds}
          />
        )}
        {viewMode === "table" && (
          <ClientsTableView
            clients={filteredClients}
            onRefresh={fetchClients}
            selectedIds={selectedClientIds}
            onSelectionChange={setSelectedClientIds}
          />
        )}

        {/* Advanced Filters Sheet */}
        <ClientAdvancedFiltersSheet
          open={advancedFiltersOpen}
          onOpenChange={setAdvancedFiltersOpen}
          filters={advancedFilters}
          onApply={setAdvancedFilters}
          tiers={tiers}
          tags={tags}
          countries={uniqueCountries}
          cities={uniqueCities}
        />

        {filteredClients.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 px-6">
            <div className="flex items-center justify-center w-16 h-16 rounded-full bg-muted mb-6">
              {hasActiveFilters ? (
                <Filter className="h-8 w-8 text-muted-foreground" />
              ) : (
                <Users className="h-8 w-8 text-muted-foreground" />
              )}
            </div>
            
            <div className="text-center space-y-3 max-w-md">
              <h3 className="text-lg font-semibold text-foreground">
                {hasActiveFilters ? "No clients found" : "No clients yet"}
              </h3>
              
              <p className="text-sm text-muted-foreground">
                {hasActiveFilters 
                  ? "Try adjusting your search or filters to find the clients you're looking for."
                  : "Start building your client base by adding your first client. You can import existing clients or create new ones manually."
                }
              </p>
              
              <div className="flex flex-col sm:flex-row gap-3 justify-center items-center pt-2">
                {hasActiveFilters ? (
                  <>
                    <Button onClick={clearFilters} className="gap-2">
                      <X className="h-4 w-4" />
                      Clear all filters
                    </Button>
                    <Button variant="outline" onClick={() => setSearchQuery("")} className="gap-2">
                      <Search className="h-4 w-4" />
                      Clear search
                    </Button>
                  </>
                ) : (
                  (user?.role === "owner" || user?.role === "admin") ? (
                    <Button asChild className="gap-2">
                      <Link href="/clients-management/clients">
                        <UserPlus className="h-4 w-4" />
                        Add your first client
                      </Link>
                    </Button>
                  ) : (
                    <div className="text-center space-y-2">
                      <p className="text-sm text-muted-foreground">
                        Contact your business owner or administrator to add clients.
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
