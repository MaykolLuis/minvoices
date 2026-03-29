"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, Layers, Loader2 } from "lucide-react"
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

interface Tier {
  id: string
  name: string
  discount_percentage: number | null
  description: string | null
  is_default: boolean
}

interface TierSelectorProps {
  tiers: Tier[]
  value: string
  onValueChange: (value: string) => void
  onAddNewTier?: (newTier: Tier) => void
  placeholder?: string
  disabled?: boolean
  label?: string
  required?: boolean
  showAddNew?: boolean
}

export function TierSelector({ 
  tiers, 
  value, 
  onValueChange, 
  onAddNewTier,
  placeholder = "Select pricing tier",
  disabled = false,
  label = "Pricing Tier",
  required = false,
  showAddNew = true
}: TierSelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [newTierName, setNewTierName] = React.useState("")
  const [newTierDescription, setNewTierDescription] = React.useState("")
  const [newTierDiscount, setNewTierDiscount] = React.useState("")
  const [isCreatingTier, setIsCreatingTier] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const selectedTier = React.useMemo(() => {
    const validTiers = tiers.filter(tier => tier.id && tier.id !== "0" && tier.name)
    return validTiers.find((t) => t.id === value)
  }, [tiers, value])

  const handleAddNewTier = () => {
    setIsAddDialogOpen(true)
    setOpen(false)
  }

  const handleCreateTier = async () => {
    if (!newTierName.trim()) {
      setError("Tier name is required")
      return
    }

    setIsCreatingTier(true)
    setError(null)

    try {
      const response = await fetch("/api/tiers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newTierName.trim(),
          description: newTierDescription.trim() || null,
          discount_percentage: newTierDiscount ? parseFloat(newTierDiscount) : null,
        }),
      })

      if (response.ok) {
        const { tier: newTier } = await response.json()
        
        // Call the callback with the new tier
        if (onAddNewTier) {
          onAddNewTier(newTier)
        }
        
        // Auto-select the new tier
        onValueChange(newTier.id)
        
        // Reset form
        setNewTierName("")
        setNewTierDescription("")
        setNewTierDiscount("")
        setIsAddDialogOpen(false)
      } else {
        const data = await response.json()
        setError(data.error || "Failed to create tier")
      }
    } catch (error) {
      console.error("Failed to create tier:", error)
      setError("Failed to create tier")
    } finally {
      setIsCreatingTier(false)
    }
  }

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="tier">{label}{required ? "" : " (optional)"}</Label>
        <div className="relative">
          <Layers className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground z-10" />
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-expanded={open}
                disabled={disabled}
                className="w-full justify-between border-input bg-background pl-10 pr-3 font-normal outline-none outline-offset-0 hover:bg-background focus-visible:outline-[3px] h-10 rounded-md border text-left flex items-center disabled:cursor-not-allowed disabled:opacity-50"
                id="tier"
                role="combobox"
              >
                <span className="truncate">
                  {selectedTier ? (
                    <span className="flex items-center gap-2">
                      {selectedTier.name}
                      {selectedTier.discount_percentage && (
                        <span className="text-muted-foreground">({selectedTier.discount_percentage}%)</span>
                      )}
                      {!!selectedTier.is_default && (
                        <span className="text-xs bg-primary/10 text-primary px-1 py-0.5 rounded">Default</span>
                      )}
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
                <CommandInput placeholder="Find pricing tier" />
                <CommandList>
                  <CommandEmpty>No pricing tier found.</CommandEmpty>
                  <CommandGroup>
                    {tiers.filter(tier => tier.id && tier.id !== "0" && tier.name).map((tier, index) => (
                      <CommandItem
                        key={`${tier.id ?? tier.name}-${index}`}
                        onSelect={() => {
                          onValueChange(tier.id)
                          setOpen(false)
                        }}
                        value={`${tier.id ?? tier.name}-${index} ${tier.name}`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div className="flex items-center gap-2">
                            <span>{tier.name}</span>
                            {tier.discount_percentage && (
                              <span className="text-muted-foreground text-xs">({tier.discount_percentage}%)</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {!!tier.is_default && (
                              <span className="text-xs bg-primary/10 text-primary px-1 py-0.5 rounded">Default</span>
                            )}
                            {value === tier.id && (
                              <Check className="size-4" />
                            )}
                          </div>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                  {showAddNew && (
                    <React.Fragment key="add-new-tier">
                      <CommandSeparator />
                      <CommandGroup>
                        <Button
                          type="button"
                          className="w-full text-blue-600 justify-start font-normal hover:text-blue-600"
                          variant="ghost"
                          onClick={handleAddNewTier}
                        >
                          <Plus
                            aria-hidden="true"
                            className="-ms-2 opacity-60"
                            size={16}
                          />
                          New pricing tier
                        </Button>
                      </CommandGroup>
                    </React.Fragment>
                  )}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* Add new tier dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setError(null)
          setNewTierName("")
          setNewTierDescription("")
          setNewTierDiscount("")
        }
        setIsAddDialogOpen(open)
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add New Pricing Tier</DialogTitle>
            <DialogDescription>
              Create a new pricing tier that can be assigned to clients.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="newTierName">Tier name</Label>
              <Input
                id="newTierName"
                value={newTierName}
                onChange={(e) => setNewTierName(e.target.value)}
                placeholder="e.g. Premium"
                autoFocus
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="newTierDescription">Description (optional)</Label>
              <Textarea
                id="newTierDescription"
                value={newTierDescription}
                onChange={(e) => setNewTierDescription(e.target.value)}
                placeholder="Brief description of the pricing tier..."
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="newTierDiscount">Discount percentage (optional)</Label>
              <Input
                id="newTierDiscount"
                type="number"
                step="0.01"
                value={newTierDiscount}
                onChange={(e) => setNewTierDiscount(e.target.value)}
                placeholder="e.g. -10 for 10% discount"
              />
              <p className="text-xs text-muted-foreground">
                Use negative values for discounts (e.g., -10 for 10% off)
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
                setNewTierName("")
                setNewTierDescription("")
                setNewTierDiscount("")
              }}
              disabled={isCreatingTier}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleCreateTier} disabled={isCreatingTier}>
              {isCreatingTier ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Tier"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
