"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, Ruler, Loader2 } from "lucide-react"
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

interface Unit {
  id: string
  name: string
  abbreviation: string
  is_active: number
}

interface UnitSelectorProps {
  units: Unit[]
  value: string
  onValueChange: (value: string) => void
  onAddNewUnit?: (newUnit: Unit) => void
  placeholder?: string
  disabled?: boolean
  label?: string
  required?: boolean
  showAddNew?: boolean
}

export function UnitSelector({
  units,
  value,
  onValueChange,
  onAddNewUnit,
  placeholder = "Select unit",
  disabled = false,
  label = "Unit",
  required = false,
  showAddNew = true,
}: UnitSelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [newUnitName, setNewUnitName] = React.useState("")
  const [newUnitAbbreviation, setNewUnitAbbreviation] = React.useState("")
  const [isCreating, setIsCreating] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  // Filter only active units for selection
  const activeUnits = React.useMemo(() => {
    return units.filter(unit => unit.is_active === 1)
  }, [units])

  const selectedUnit = React.useMemo(() => {
    return units.find((unit) => unit.id === value)
  }, [units, value])

  const handleAddNew = () => {
    setIsAddDialogOpen(true)
    setOpen(false)
  }

  const handleCreate = async () => {
    if (!newUnitName.trim()) {
      setError("Unit name is required")
      return
    }
    if (!newUnitAbbreviation.trim()) {
      setError("Abbreviation is required")
      return
    }

    setIsCreating(true)
    setError(null)

    try {
      const response = await fetch("/api/units", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newUnitName.trim(),
          abbreviation: newUnitAbbreviation.trim(),
        }),
      })

      if (response.ok) {
        const data = await response.json()
        const newUnit = data.unit
        
        if (onAddNewUnit) {
          onAddNewUnit(newUnit)
        }
        
        onValueChange(newUnit.id)
        
        setNewUnitName("")
        setNewUnitAbbreviation("")
        setIsAddDialogOpen(false)
      } else {
        const data = await response.json()
        setError(data.error || "Failed to create unit")
      }
    } catch (error) {
      console.error("Failed to create unit:", error)
      setError("Failed to create unit")
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="unit">{label}{required ? "" : " (optional)"}</Label>
        <div className="relative">
          <Ruler className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10" />
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-expanded={open}
                disabled={disabled}
                className="w-full justify-between border-input bg-background pl-10 pr-3 font-normal outline-none outline-offset-0 hover:bg-background focus-visible:outline-[3px] h-10 rounded-md border text-left flex items-center disabled:cursor-not-allowed disabled:opacity-50"
                id="unit"
                role="combobox"
              >
                <span className="truncate">
                  {selectedUnit ? (
                    <span>
                      {selectedUnit.name} ({selectedUnit.abbreviation})
                    </span>
                  ) : (
                    placeholder
                  )}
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
                <CommandInput placeholder="Find unit" />
                <CommandList>
                  <CommandEmpty>No unit found.</CommandEmpty>
                  <CommandGroup>
                    <CommandItem
                      onSelect={() => {
                        onValueChange("")
                        setOpen(false)
                      }}
                      value="__none__ No unit"
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-muted-foreground">No unit</span>
                        {!value && (
                          <Check className="ml-2" size={16} />
                        )}
                      </div>
                    </CommandItem>
                    {activeUnits.map((unit) => (
                      <CommandItem
                        key={unit.id}
                        onSelect={() => {
                          onValueChange(unit.id)
                          setOpen(false)
                        }}
                        value={`${unit.id} ${unit.name} ${unit.abbreviation}`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span>
                            {unit.name} ({unit.abbreviation})
                          </span>
                          {value === unit.id && (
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
                          New unit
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

      {/* Add new unit dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setError(null)
          setNewUnitName("")
          setNewUnitAbbreviation("")
        }
        setIsAddDialogOpen(open)
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add New Unit</DialogTitle>
            <DialogDescription>
              Create a new unit of measurement.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="newUnitName">Unit name</Label>
              <Input
                id="newUnitName"
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                placeholder="e.g. Kilogram"
                autoFocus
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="newUnitAbbreviation">Abbreviation</Label>
              <Input
                id="newUnitAbbreviation"
                value={newUnitAbbreviation}
                onChange={(e) => setNewUnitAbbreviation(e.target.value)}
                placeholder="e.g. kg"
              />
              <p className="text-xs text-muted-foreground">
                Short form used in invoices and product listings
              </p>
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
                setNewUnitName("")
                setNewUnitAbbreviation("")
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
                "Create Unit"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
