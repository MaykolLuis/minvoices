"use client"

import * as React from "react"
import { format } from "date-fns"
import { SlidersHorizontal, X, RotateCcw } from "lucide-react"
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
import { Check, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

// ---- Types ----

export interface AdvancedFilters {
  createdFrom?: string
  createdTo?: string
  dueFrom?: string
  dueTo?: string
  year?: string
  amountMin?: string
  amountMax?: string
  currencyCode?: string
  statusId?: string
  paymentMethodId?: string
  clientId?: string
  createdById?: string
  discountMin?: string
  discountMax?: string
  productId?: string
  productType?: string
}

export const ADVANCED_FILTER_KEYS: (keyof AdvancedFilters)[] = [
  "createdFrom", "createdTo", "dueFrom", "dueTo", "year",
  "amountMin", "amountMax", "currencyCode", "statusId",
  "paymentMethodId", "clientId", "createdById", "discountMin", "discountMax",
  "productId", "productType",
]

export function isEmptyFilters(filters: AdvancedFilters): boolean {
  return ADVANCED_FILTER_KEYS.every(k => !filters[k])
}

export function countActiveFilters(filters: AdvancedFilters): number {
  return ADVANCED_FILTER_KEYS.filter(k => !!filters[k]).length
}

// ---- Option types (passed from parent) ----

interface ClientOption {
  id: string
  name: string
  email: string | null
  company_name: string | null
}

interface StatusOption {
  id: string
  name: string
  color: string
}

interface CurrencyOption {
  code: string
  name: string
  symbol: string
}

interface PaymentMethodOption {
  id: string
  name: string
}

interface ProductOption {
  id: string
  name: string
  sku: string | null
  type: string
}

interface CreatorOption {
  id: string
  name: string
  email: string | null
}

// ---- Props ----

interface InvoiceAdvancedFiltersSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  filters: AdvancedFilters
  onApply: (filters: AdvancedFilters) => void
  // Data options
  clients: ClientOption[]
  statuses: StatusOption[]
  currencies: CurrencyOption[]
  paymentMethods: PaymentMethodOption[]
  products: ProductOption[]
  creators: CreatorOption[]
  invoiceYears?: string[]
}

// ---- Component ----

export function InvoiceAdvancedFiltersSheet({
  open,
  onOpenChange,
  filters,
  onApply,
  clients,
  statuses,
  currencies,
  paymentMethods,
  products,
  creators,
  invoiceYears,
}: InvoiceAdvancedFiltersSheetProps) {
  // Local draft state — only committed on Apply
  const [draft, setDraft] = React.useState<AdvancedFilters>(filters)
  const [clientOpen, setClientOpen] = React.useState(false)
  const [productOpen, setProductOpen] = React.useState(false)
  const [currencyOpen, setCurrencyOpen] = React.useState(false)
  const [statusOpen, setStatusOpen] = React.useState(false)
  const [creatorOpen, setCreatorOpen] = React.useState(false)
  const [productSearchTerm, setProductSearchTerm] = React.useState("")

  // Sync draft when sheet opens
  React.useEffect(() => {
    if (open) setDraft(filters)
  }, [open, filters])

  const update = (key: keyof AdvancedFilters, value: string) => {
    setDraft(prev => ({ ...prev, [key]: value || undefined }))
  }

  const handleApply = () => {
    onApply(draft)
    onOpenChange(false)
  }

  const handleReset = () => {
    const empty: AdvancedFilters = {}
    setDraft(empty)
    onApply(empty)
    onOpenChange(false)
  }

  // Year options: use dynamic years from invoices, fallback to current year
  const yearOptions = React.useMemo(() => {
    if (invoiceYears && invoiceYears.length > 0) {
      return [...invoiceYears].sort((a, b) => Number(b) - Number(a))
    }
    const currentYear = new Date().getFullYear()
    return [String(currentYear)]
  }, [invoiceYears])

  // Selected items display
  const selectedClient = clients.find(c => c.id === draft.clientId)
  const selectedProduct = products.find(p => p.id === draft.productId)
  const selectedCurrency = currencies.find(c => c.code === draft.currencyCode)
  const selectedStatus = statuses.find(s => s.id === draft.statusId)
  const selectedCreator = creators.find(c => c.id === draft.createdById)

  // Lazy-loaded product list: limit display, filter by search
  const PRODUCT_DISPLAY_LIMIT = 50
  const filteredProducts = React.useMemo(() => {
    if (!productSearchTerm) return products.slice(0, PRODUCT_DISPLAY_LIMIT)
    const term = productSearchTerm.toLowerCase()
    return products.filter(p =>
      p.name.toLowerCase().includes(term) || (p.sku && p.sku.toLowerCase().includes(term))
    ).slice(0, PRODUCT_DISPLAY_LIMIT)
  }, [products, productSearchTerm])

  // Avatar initials helper
  const getInitials = (name: string) => name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <SlidersHorizontal className="size-5" />
            Advanced Filters
          </SheetTitle>
          <SheetDescription>
            Narrow down invoices with detailed criteria.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 px-4 pb-4">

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

          {/* Created By (searchable combobox) */}
          {creators.length > 0 && (
            <section className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Created By</Label>
              <Popover open={creatorOpen} onOpenChange={setCreatorOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-between font-normal">
                    {selectedCreator ? (
                      <span className="truncate">{selectedCreator.name}{selectedCreator.email ? ` (${selectedCreator.email})` : ""}</span>
                    ) : (
                      <span className="text-muted-foreground">All users</span>
                    )}
                    <ChevronDown className="ml-2 size-4 opacity-50 shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" sideOffset={4} className="p-0" style={{ width: 'var(--radix-popper-anchor-width)' }}>
                  <Command>
                    <CommandInput placeholder="Search users..." />
                    <CommandList>
                      <CommandEmpty>No users found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="__all__"
                          onSelect={() => { update("createdById", ""); setCreatorOpen(false) }}
                        >
                          <Check className={cn("mr-2 size-4", !draft.createdById ? "opacity-100" : "opacity-0")} />
                          All users
                        </CommandItem>
                        {creators.map(c => (
                          <CommandItem
                            key={c.id}
                            value={`${c.name} ${c.email || ""}`}
                            onSelect={() => { update("createdById", c.id); setCreatorOpen(false) }}
                          >
                            <Check className={cn("mr-2 size-4", draft.createdById === c.id ? "opacity-100" : "opacity-0")} />
                            <span className="size-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-semibold text-muted-foreground shrink-0 mr-2">
                              {getInitials(c.name)}
                            </span>
                            <span className="truncate">{c.name}</span>
                            {c.email && <span className="ml-1 text-xs text-muted-foreground truncate">{c.email}</span>}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </section>
          )}

          {/* Due Date Range */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Due Date</Label>
            <div className="grid grid-cols-2 gap-2">
              <DatePicker
                value={draft.dueFrom ? new Date(draft.dueFrom) : undefined}
                onValueChange={(d) => update("dueFrom", d ? format(d, "yyyy-MM-dd") : "")}
                placeholder="From"
              />
              <DatePicker
                value={draft.dueTo ? new Date(draft.dueTo) : undefined}
                onValueChange={(d) => update("dueTo", d ? format(d, "yyyy-MM-dd") : "")}
                placeholder="To"
              />
            </div>
          </section>

          {/* Year Shortcut */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Year</Label>
            <Select value={draft.year || "__all__"} onValueChange={(v) => update("year", v === "__all__" ? "" : v)}>
              <SelectTrigger>
                <SelectValue placeholder="All years" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All years</SelectItem>
                {yearOptions.map(y => (
                  <SelectItem key={y} value={y}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>

          <Separator />

          {/* Amount Range */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Amount Range</Label>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                placeholder="Min"
                value={draft.amountMin || ""}
                onChange={(e) => update("amountMin", e.target.value)}
                min={0}
                step="0.01"
              />
              <Input
                type="number"
                placeholder="Max"
                value={draft.amountMax || ""}
                onChange={(e) => update("amountMax", e.target.value)}
                min={0}
                step="0.01"
              />
            </div>
          </section>

          {/* Currency (searchable combobox) */}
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

          {/* Status (searchable combobox with color dots) */}
          {statuses.length > 0 && (
            <section className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</Label>
              <Popover open={statusOpen} onOpenChange={setStatusOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-between font-normal">
                    {selectedStatus ? (
                      <span className="flex items-center gap-2 truncate">
                        <span className="size-2 rounded-full shrink-0" style={{ backgroundColor: selectedStatus.color }} />
                        {selectedStatus.name}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">All statuses</span>
                    )}
                    <ChevronDown className="ml-2 size-4 opacity-50 shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" sideOffset={4} className="p-0" style={{ width: 'var(--radix-popper-anchor-width)' }}>
                  <Command>
                    <CommandInput placeholder="Search statuses..." />
                    <CommandList>
                      <CommandEmpty>No status found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="__all__"
                          onSelect={() => { update("statusId", ""); setStatusOpen(false) }}
                        >
                          <Check className={cn("mr-2 size-4", !draft.statusId ? "opacity-100" : "opacity-0")} />
                          All statuses
                        </CommandItem>
                        {statuses.map(s => (
                          <CommandItem
                            key={s.id}
                            value={`${s.id} ${s.name}`}
                            onSelect={() => { update("statusId", s.id); setStatusOpen(false) }}
                          >
                            <Check className={cn("mr-2 size-4", draft.statusId === s.id ? "opacity-100" : "opacity-0")} />
                            <span className="size-2 rounded-full shrink-0 mr-2" style={{ backgroundColor: s.color }} />
                            {s.name}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </section>
          )}

          {/* Payment Method */}
          {paymentMethods.length > 0 && (
            <section className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Payment Method</Label>
              <Select value={draft.paymentMethodId || "__all__"} onValueChange={(v) => update("paymentMethodId", v === "__all__" ? "" : v)}>
                <SelectTrigger>
                  <SelectValue placeholder="All methods" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All methods</SelectItem>
                  {paymentMethods.map(pm => (
                    <SelectItem key={pm.id} value={pm.id}>{pm.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </section>
          )}

          <Separator />

          {/* Client (searchable combobox) */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Client</Label>
            <Popover open={clientOpen} onOpenChange={setClientOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full justify-between font-normal">
                  {selectedClient ? (
                    <span className="truncate">{selectedClient.name}{selectedClient.company_name ? ` (${selectedClient.company_name})` : ""}</span>
                  ) : (
                    <span className="text-muted-foreground">All clients</span>
                  )}
                  <ChevronDown className="ml-2 size-4 opacity-50 shrink-0" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" sideOffset={4} className="p-0" style={{ width: 'var(--radix-popper-anchor-width)' }}>
                <Command>
                  <CommandInput placeholder="Search clients..." />
                  <CommandList>
                    <CommandEmpty>No clients found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="__all__"
                        onSelect={() => { update("clientId", ""); setClientOpen(false) }}
                      >
                        <Check className={cn("mr-2 size-4", !draft.clientId ? "opacity-100" : "opacity-0")} />
                        All clients
                      </CommandItem>
                      {clients.map(c => (
                        <CommandItem
                          key={c.id}
                          value={`${c.name} ${c.email || ""} ${c.company_name || ""}`}
                          onSelect={() => { update("clientId", c.id); setClientOpen(false) }}
                        >
                          <Check className={cn("mr-2 size-4", draft.clientId === c.id ? "opacity-100" : "opacity-0")} />
                          <span className="size-6 rounded-full bg-muted flex items-center justify-center text-[10px] font-semibold text-muted-foreground shrink-0 mr-2">
                            {getInitials(c.name)}
                          </span>
                          <span className="truncate">{c.name}</span>
                          {c.email && <span className="ml-1 text-xs text-muted-foreground truncate">{c.email}</span>}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </section>

          {/* Discount Range */}
          <section className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Discount (%)</Label>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                placeholder="Min %"
                value={draft.discountMin || ""}
                onChange={(e) => update("discountMin", e.target.value)}
                min={0}
                max={100}
                step="1"
              />
              <Input
                type="number"
                placeholder="Max %"
                value={draft.discountMax || ""}
                onChange={(e) => update("discountMax", e.target.value)}
                min={0}
                max={100}
                step="1"
              />
            </div>
          </section>

          <Separator />

          {/* Product (searchable combobox with lazy loading) */}
          {products.length > 0 && (
            <section className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contains Product</Label>
              <Popover open={productOpen} onOpenChange={(open) => { setProductOpen(open); if (!open) setProductSearchTerm("") }}>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-between font-normal">
                    {selectedProduct ? (
                      <span className="truncate">{selectedProduct.name}{selectedProduct.sku ? ` (${selectedProduct.sku})` : ""}</span>
                    ) : (
                      <span className="text-muted-foreground">Any product</span>
                    )}
                    <ChevronDown className="ml-2 size-4 opacity-50 shrink-0" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start" sideOffset={4} className="p-0" style={{ width: 'var(--radix-popper-anchor-width)' }}>
                  <Command shouldFilter={false}>
                    <CommandInput
                      placeholder="Search products..."
                      value={productSearchTerm}
                      onValueChange={setProductSearchTerm}
                    />
                    <CommandList>
                      <CommandEmpty>No products found.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="__all__"
                          onSelect={() => { update("productId", ""); setProductOpen(false) }}
                        >
                          <Check className={cn("mr-2 size-4", !draft.productId ? "opacity-100" : "opacity-0")} />
                          Any product
                        </CommandItem>
                        {filteredProducts.map(p => (
                          <CommandItem
                            key={p.id}
                            value={p.id}
                            onSelect={() => { update("productId", p.id); setProductOpen(false) }}
                          >
                            <Check className={cn("mr-2 size-4", draft.productId === p.id ? "opacity-100" : "opacity-0")} />
                            <span className="truncate">{p.name}</span>
                            {p.sku && <span className="ml-1 text-xs text-muted-foreground">{p.sku}</span>}
                          </CommandItem>
                        ))}
                        {filteredProducts.length >= PRODUCT_DISPLAY_LIMIT && (
                          <div className="px-3 py-2 text-xs text-muted-foreground text-center">
                            Showing first {PRODUCT_DISPLAY_LIMIT} results. Type to narrow down.
                          </div>
                        )}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </section>
          )}

          {/* Product Type */}
          {products.length > 0 && (
            <section className="space-y-3">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Product Type</Label>
              <Select value={draft.productType || "__all__"} onValueChange={(v) => update("productType", v === "__all__" ? "" : v)}>
                <SelectTrigger>
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All types</SelectItem>
                  <SelectItem value="physical">Physical</SelectItem>
                  <SelectItem value="service">Service</SelectItem>
                  <SelectItem value="digital">Digital</SelectItem>
                  <SelectItem value="fee">Fee</SelectItem>
                </SelectContent>
              </Select>
            </section>
          )}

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

export function getFilterChips(
  filters: AdvancedFilters,
  opts: {
    clients: { id: string; name: string }[]
    statuses: { id: string; name: string }[]
    currencies: { code: string; name: string }[]
    paymentMethods: { id: string; name: string }[]
    products: { id: string; name: string }[]
    creators: { id: string; name: string }[]
  }
): { key: keyof AdvancedFilters; label: string }[] {
  const chips: { key: keyof AdvancedFilters; label: string }[] = []

  if (filters.createdFrom || filters.createdTo) {
    const from = filters.createdFrom || "…"
    const to = filters.createdTo || "…"
    chips.push({ key: "createdFrom", label: `Created: ${from} → ${to}` })
  }
  if (filters.dueFrom || filters.dueTo) {
    const from = filters.dueFrom || "…"
    const to = filters.dueTo || "…"
    chips.push({ key: "dueFrom", label: `Due: ${from} → ${to}` })
  }
  if (filters.year) {
    chips.push({ key: "year", label: `Year: ${filters.year}` })
  }
  if (filters.amountMin || filters.amountMax) {
    const min = filters.amountMin || "0"
    const max = filters.amountMax || "∞"
    chips.push({ key: "amountMin", label: `Amount: ${min} – ${max}` })
  }
  if (filters.currencyCode) {
    const curr = opts.currencies.find(c => c.code === filters.currencyCode)
    chips.push({ key: "currencyCode", label: `Currency: ${curr?.code || filters.currencyCode}` })
  }
  if (filters.statusId) {
    const st = opts.statuses.find(s => s.id === filters.statusId)
    chips.push({ key: "statusId", label: `Status: ${st?.name || "Unknown"}` })
  }
  if (filters.paymentMethodId) {
    const pm = opts.paymentMethods.find(p => p.id === filters.paymentMethodId)
    chips.push({ key: "paymentMethodId", label: `Payment: ${pm?.name || "Unknown"}` })
  }
  if (filters.clientId) {
    const cl = opts.clients.find(c => c.id === filters.clientId)
    chips.push({ key: "clientId", label: `Client: ${cl?.name || "Unknown"}` })
  }
  if (filters.createdById) {
    const cr = opts.creators.find(c => c.id === filters.createdById)
    chips.push({ key: "createdById", label: `By: ${cr?.name || "Unknown"}` })
  }
  if (filters.discountMin || filters.discountMax) {
    const min = filters.discountMin || "0"
    const max = filters.discountMax || "∞"
    chips.push({ key: "discountMin", label: `Discount: ${min}% – ${max}%` })
  }
  if (filters.productId) {
    const pr = opts.products.find(p => p.id === filters.productId)
    chips.push({ key: "productId", label: `Product: ${pr?.name || "Unknown"}` })
  }
  if (filters.productType) {
    chips.push({ key: "productType", label: `Type: ${filters.productType}` })
  }

  return chips
}
