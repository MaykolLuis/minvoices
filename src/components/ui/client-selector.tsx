"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, Users } from "lucide-react"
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ClientAddDrawer } from "@/components/clients/client-add-drawer"

interface ClientOption {
  id: string
  name: string
  email: string | null
  company_name: string | null
  address_line: string | null
  city: string | null
  postal_code: string | null
  country: string | null
  tier_id?: string | null
  thumbnail_path?: string | null
}

interface ClientSelectorProps {
  clients: ClientOption[]
  value: string
  onValueChange: (value: string) => void
  onClientSelect?: (client: ClientOption) => void
  onAddNewClient?: (client: ClientOption) => void
  placeholder?: string
  disabled?: boolean
  label?: string
  required?: boolean
  showAddNew?: boolean
}

export function ClientSelector({
  clients,
  value,
  onValueChange,
  onClientSelect,
  onAddNewClient,
  placeholder = "Select a client...",
  disabled = false,
  label = "Client",
  required = false,
  showAddNew = true,
}: ClientSelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [isAddDrawerOpen, setIsAddDrawerOpen] = React.useState(false)

  const selectedClient = React.useMemo(() => {
    return clients.find((c) => c.id === value)
  }, [clients, value])

  const handleSelect = (clientId: string) => {
    onValueChange(clientId)
    const client = clients.find(c => c.id === clientId)
    if (client && onClientSelect) {
      onClientSelect(client)
    }
    setOpen(false)
  }

  const handleAddNew = () => {
    setIsAddDrawerOpen(true)
    setOpen(false)
  }

  const handleClientCreated = (newClient: ClientOption) => {
    if (onAddNewClient) {
      onAddNewClient(newClient)
    }
    onValueChange(newClient.id)
    if (onClientSelect) {
      onClientSelect(newClient)
    }
  }

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="client-selector">{label}{required ? "" : ""}</Label>
        <div className="relative">
          <Users className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10" />
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-expanded={open}
                disabled={disabled}
                className="w-full justify-between border-input bg-background pl-10 pr-3 font-normal outline-none outline-offset-0 hover:bg-background focus-visible:outline-[3px] h-10 rounded-md border text-left flex items-center disabled:cursor-not-allowed disabled:opacity-50"
                id="client-selector"
                role="combobox"
              >
                <span className="truncate">
                  {selectedClient ? (
                    <span className="flex items-center gap-2">
                      <Avatar className="size-6 shrink-0">
                        {selectedClient.thumbnail_path && (
                          <AvatarImage src={selectedClient.thumbnail_path} alt={selectedClient.name} />
                        )}
                        <AvatarFallback className="text-[10px] font-semibold">
                          {selectedClient.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{selectedClient.name}</span>
                      {selectedClient.email && (
                        <span className="text-muted-foreground text-sm">({selectedClient.email})</span>
                      )}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">{placeholder}</span>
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
                <CommandInput placeholder="Search clients..." />
                <CommandList>
                  <CommandEmpty>No client found.</CommandEmpty>
                  <CommandGroup>
                    {clients.map((client) => (
                      <CommandItem
                        key={client.id}
                        onSelect={() => handleSelect(client.id)}
                        value={`${client.id} ${client.name} ${client.email || ""}`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Avatar className="size-6 shrink-0">
                              {client.thumbnail_path && (
                                <AvatarImage src={client.thumbnail_path} alt={client.name} />
                              )}
                              <AvatarFallback className="text-[10px] font-semibold">
                                {client.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="font-medium">{client.name}</span>
                            {client.email && (
                              <span className="text-muted-foreground text-xs">({client.email})</span>
                            )}
                          </div>
                          {value === client.id && (
                            <Check className="ml-2 shrink-0" size={16} />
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
                          New client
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

      {/* Add new client drawer */}
      <ClientAddDrawer
        open={isAddDrawerOpen}
        onOpenChange={setIsAddDrawerOpen}
        onClientCreated={handleClientCreated}
      />
    </>
  )
}
