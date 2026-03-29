"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, Coins, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"

interface Currency {
  code: string
  name: string
  symbol: string
}

interface CurrencySelectorProps {
  currencies: Currency[]
  value: string
  onValueChange: (value: string) => void
  onAddNewCurrency?: (newCurrency: Currency) => void
  placeholder?: string
  disabled?: boolean
  label?: string
  required?: boolean
  showAddNew?: boolean
}

export function CurrencySelector({
  currencies,
  value,
  onValueChange,
  onAddNewCurrency,
  placeholder = "Select currency",
  disabled = false,
  label = "Currency",
  required = false,
  showAddNew = true,
}: CurrencySelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [newCurrencyCode, setNewCurrencyCode] = React.useState("")
  const [newCurrencyName, setNewCurrencyName] = React.useState("")
  const [newCurrencySymbol, setNewCurrencySymbol] = React.useState("")
  const [isCreating, setIsCreating] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const selectedCurrency = React.useMemo(() => {
    return currencies.find((currency) => currency.code === value)
  }, [currencies, value])

  const handleAddNew = () => {
    setIsAddDialogOpen(true)
    setOpen(false)
  }

  const handleCreate = async () => {
    if (!newCurrencyCode.trim()) {
      setError("Currency code is required")
      return
    }
    if (!newCurrencyName.trim()) {
      setError("Currency name is required")
      return
    }
    if (!newCurrencySymbol.trim()) {
      setError("Currency symbol is required")
      return
    }

    setIsCreating(true)
    setError(null)

    try {
      const response = await fetch("/api/currencies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCurrencyCode.trim().toUpperCase(),
          name: newCurrencyName.trim(),
          symbol: newCurrencySymbol.trim(),
        }),
      })

      if (response.ok) {
        const newCurrency = await response.json()
        
        if (onAddNewCurrency) {
          onAddNewCurrency(newCurrency)
        }
        
        onValueChange(newCurrency.code)
        
        setNewCurrencyCode("")
        setNewCurrencyName("")
        setNewCurrencySymbol("")
        setIsAddDialogOpen(false)
      } else {
        const data = await response.json()
        setError(data.error || "Failed to create currency")
      }
    } catch (error) {
      console.error("Failed to create currency:", error)
      setError("Failed to create currency")
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="currency">{label}{required ? "" : " (optional)"}</Label>
        <div className="relative">
          <Coins className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10" />
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-expanded={open}
                disabled={disabled}
                className="w-full justify-between border-input bg-background pl-10 pr-3 font-normal outline-none outline-offset-0 hover:bg-background focus-visible:outline-[3px] h-10 rounded-md border text-left flex items-center disabled:cursor-not-allowed disabled:opacity-50"
                id="currency"
                role="combobox"
              >
                <span className="truncate">
                  {selectedCurrency ? `${selectedCurrency.code} · ${selectedCurrency.name}` : placeholder}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className="shrink-0 text-muted-foreground/80 ml-2"
                  size={16}
                />
              </button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="w-full min-w-[var(--radix-popper-anchor-width)] border-input p-0"
            >
              <Command>
                <CommandInput placeholder="Find currency" />
                <CommandList>
                  <CommandEmpty>No currency found.</CommandEmpty>
                  <CommandGroup>
                    {currencies.map((currency) => (
                      <CommandItem
                        key={currency.code}
                        onSelect={() => {
                          onValueChange(currency.code)
                          setOpen(false)
                        }}
                        value={`${currency.code} ${currency.name}`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span>{currency.code} · {currency.name}</span>
                          <span className="text-muted-foreground">{currency.symbol}</span>
                          {value === currency.code && (
                            <Check className="ml-2" size={16} />
                          )}
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                  {showAddNew && (
                    <>
                      <CommandSeparator />
                      <CommandGroup>
                        <Button
                          type="button"
                          className="w-full text-blue-600 justify-start font-normal hover:text-blue-600"
                          variant="ghost"
                          onClick={handleAddNew}
                        >
                          <Plus
                            aria-hidden="true"
                            className="-ms-2 opacity-60"
                            size={16}
                          />
                          New currency
                        </Button>
                      </CommandGroup>
                    </>
                  )}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Add new currency dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setError(null)
          setNewCurrencyCode("")
          setNewCurrencyName("")
          setNewCurrencySymbol("")
        }
        setIsAddDialogOpen(open)
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add New Currency</DialogTitle>
            <DialogDescription>
              Create a new currency for your invoices.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="newCurrencyCode">Currency code</Label>
              <Input
                id="newCurrencyCode"
                value={newCurrencyCode}
                onChange={(e) => setNewCurrencyCode(e.target.value.toUpperCase())}
                placeholder="e.g. USD"
                maxLength={3}
                autoFocus
              />
              <p className="text-xs text-muted-foreground">
                3-letter ISO currency code
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="newCurrencyName">Currency name</Label>
              <Input
                id="newCurrencyName"
                value={newCurrencyName}
                onChange={(e) => setNewCurrencyName(e.target.value)}
                placeholder="e.g. US Dollar"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="newCurrencySymbol">Symbol</Label>
              <Input
                id="newCurrencySymbol"
                value={newCurrencySymbol}
                onChange={(e) => setNewCurrencySymbol(e.target.value)}
                placeholder="e.g. $"
                maxLength={5}
              />
            </div>

            {error && (
              <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                {error}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsAddDialogOpen(false)
                setError(null)
                setNewCurrencyCode("")
                setNewCurrencyName("")
                setNewCurrencySymbol("")
              }}
              disabled={isCreating}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleCreate} disabled={isCreating}>
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Currency"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
