"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, MapPin, Loader2 } from "lucide-react"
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

interface StorageLocation {
  id: string
  name: string
  code: string | null
  is_active: number
}

interface LocationSelectorProps {
  locations: StorageLocation[]
  value: string
  onValueChange: (value: string) => void
  onAddNewLocation?: (newLocation: StorageLocation) => void
  placeholder?: string
  disabled?: boolean
  label?: string
  required?: boolean
  showAddNew?: boolean
}

export function LocationSelector({
  locations,
  value,
  onValueChange,
  onAddNewLocation,
  placeholder = "Select location",
  disabled = false,
  label = "Storage Location",
  required = false,
  showAddNew = true,
}: LocationSelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [newLocationName, setNewLocationName] = React.useState("")
  const [newLocationCode, setNewLocationCode] = React.useState("")
  const [isCreating, setIsCreating] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const activeLocations = React.useMemo(() => {
    return locations.filter(l => l.is_active)
  }, [locations])

  const selectedLocation = React.useMemo(() => {
    return locations.find((loc) => loc.id === value)
  }, [locations, value])

  const handleAddNew = () => {
    setIsAddDialogOpen(true)
    setOpen(false)
  }

  const handleCreate = async () => {
    if (!newLocationName.trim()) {
      setError("Location name is required")
      return
    }

    setIsCreating(true)
    setError(null)

    try {
      const response = await fetch("/api/storage-locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newLocationName.trim(),
          code: newLocationCode.trim() || null,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        const newLocation = data.location

        if (onAddNewLocation) {
          onAddNewLocation(newLocation)
        }

        onValueChange(newLocation.id)

        setNewLocationName("")
        setNewLocationCode("")
        setIsAddDialogOpen(false)
      } else {
        const data = await response.json()
        setError(data.error || "Failed to create location")
      }
    } catch (error) {
      console.error("Failed to create location:", error)
      setError("Failed to create location")
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="location">{label}{required ? "" : " (optional)"}</Label>
        <div className="relative">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10" />
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-expanded={open}
                disabled={disabled}
                className="w-full justify-between border-input bg-background pl-10 pr-3 font-normal outline-none outline-offset-0 hover:bg-background focus-visible:outline-[3px] h-10 rounded-md border text-left flex items-center disabled:cursor-not-allowed disabled:opacity-50"
                id="location"
                role="combobox"
              >
                <span className="truncate">
                  {selectedLocation
                    ? `${selectedLocation.name}${selectedLocation.code ? ` · ${selectedLocation.code}` : ""}`
                    : placeholder}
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
                <CommandInput placeholder="Find location" />
                <CommandList>
                  <CommandEmpty>No location found.</CommandEmpty>
                  <CommandGroup>
                    {activeLocations.map((loc) => (
                      <CommandItem
                        key={loc.id}
                        onSelect={() => {
                          onValueChange(loc.id)
                          setOpen(false)
                        }}
                        value={`${loc.name} ${loc.code || ""}`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span>{loc.name}</span>
                          {loc.code && (
                            <span className="text-muted-foreground text-xs font-mono">{loc.code}</span>
                          )}
                          {value === loc.id && (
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
                          New location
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

      {/* Add new location dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setError(null)
          setNewLocationName("")
          setNewLocationCode("")
        }
        setIsAddDialogOpen(open)
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add New Location</DialogTitle>
            <DialogDescription>
              Create a new storage location for your inventory.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="newLocationName">Location name *</Label>
              <Input
                id="newLocationName"
                value={newLocationName}
                onChange={(e) => setNewLocationName(e.target.value)}
                placeholder="e.g. Main Warehouse"
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="newLocationCode">Code (optional)</Label>
              <Input
                id="newLocationCode"
                value={newLocationCode}
                onChange={(e) => setNewLocationCode(e.target.value)}
                placeholder="e.g. WH-01"
              />
              <p className="text-xs text-muted-foreground">
                Short alphanumeric code for quick identification and QR codes.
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
                setNewLocationName("")
                setNewLocationCode("")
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
                "Create Location"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
