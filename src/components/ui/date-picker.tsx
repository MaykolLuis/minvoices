"use client"

import * as React from "react"
import { format } from "date-fns"
import { CalendarIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

interface DatePickerProps {
  value: Date | undefined
  onValueChange: (date: Date | undefined) => void
  label?: string
  placeholder?: string
  disabled?: boolean
  id?: string
}

export function DatePicker({
  value,
  onValueChange,
  label,
  placeholder = "Pick a date",
  disabled = false,
  id,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)

  const handleSelect = (date: Date | undefined) => {
    onValueChange(date)
    setOpen(false)
  }

  const handleClear = () => {
    onValueChange(undefined)
  }

  const handleToday = () => {
    onValueChange(new Date())
    setOpen(false)
  }

  return (
    <div className="space-y-2">
      {label && <Label htmlFor={id}>{label}</Label>}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id={id}
            variant="outline"
            disabled={disabled}
            className={cn(
              "w-full justify-start text-left font-normal",
              !value && "text-muted-foreground"
            )}
          >
            <CalendarIcon className="mr-2 size-4" />
            {value ? format(value, "MM/dd/yyyy") : placeholder}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={value}
            onSelect={handleSelect}
            defaultMonth={value}
          />
          <div className="flex items-center justify-between border-t px-3 py-2">
            <Button variant="ghost" size="sm" onClick={handleClear}>
              Clear
            </Button>
            <Button variant="ghost" size="sm" onClick={handleToday}>
              Today
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
