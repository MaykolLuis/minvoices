"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, CreditCard } from "lucide-react"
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

interface PaymentMethod {
  id: string
  name: string
  description: string | null
}

interface PaymentMethodSelectorProps {
  paymentMethods: PaymentMethod[]
  value: string
  onValueChange: (value: string) => void
  onAddNewPaymentMethod?: () => void
  placeholder?: string
  disabled?: boolean
  label?: string
  required?: boolean
}

export function PaymentMethodSelector({
  paymentMethods,
  value,
  onValueChange,
  onAddNewPaymentMethod,
  placeholder = "Select payment method",
  disabled = false,
  label = "Payment Method",
  required = false,
}: PaymentMethodSelectorProps) {
  const [open, setOpen] = React.useState(false)

  const selectedMethod = React.useMemo(() => {
    return paymentMethods.find((method) => method.id === value)
  }, [paymentMethods, value])

  return (
    <div className="space-y-2">
      <Label htmlFor="payment-method">{label}{required ? "" : " (optional)"}</Label>
      <div className="relative">
        <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10" />
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-expanded={open}
              disabled={disabled}
              className="w-full justify-between border-input bg-background pl-10 pr-3 font-normal outline-none outline-offset-0 hover:bg-background focus-visible:outline-[3px] h-10 rounded-md border text-left flex items-center disabled:cursor-not-allowed disabled:opacity-50"
              id="payment-method"
              role="combobox"
            >
              <span className="truncate">
                {selectedMethod?.name || placeholder}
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
              <CommandInput placeholder="Find payment method" />
              <CommandList>
                <CommandEmpty>No payment method found.</CommandEmpty>
                <CommandGroup>
                  {paymentMethods.map((method) => (
                    <CommandItem
                      key={method.id}
                      onSelect={() => {
                        onValueChange(method.id)
                        setOpen(false)
                      }}
                      value={`${method.id} ${method.name}`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span>{method.name}</span>
                        {value === method.id && (
                          <Check className="ml-2" size={16} />
                        )}
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
                {onAddNewPaymentMethod && (
                  <>
                    <CommandSeparator />
                    <CommandGroup>
                      <Button
                        type="button"
                        className="w-full text-blue-600 justify-start font-normal hover:text-blue-600"
                        variant="ghost"
                        onClick={() => {
                          onAddNewPaymentMethod()
                          setOpen(false)
                        }}
                      >
                        <Plus
                          aria-hidden="true"
                          className="-ms-2 opacity-60"
                          size={16}
                        />
                        New payment method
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
