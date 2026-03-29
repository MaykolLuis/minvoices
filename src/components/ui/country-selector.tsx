"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, Globe } from "lucide-react"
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
import { Label } from "@/components/ui/label"

interface Country {
  code: string
  name: string
}

interface CountrySelectorProps {
  countries: Country[]
  value: string
  onValueChange: (value: string) => void
  onAddNewCountry?: () => void
  placeholder?: string
  disabled?: boolean
  label?: string
  required?: boolean
}

export function CountrySelector({ 
  countries, 
  value, 
  onValueChange, 
  onAddNewCountry,
  placeholder = "Select country",
  disabled = false,
  label = "Country",
  required = false
}: CountrySelectorProps) {
  const [open, setOpen] = React.useState(false)

  const selectedCountry = React.useMemo(() => {
    return countries.find((c) => c.code === value)
  }, [countries, value])

  return (
    <div className="space-y-2">
      <Label htmlFor="country">{label}{required ? "" : " (optional)"}</Label>
      <div className="relative">
        <Globe className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground z-10" />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-expanded={open}
              disabled={disabled}
              className="w-full justify-between border-input bg-background pl-10 pr-3 font-normal outline-none outline-offset-0 hover:bg-background focus-visible:outline-[3px] h-10 rounded-md border text-left flex items-center disabled:cursor-not-allowed disabled:opacity-50"
              id="country"
              role="combobox"
            >
              <span className="truncate">
                {selectedCountry?.name || placeholder}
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
              <CommandInput placeholder="Find country" />
              <CommandList>
                <CommandEmpty>No country found.</CommandEmpty>
                <CommandGroup>
                  {countries.map((country) => (
                    <CommandItem
                      key={country.code}
                      onSelect={() => {
                        onValueChange(country.code)
                        setOpen(false)
                      }}
                      value={`${country.code} ${country.name}`}
                    >
                      <span className="font-mono text-muted-foreground mr-2">{country.code}</span>
                      {country.name}
                      {value === country.code && (
                        <Check className="ml-auto" size={16} />
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
                {onAddNewCountry && (
                  <>
                    <CommandSeparator />
                    <CommandGroup>
                      <Button
                        type="button"
                        className="w-full text-blue-600 justify-start font-normal hover:text-blue-600"
                        variant="ghost"
                        onClick={() => {
                          onAddNewCountry()
                          setOpen(false)
                        }}
                      >
                        <Plus
                          aria-hidden="true"
                          className="-ms-2 opacity-60"
                          size={16}
                        />
                        New country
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
  )
}
