"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, FileText } from "lucide-react"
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

interface InvoiceStatus {
  id: string
  name: string
  description: string | null
  color: string
}

interface InvoiceStatusSelectorProps {
  statuses: InvoiceStatus[]
  value: string
  onValueChange: (value: string) => void
  onAddNewStatus?: () => void
  placeholder?: string
  disabled?: boolean
  label?: string
  required?: boolean
}

export function InvoiceStatusSelector({
  statuses,
  value,
  onValueChange,
  onAddNewStatus,
  placeholder = "Select invoice status",
  disabled = false,
  label = "Invoice Status",
  required = false,
}: InvoiceStatusSelectorProps) {
  const [open, setOpen] = React.useState(false)

  const selectedStatus = React.useMemo(() => {
    return statuses.find((status) => status.id === value)
  }, [statuses, value])

  return (
    <div className="space-y-2">
      <Label htmlFor="invoice-status">{label}{required ? "" : " (optional)"}</Label>
      <div className="relative">
        <FileText className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10" />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-expanded={open}
              disabled={disabled}
              className="w-full justify-between border-input bg-background pl-10 pr-3 font-normal outline-none outline-offset-0 hover:bg-background focus-visible:outline-[3px] h-10 rounded-md border text-left flex items-center disabled:cursor-not-allowed disabled:opacity-50"
              id="invoice-status"
              role="combobox"
            >
              <span className="truncate flex items-center gap-2">
                {selectedStatus ? (
                  <>
                    <span className="size-2 rounded-full" style={{ backgroundColor: selectedStatus.color }} />
                    {selectedStatus.name}
                  </>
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
              <CommandInput placeholder="Find invoice status" />
              <CommandList>
                <CommandEmpty>No invoice status found.</CommandEmpty>
                <CommandGroup>
                  {statuses.map((status) => (
                    <CommandItem
                      key={status.id}
                      onSelect={() => {
                        onValueChange(status.id)
                        setOpen(false)
                      }}
                      value={`${status.id} ${status.name}`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="size-2 rounded-full" style={{ backgroundColor: status.color }} />
                          <span>{status.name}</span>
                        </div>
                        {value === status.id && (
                          <Check className="ml-2" size={16} />
                        )}
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
                {onAddNewStatus && (
                  <>
                    <CommandSeparator />
                    <CommandGroup>
                      <Button
                        type="button"
                        className="w-full text-blue-600 justify-start font-normal hover:text-blue-600"
                        variant="ghost"
                        onClick={() => {
                          onAddNewStatus()
                          setOpen(false)
                        }}
                      >
                        <Plus
                          aria-hidden="true"
                          className="-ms-2 opacity-60"
                          size={16}
                        />
                        New invoice status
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
