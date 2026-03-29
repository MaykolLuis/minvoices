"use client"

import * as React from "react"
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

export interface ProductAdvancedFilters {
  status?: string
  type?: string
  categoryId?: string
  currencyCode?: string
  stockStatus?: string
  priceMin?: string
  priceMax?: string
  hasSku?: string
  hasTaxRate?: string
}

export const PRODUCT_FILTER_KEYS: (keyof ProductAdvancedFilters)[] = [
  "status", "type", "categoryId", "currencyCode", "stockStatus",
  "priceMin", "priceMax", "hasSku", "hasTaxRate",
]

export function isEmptyProductFilters(filters: ProductAdvancedFilters): boolean {
  return PRODUCT_FILTER_KEYS.every(k => !filters[k])
}

export function countActiveProductFilters(filters: ProductAdvancedFilters): number {
  return PRODUCT_FILTER_KEYS.filter(k => !!filters[k]).length
}

// ---- Option types ----

interface CategoryOption {
  id: string
  name: string
}

interface CurrencyOption {
  code: string
  name: string
  symbol: string
}

// ---- Props ----

interface ProductAdvancedFiltersSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  filters: ProductAdvancedFilters
  onApply: (filters: ProductAdvancedFilters) => void
  categories: CategoryOption[]
  currencies: CurrencyOption[]
}

// ---- Type helpers ----

const TYPE_OPTIONS = [
  { value: "bundle", label: "Bundle / Kit", dot: "bg-indigo-500" },
  { value: "physical", label: "Physical", dot: "bg-blue-500" },
  { value: "service", label: "Service", dot: "bg-purple-500" },
  { value: "digital", label: "Digital", dot: "bg-green-500" },
  { value: "fee", label: "Fee", dot: "bg-orange-500" },
  { value: "product", label: "Product", dot: "bg-gray-500" },
]

// ---- Component ----

export function ProductAdvancedFiltersSheet({
  open,
  onOpenChange,
  filters,
  onApply,
  categories,
  currencies,
}: ProductAdvancedFiltersSheetProps) {
  const [draft, setDraft] = React.useState<ProductAdvancedFilters>(filters)
  const [categoryOpen, setCategoryOpen] = React.useState(false)
  const [currencyOpen, setCurrencyOpen] = React.useState(false)
  const [typeOpen, setTypeOpen] = React.useState(false)

  React.useEffect(() => {
    if (open) setDraft(filters)
  }, [open, filters])

  const update = (key: keyof ProductAdvancedFilters, value: string) => {
    setDraft(prev => ({ ...prev, [key]: value || undefined }))
  }

  const handleApply = () => {
    onApply(draft)
    onOpenChange(false)
  }

  const handleReset = () => {
    const empty: ProductAdvancedFilters = {}
    setDraft(empty)
    onApply(empty)
    onOpenChange(false)
  }

  const selectedCategory = categories.find(c => c.id === draft.categoryId)
  const selectedCurrency = currencies.find(c => c.code === draft.currencyCode)
  const selectedType = TYPE_OPTIONS.find(t => t.value === draft.type)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <SlidersHorizontal className="size-5" />
            Advanced Product Filters
          </SheetTitle>
          <SheetDescription>
            Narrow down products with detailed criteria.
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
                <SelectItem value="archived">
                  <span className="flex items-center gap-2">
                    <span className="size-2 rounded-full bg-amber-500" />
                    Archived
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </section>

          {/* Type (searchable combobox with color dots) */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Type</Label>
            <Popover open={typeOpen} onOpenChange={setTypeOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full justify-between font-normal">
                  {selectedType ? (
                    <span className="flex items-center gap-2 truncate">
                      <span className={cn("size-2 rounded-full shrink-0", selectedType.dot)} />
                      {selectedType.label}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">All types</span>
                  )}
                  <ChevronDown className="ml-2 size-4 opacity-50 shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" sideOffset={4} className="p-0" style={{ width: 'var(--radix-popper-anchor-width)' }}>
                <Command>
                  <CommandInput placeholder="Search types..." />
                  <CommandList>
                    <CommandEmpty>No type found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="__all__"
                        onSelect={() => { update("type", ""); setTypeOpen(false) }}
                      >
                        <Check className={cn("mr-2 size-4", !draft.type ? "opacity-100" : "opacity-0")} />
                        All types
                      </CommandItem>
                      {TYPE_OPTIONS.map(t => (
                        <CommandItem
                          key={t.value}
                          value={t.value}
                          onSelect={() => { update("type", t.value); setTypeOpen(false) }}
                        >
                          <Check className={cn("mr-2 size-4", draft.type === t.value ? "opacity-100" : "opacity-0")} />
                          <span className={cn("size-2 rounded-full shrink-0 mr-2", t.dot)} />
                          {t.label}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </section>

          <Separator />

          {/* Category (searchable combobox) */}
          {categories.length > 0 && (
            <section className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Category</Label>
              <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-between font-normal">
                    {selectedCategory ? (
                      <span className="truncate">{selectedCategory.name}</span>
                    ) : (
                      <span className="text-muted-foreground">All categories</span>
                    )}
                    <ChevronDown className="ml-2 size-4 opacity-50 shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" sideOffset={4} className="p-0" style={{ width: 'var(--radix-popper-anchor-width)' }}>
                  <Command>
                    <CommandInput placeholder="Search categories..." />
                    <CommandList>
                      <CommandEmpty>No categories found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="__all__"
                          onSelect={() => { update("categoryId", ""); setCategoryOpen(false) }}
                        >
                          <Check className={cn("mr-2 size-4", !draft.categoryId ? "opacity-100" : "opacity-0")} />
                          All categories
                        </CommandItem>
                        {categories.map(c => (
                          <CommandItem
                            key={c.id}
                            value={`${c.id} ${c.name}`}
                            onSelect={() => { update("categoryId", c.id); setCategoryOpen(false) }}
                          >
                            <Check className={cn("mr-2 size-4", draft.categoryId === c.id ? "opacity-100" : "opacity-0")} />
                            {c.name}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </section>
          )}

          {/* Currency (searchable combobox with symbol) */}
          {currencies.length > 0 && (
            <section className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Currency</Label>
              <Popover open={currencyOpen} onOpenChange={setCurrencyOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-between font-normal">
                    {selectedCurrency ? (
                      <span className="flex items-center gap-2 truncate">
                        <span className="size-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold shrink-0">{selectedCurrency.symbol}</span>
                        <span>{selectedCurrency.name}</span>
                        <span className="text-muted-foreground text-xs">({selectedCurrency.code})</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">All currencies</span>
                    )}
                    <ChevronDown className="ml-2 size-4 opacity-50 shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" sideOffset={4} className="p-0" style={{ width: 'var(--radix-popper-anchor-width)' }}>
                  <Command>
                    <CommandInput placeholder="Search currencies..." />
                    <CommandList>
                      <CommandEmpty>No currency found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="__all__"
                          onSelect={() => { update("currencyCode", ""); setCurrencyOpen(false) }}
                        >
                          <Check className={cn("mr-2 size-4", !draft.currencyCode ? "opacity-100" : "opacity-0")} />
                          All currencies
                        </CommandItem>
                        {currencies.map(c => (
                          <CommandItem
                            key={c.code}
                            value={`${c.code} ${c.name} ${c.symbol}`}
                            onSelect={() => { update("currencyCode", c.code); setCurrencyOpen(false) }}
                          >
                            <Check className={cn("mr-2 size-4", draft.currencyCode === c.code ? "opacity-100" : "opacity-0")} />
                            <span className="size-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold shrink-0 mr-2">{c.symbol}</span>
                            <span className="truncate">{c.name}</span>
                            <span className="ml-1 text-xs text-muted-foreground">({c.code})</span>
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

          {/* Stock Status */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Stock</Label>
            <Select value={draft.stockStatus || "__all__"} onValueChange={(v) => update("stockStatus", v === "__all__" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Any" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Any stock level</SelectItem>
                <SelectItem value="in_stock">In stock</SelectItem>
                <SelectItem value="out_of_stock">Out of stock</SelectItem>
                <SelectItem value="low_stock">Low stock (per threshold)</SelectItem>
              </SelectContent>
            </Select>
          </section>

          <Separator />

          {/* Price Range */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Price Range</Label>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="Min price"
                value={draft.priceMin || ""}
                onChange={(e) => update("priceMin", e.target.value)}
              />
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="Max price"
                value={draft.priceMax || ""}
                onChange={(e) => update("priceMax", e.target.value)}
              />
            </div>
          </section>

          <Separator />

          {/* Has SKU */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Has SKU</Label>
            <Select value={draft.hasSku || "__all__"} onValueChange={(v) => update("hasSku", v === "__all__" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Any" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Any</SelectItem>
                <SelectItem value="yes">Has SKU</SelectItem>
                <SelectItem value="no">No SKU</SelectItem>
              </SelectContent>
            </Select>
          </section>

          {/* Has Tax Rate */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tax Rate</Label>
            <Select value={draft.hasTaxRate || "__all__"} onValueChange={(v) => update("hasTaxRate", v === "__all__" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="Any" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Any</SelectItem>
                <SelectItem value="yes">Has tax rate</SelectItem>
                <SelectItem value="no">No tax rate</SelectItem>
              </SelectContent>
            </Select>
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

export function getProductFilterChips(
  filters: ProductAdvancedFilters,
  opts: {
    categories: { id: string; name: string }[]
    currencies: { code: string; name: string }[]
  }
): { key: keyof ProductAdvancedFilters; label: string }[] {
  const chips: { key: keyof ProductAdvancedFilters; label: string }[] = []

  if (filters.status) {
    chips.push({ key: "status", label: `Status: ${filters.status}` })
  }
  if (filters.type) {
    const t = TYPE_OPTIONS.find(o => o.value === filters.type)
    chips.push({ key: "type", label: `Type: ${t?.label || filters.type}` })
  }
  if (filters.categoryId) {
    const cat = opts.categories.find(c => c.id === filters.categoryId)
    chips.push({ key: "categoryId", label: `Category: ${cat?.name || "Unknown"}` })
  }
  if (filters.currencyCode) {
    const curr = opts.currencies.find(c => c.code === filters.currencyCode)
    chips.push({ key: "currencyCode", label: `Currency: ${curr?.name || filters.currencyCode}` })
  }
  if (filters.stockStatus) {
    const labels: Record<string, string> = {
      in_stock: "In stock",
      out_of_stock: "Out of stock",
      low_stock: "Low stock",
    }
    chips.push({ key: "stockStatus", label: `Stock: ${labels[filters.stockStatus] || filters.stockStatus}` })
  }
  if (filters.priceMin || filters.priceMax) {
    const min = filters.priceMin || "0"
    const max = filters.priceMax || "∞"
    chips.push({ key: "priceMin", label: `Price: ${min} – ${max}` })
  }
  if (filters.hasSku) {
    chips.push({ key: "hasSku", label: filters.hasSku === "yes" ? "Has SKU" : "No SKU" })
  }
  if (filters.hasTaxRate) {
    chips.push({ key: "hasTaxRate", label: filters.hasTaxRate === "yes" ? "Has tax rate" : "No tax rate" })
  }

  return chips
}
