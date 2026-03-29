"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, Percent, Loader2 } from "lucide-react"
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
import { Textarea } from "@/components/ui/textarea"

interface TaxRate {
  id: string
  name: string
  rate: number
  description: string | null
}

interface TaxRateSelectorProps {
  taxRates: TaxRate[]
  value: string
  onValueChange: (value: string) => void
  onAddNewTaxRate?: (newTaxRate: TaxRate) => void
  placeholder?: string
  disabled?: boolean
  label?: string
  required?: boolean
  showAddNew?: boolean
}

export function TaxRateSelector({
  taxRates,
  value,
  onValueChange,
  onAddNewTaxRate,
  placeholder = "Select tax rate",
  disabled = false,
  label = "Tax Rate",
  required = false,
  showAddNew = true,
}: TaxRateSelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [newTaxRateName, setNewTaxRateName] = React.useState("")
  const [newTaxRateValue, setNewTaxRateValue] = React.useState("")
  const [newTaxRateDescription, setNewTaxRateDescription] = React.useState("")
  const [isCreating, setIsCreating] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const selectedTaxRate = React.useMemo(() => {
    return taxRates.find((rate) => rate.id === value)
  }, [taxRates, value])

  const handleAddNew = () => {
    setIsAddDialogOpen(true)
    setOpen(false)
  }

  const handleCreate = async () => {
    if (!newTaxRateName.trim()) {
      setError("Tax rate name is required")
      return
    }
    if (!newTaxRateValue.trim()) {
      setError("Tax rate percentage is required")
      return
    }

    const rateValue = parseFloat(newTaxRateValue)
    if (isNaN(rateValue) || rateValue < 0 || rateValue > 100) {
      setError("Tax rate must be a number between 0 and 100")
      return
    }

    setIsCreating(true)
    setError(null)

    try {
      const response = await fetch("/api/tax-rates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newTaxRateName.trim(),
          rate: rateValue,
          description: newTaxRateDescription.trim() || null,
        }),
      })

      if (response.ok) {
        const newTaxRate = await response.json()
        
        if (onAddNewTaxRate) {
          onAddNewTaxRate(newTaxRate)
        }
        
        onValueChange(newTaxRate.id)
        
        setNewTaxRateName("")
        setNewTaxRateValue("")
        setNewTaxRateDescription("")
        setIsAddDialogOpen(false)
      } else {
        const data = await response.json()
        setError(data.error || "Failed to create tax rate")
      }
    } catch (error) {
      console.error("Failed to create tax rate:", error)
      setError("Failed to create tax rate")
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="tax-rate">{label}{required ? "" : " (optional)"}</Label>
        <div className="relative">
          <Percent className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10" />
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-expanded={open}
                disabled={disabled}
                className="w-full justify-between border-input bg-background pl-10 pr-3 font-normal outline-none outline-offset-0 hover:bg-background focus-visible:outline-[3px] h-10 rounded-md border text-left flex items-center disabled:cursor-not-allowed disabled:opacity-50"
                id="tax-rate"
                role="combobox"
              >
                <span className="truncate">
                  {selectedTaxRate ? `${selectedTaxRate.name} (${selectedTaxRate.rate}%)` : placeholder}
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
                <CommandInput placeholder="Find tax rate" />
                <CommandList>
                  <CommandEmpty>No tax rate found.</CommandEmpty>
                  <CommandGroup>
                    {taxRates.map((rate) => (
                      <CommandItem
                        key={rate.id}
                        onSelect={() => {
                          onValueChange(rate.id)
                          setOpen(false)
                        }}
                        value={`${rate.id} ${rate.name}`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span>{rate.name} ({rate.rate}%)</span>
                          {value === rate.id && (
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
                          New tax rate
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

      {/* Add new tax rate dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setError(null)
          setNewTaxRateName("")
          setNewTaxRateValue("")
          setNewTaxRateDescription("")
        }
        setIsAddDialogOpen(open)
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add New Tax Rate</DialogTitle>
            <DialogDescription>
              Create a new tax rate for your invoices.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="newTaxRateName">Tax rate name</Label>
              <Input
                id="newTaxRateName"
                value={newTaxRateName}
                onChange={(e) => setNewTaxRateName(e.target.value)}
                placeholder="e.g. VAT Standard"
                autoFocus
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="newTaxRateValue">Rate (%)</Label>
              <Input
                id="newTaxRateValue"
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={newTaxRateValue}
                onChange={(e) => setNewTaxRateValue(e.target.value)}
                placeholder="e.g. 21"
              />
              <p className="text-xs text-muted-foreground">
                Enter the tax rate percentage (0-100)
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="newTaxRateDescription">Description (optional)</Label>
              <Textarea
                id="newTaxRateDescription"
                value={newTaxRateDescription}
                onChange={(e) => setNewTaxRateDescription(e.target.value)}
                placeholder="Brief description of the tax rate..."
                rows={2}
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
                setNewTaxRateName("")
                setNewTaxRateValue("")
                setNewTaxRateDescription("")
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
                "Create Tax Rate"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
