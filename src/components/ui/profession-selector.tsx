"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, Briefcase } from "lucide-react"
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

interface JobTitle {
  id: string
  name: string
  description: string | null
}

interface ProfessionSelectorProps {
  jobTitles: JobTitle[]
  value: string
  onValueChange: (value: string) => void
  onAddNewProfession?: () => void
  placeholder?: string
  disabled?: boolean
}

export function ProfessionSelector({ 
  jobTitles, 
  value, 
  onValueChange, 
  onAddNewProfession,
  placeholder = "Select profession",
  disabled = false
}: ProfessionSelectorProps) {
  const [open, setOpen] = React.useState(false)

  const selectedJobTitle = React.useMemo(() => {
    return jobTitles.find((jt) => jt.id === value)
  }, [jobTitles, value])

  return (
    <div className="space-y-2">
      <Label htmlFor="profession">Profession (optional)</Label>
      <div className="relative">
        <Briefcase className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground z-10" />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-expanded={open}
              disabled={disabled}
              className="w-full justify-between border-input bg-background pl-10 pr-3 font-normal outline-none outline-offset-0 hover:bg-background focus-visible:outline-[3px] h-10 rounded-md border text-left flex items-center disabled:cursor-not-allowed disabled:opacity-50"
              id="profession"
              role="combobox"
            >
              <span className="truncate">
                {selectedJobTitle?.name || placeholder}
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
              <CommandInput placeholder="Find profession" />
              <CommandList>
                <CommandEmpty>No profession found.</CommandEmpty>
                <CommandGroup>
                  <CommandItem
                    onSelect={() => {
                      onValueChange("")
                      setOpen(false)
                    }}
                    value="none"
                  >
                    No profession
                    {!value && (
                      <Check className="ml-auto" size={16} />
                    )}
                  </CommandItem>
                  {jobTitles.map((jobTitle) => (
                    <CommandItem
                      key={jobTitle.id}
                      onSelect={() => {
                        onValueChange(jobTitle.id)
                        setOpen(false)
                      }}
                      value={jobTitle.id}
                    >
                      {jobTitle.name}
                      {value === jobTitle.id && (
                        <Check className="ml-auto" size={16} />
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
                {onAddNewProfession && (
                  <>
                    <CommandSeparator />
                    <CommandGroup>
                      <Button
                        type="button"
                        className="w-full text-blue-600 justify-start font-normal hover:text-blue-600"
                        variant="ghost"
                        onClick={() => {
                          onAddNewProfession()
                          setOpen(false)
                        }}
                      >
                        <Plus
                          aria-hidden="true"
                          className="-ms-2 opacity-60"
                          size={16}
                        />
                        New profession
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
