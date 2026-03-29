"use client"

import * as React from "react"
import { Check, ChevronDown, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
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

interface LocationOption {
  id: string
  name: string
}

interface LocationFilterComboboxProps {
  locations: LocationOption[]
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  className?: string
}

export function LocationFilterCombobox({
  locations,
  value,
  onValueChange,
  placeholder = "All locations",
  className,
}: LocationFilterComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const selected = locations.find((l) => l.id === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("w-[180px] justify-between font-normal h-9 text-sm", className)}
        >
          <span className="flex items-center gap-1.5 truncate">
            <MapPin className="size-3.5 shrink-0 opacity-60" />
            {selected ? selected.name : placeholder}
          </span>
          <ChevronDown className="ml-1 size-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[220px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search locations..." />
          <CommandList>
            <CommandEmpty>No location found.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="__all__"
                onSelect={() => { onValueChange("all"); setOpen(false) }}
              >
                <span>{placeholder}</span>
                {value === "all" && <Check className="ml-auto size-4" />}
              </CommandItem>
              {locations.map((loc) => (
                <CommandItem
                  key={loc.id}
                  value={loc.name}
                  onSelect={() => { onValueChange(loc.id); setOpen(false) }}
                >
                  <span>{loc.name}</span>
                  {value === loc.id && <Check className="ml-auto size-4" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
