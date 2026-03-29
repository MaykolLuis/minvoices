"use client"

import * as React from "react"
import { format } from "date-fns"
import { SlidersHorizontal, RotateCcw, Check, ChevronDown } from "lucide-react"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { DatePicker } from "@/components/ui/date-picker"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "@/lib/utils"

// ---- Types ----

export interface ClientAdvancedFilters {
  status?: string
  tierId?: string
  tagId?: string
  isFavorite?: string
  country?: string
  city?: string
  hasEmail?: string
  hasPhone?: string
  createdFrom?: string
  createdTo?: string
}

export const CLIENT_FILTER_KEYS: (keyof ClientAdvancedFilters)[] = [
  "status", "tierId", "tagId", "isFavorite", "country", "city",
  "hasEmail", "hasPhone", "createdFrom", "createdTo",
]

export function isEmptyClientFilters(filters: ClientAdvancedFilters): boolean {
  return CLIENT_FILTER_KEYS.every(k => !filters[k])
}

export function countActiveClientFilters(filters: ClientAdvancedFilters): number {
  return CLIENT_FILTER_KEYS.filter(k => !!filters[k]).length
}

// ---- Option types ----

interface TierOption {
  id: string
  name: string
  discount_percentage?: number | null
}

interface TagOption {
  id: string
  name: string
  color: string
  clientCount?: number
}

// ---- Props ----

interface ClientAdvancedFiltersSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  filters: ClientAdvancedFilters
  onApply: (filters: ClientAdvancedFilters) => void
  tiers: TierOption[]
  tags: TagOption[]
  countries: string[]
  cities: string[]
}

// ---- Component ----

export function ClientAdvancedFiltersSheet({
  open,
  onOpenChange,
  filters,
  onApply,
  tiers,
  tags,
  countries,
  cities,
}: ClientAdvancedFiltersSheetProps) {
  const [draft, setDraft] = React.useState<ClientAdvancedFilters>(filters)
  const [tierOpen, setTierOpen] = React.useState(false)
  const [tagOpen, setTagOpen] = React.useState(false)
  const [countryOpen, setCountryOpen] = React.useState(false)
  const [cityOpen, setCityOpen] = React.useState(false)

  React.useEffect(() => {
    if (open) setDraft(filters)
  }, [open, filters])

  const update = (key: keyof ClientAdvancedFilters, value: string) => {
    setDraft(prev => ({ ...prev, [key]: value || undefined }))
  }

  const handleApply = () => {
    onApply(draft)
    onOpenChange(false)
  }

  const handleReset = () => {
    const empty: ClientAdvancedFilters = {}
    setDraft(empty)
    onApply(empty)
    onOpenChange(false)
  }

  const selectedTier = tiers.find(t => t.id === draft.tierId)
  const selectedTag = tags.find(t => t.id === draft.tagId)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <SlidersHorizontal className="size-5" />
            Advanced Client Filters
          </SheetTitle>
          <SheetDescription>
            Narrow down clients with detailed criteria.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 px-4 pb-4">

          {/* Status */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</Label>
            <Select value={draft.status || "__all__"} onValueChange={(v) => update("status", v === "__all__" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All statuses</SelectItem>
                <SelectItem value="active">
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-green-500" />
                    Active
                  </span>
                </SelectItem>
                <SelectItem value="inactive">
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-gray-400" />
                    Inactive
                  </span>
                </SelectItem>
                <SelectItem value="blocked">
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-red-500" />
                    Blocked
                  </span>
                </SelectItem>
                <SelectItem value="archived">
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-amber-500" />
                    Archived
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </section>

          {/* VIP / Favorite */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">VIP Status</Label>
            <Select value={draft.isFavorite || "__all__"} onValueChange={(v) => update("isFavorite", v === "__all__" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="All clients" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All clients</SelectItem>
                <SelectItem value="yes">⭐ VIP only</SelectItem>
                <SelectItem value="no">Non-VIP only</SelectItem>
              </SelectContent>
            </Select>
          </section>

          <Separator />

          {/* Tier (searchable combobox) */}
          {tiers.length > 0 && (
            <section className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tier</Label>
              <Popover open={tierOpen} onOpenChange={setTierOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-between font-normal">
                    {selectedTier ? (
                      <span className="truncate">
                        {selectedTier.name}
                        {selectedTier.discount_percentage ? ` (${selectedTier.discount_percentage}%)` : ""}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">All tiers</span>
                    )}
                    <ChevronDown className="ml-2 size-4 opacity-50 shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" sideOffset={4} className="p-0" style={{ width: 'var(--radix-popper-anchor-width)' }}>
                  <Command>
                    <CommandInput placeholder="Search tiers..." />
                    <CommandList>
                      <CommandEmpty>No tiers found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="__all__"
                          onSelect={() => { update("tierId", ""); setTierOpen(false) }}
                        >
                          <Check className={cn("mr-2 size-4", !draft.tierId ? "opacity-100" : "opacity-0")} />
                          All tiers
                        </CommandItem>
                        {tiers.map(t => (
                          <CommandItem
                            key={t.id}
                            value={`${t.id} ${t.name}`}
                            onSelect={() => { update("tierId", t.id); setTierOpen(false) }}
                          >
                            <Check className={cn("mr-2 size-4", draft.tierId === t.id ? "opacity-100" : "opacity-0")} />
                            <span className="truncate">{t.name}</span>
                            {t.discount_percentage != null && (
                              <span className="ml-1 text-xs text-muted-foreground">({t.discount_percentage}%)</span>
                            )}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </section>
          )}

          {/* Tag (searchable combobox with color dots) */}
          {tags.length > 0 && (
            <section className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tag</Label>
              <Popover open={tagOpen} onOpenChange={setTagOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-between font-normal">
                    {selectedTag ? (
                      <span className="flex items-center gap-2 truncate">
                        <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: selectedTag.color }} />
                        {selectedTag.name}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">All tags</span>
                    )}
                    <ChevronDown className="ml-2 size-4 opacity-50 shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" sideOffset={4} className="p-0" style={{ width: 'var(--radix-popper-anchor-width)' }}>
                  <Command>
                    <CommandInput placeholder="Search tags..." />
                    <CommandList>
                      <CommandEmpty>No tags found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="__all__"
                          onSelect={() => { update("tagId", ""); setTagOpen(false) }}
                        >
                          <Check className={cn("mr-2 size-4", !draft.tagId ? "opacity-100" : "opacity-0")} />
                          All tags
                        </CommandItem>
                        {tags.map(t => (
                          <CommandItem
                            key={t.id}
                            value={`${t.id} ${t.name}`}
                            onSelect={() => { update("tagId", t.id); setTagOpen(false) }}
                          >
                            <Check className={cn("mr-2 size-4", draft.tagId === t.id ? "opacity-100" : "opacity-0")} />
                            <span className="size-2 rounded-full shrink-0 mr-2" style={{ backgroundColor: t.color }} />
                            <span className="truncate">{t.name}</span>
                            {t.clientCount !== undefined && (
                              <span className="ml-1 text-xs text-muted-foreground">({t.clientCount})</span>
                            )}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </section>
          )}

          <Separator />

          {/* Country (searchable combobox) */}
          {countries.length > 0 && (
            <section className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Country</Label>
              <Popover open={countryOpen} onOpenChange={setCountryOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-between font-normal">
                    {draft.country ? (
                      <span className="truncate">{draft.country}</span>
                    ) : (
                      <span className="text-muted-foreground">All countries</span>
                    )}
                    <ChevronDown className="ml-2 size-4 opacity-50 shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" sideOffset={4} className="p-0" style={{ width: 'var(--radix-popper-anchor-width)' }}>
                  <Command>
                    <CommandInput placeholder="Search countries..." />
                    <CommandList>
                      <CommandEmpty>No countries found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="__all__"
                          onSelect={() => { update("country", ""); setCountryOpen(false) }}
                        >
                          <Check className={cn("mr-2 size-4", !draft.country ? "opacity-100" : "opacity-0")} />
                          All countries
                        </CommandItem>
                        {countries.map(c => (
                          <CommandItem
                            key={c}
                            value={c}
                            onSelect={() => { update("country", c); setCountryOpen(false) }}
                          >
                            <Check className={cn("mr-2 size-4", draft.country === c ? "opacity-100" : "opacity-0")} />
                            {c}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </section>
          )}

          {/* City (searchable combobox) */}
          {cities.length > 0 && (
            <section className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">City</Label>
              <Popover open={cityOpen} onOpenChange={setCityOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-between font-normal">
                    {draft.city ? (
                      <span className="truncate">{draft.city}</span>
                    ) : (
                      <span className="text-muted-foreground">All cities</span>
                    )}
                    <ChevronDown className="ml-2 size-4 opacity-50 shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" sideOffset={4} className="p-0" style={{ width: 'var(--radix-popper-anchor-width)' }}>
                  <Command>
                    <CommandInput placeholder="Search cities..." />
                    <CommandList>
                      <CommandEmpty>No cities found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="__all__"
                          onSelect={() => { update("city", ""); setCityOpen(false) }}
                        >
                          <Check className={cn("mr-2 size-4", !draft.city ? "opacity-100" : "opacity-0")} />
                          All cities
                        </CommandItem>
                        {cities.map(c => (
                          <CommandItem
                            key={c}
                            value={c}
                            onSelect={() => { update("city", c); setCityOpen(false) }}
                          >
                            <Check className={cn("mr-2 size-4", draft.city === c ? "opacity-100" : "opacity-0")} />
                            {c}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </section>
          )}

          <Separator />

          {/* Contact Info */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Has Email</Label>
            <Select value={draft.hasEmail || "__all__"} onValueChange={(v) => update("hasEmail", v === "__all__" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Any" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Any</SelectItem>
                <SelectItem value="yes">Has email</SelectItem>
                <SelectItem value="no">No email</SelectItem>
              </SelectContent>
            </Select>
          </section>

          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Has Phone</Label>
            <Select value={draft.hasPhone || "__all__"} onValueChange={(v) => update("hasPhone", v === "__all__" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Any" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Any</SelectItem>
                <SelectItem value="yes">Has phone</SelectItem>
                <SelectItem value="no">No phone</SelectItem>
              </SelectContent>
            </Select>
          </section>

          <Separator />

          {/* Created Date Range */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Created Date</Label>
            <div className="grid grid-cols-2 gap-2">
              <DatePicker
                value={draft.createdFrom ? new Date(draft.createdFrom) : undefined}
                onValueChange={(d) => update("createdFrom", d ? format(d, "yyyy-MM-dd") : "")}
                placeholder="From"
              />
              <DatePicker
                value={draft.createdTo ? new Date(draft.createdTo) : undefined}
                onValueChange={(d) => update("createdTo", d ? format(d, "yyyy-MM-dd") : "")}
                placeholder="To"
              />
            </div>
          </section>

        </div>

        <SheetFooter className="border-t px-4 py-3">
          <div className="flex w-full gap-2">
            <Button variant="outline" className="flex-1" onClick={handleReset}>
              <RotateCcw className="size-4 mr-1.5" />
              Reset
            </Button>
            <Button className="flex-1" onClick={handleApply}>
              Apply Filters
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

// ---- Utility: build human-readable chip labels ----

export function getClientFilterChips(
  filters: ClientAdvancedFilters,
  opts: {
    tiers: { id: string; name: string }[]
    tags: { id: string; name: string }[]
  }
): { key: keyof ClientAdvancedFilters; label: string }[] {
  const chips: { key: keyof ClientAdvancedFilters; label: string }[] = []

  if (filters.status) {
    chips.push({ key: "status", label: `Status: ${filters.status}` })
  }
  if (filters.isFavorite) {
    chips.push({ key: "isFavorite", label: filters.isFavorite === "yes" ? "VIP only" : "Non-VIP" })
  }
  if (filters.tierId) {
    const tier = opts.tiers.find(t => t.id === filters.tierId)
    chips.push({ key: "tierId", label: `Tier: ${tier?.name || "Unknown"}` })
  }
  if (filters.tagId) {
    const tag = opts.tags.find(t => t.id === filters.tagId)
    chips.push({ key: "tagId", label: `Tag: ${tag?.name || "Unknown"}` })
  }
  if (filters.country) {
    chips.push({ key: "country", label: `Country: ${filters.country}` })
  }
  if (filters.city) {
    chips.push({ key: "city", label: `City: ${filters.city}` })
  }
  if (filters.hasEmail) {
    chips.push({ key: "hasEmail", label: filters.hasEmail === "yes" ? "Has email" : "No email" })
  }
  if (filters.hasPhone) {
    chips.push({ key: "hasPhone", label: filters.hasPhone === "yes" ? "Has phone" : "No phone" })
  }
  if (filters.createdFrom || filters.createdTo) {
    const from = filters.createdFrom || "…"
    const to = filters.createdTo || "…"
    chips.push({ key: "createdFrom", label: `Created: ${from} → ${to}` })
  }

  return chips
}
