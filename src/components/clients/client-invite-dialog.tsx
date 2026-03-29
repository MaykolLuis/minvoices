"use client"

import { useEffect, useState, useRef } from "react"
import { Building2, Loader2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"

type Business = {
  id: string
  name: string
}

type FeedbackData = {
  type: "success" | "error"
  title: string
  description: string
}

type ClientInviteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  clientId: string
  clientName: string
  currentUserRole: string
  currentBusinessId?: string
  onSuccess?: () => void
  onFeedback?: (feedback: FeedbackData) => void
}

export function ClientInviteDialog({
  open,
  onOpenChange,
  clientId,
  clientName,
  currentUserRole,
  currentBusinessId,
  onSuccess,
  onFeedback,
}: ClientInviteDialogProps) {
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [selectedBusinessId, setSelectedBusinessId] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Fetch businesses when dialog opens
  useEffect(() => {
    if (open) {
      fetchBusinesses()
    }
  }, [open])

  const fetchBusinesses = async () => {
    try {
      const response = await fetch("/api/businesses")
      if (response.ok) {
        const data = await response.json()
        const allBusinesses = data.businesses || []
        
        // Filter out the current business
        let availableBusinesses = currentBusinessId 
          ? allBusinesses.filter((business: Business) => business.id !== currentBusinessId)
          : allBusinesses
        
        // Check which businesses already have a client with this name
        const businessesWithClient: string[] = []
        
        for (const business of availableBusinesses) {
          try {
            const clientsResponse = await fetch(`/api/clients?businessId=${business.id}`)
            if (clientsResponse.ok) {
              const clientsData = await clientsResponse.json()
              const clients = clientsData.clients || []
              const clientExists = clients.some((c: { name: string }) => 
                c.name.toLowerCase().trim() === clientName.toLowerCase().trim()
              )
              if (clientExists) {
                businessesWithClient.push(business.id)
              }
            }
          } catch (error) {
            console.error(`Failed to check clients for business ${business.id}:`, error)
          }
        }
        
        // Filter out businesses where client already exists
        availableBusinesses = availableBusinesses.filter(
          (business: Business) => !businessesWithClient.includes(business.id)
        )
          
        setBusinesses(availableBusinesses)
      }
    } catch (error) {
      console.error("Failed to fetch businesses:", error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!selectedBusinessId) {
      setError("Please select a business")
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/clients/${clientId}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          business_id: selectedBusinessId,
        }),
      })

      if (response.ok) {
        toast.success("Client added to business", { description: `${clientName} has been copied to the selected business.` })
        onFeedback?.({
          type: "success",
          title: "Client added to business",
          description: `${clientName} has been copied to the selected business.`,
        })
        onOpenChange(false)
        onSuccess?.()
        setSelectedBusinessId("")
      } else {
        const data = await response.json()
        if (response.status === 409) {
          setError(data.error || "A client with this name already exists in the target business")
        } else {
          setError(data.error || "Failed to invite client")
        }
        toast.error("Failed to invite client", { description: data.error })
      }
    } catch (error) {
      console.error("Failed to invite client:", error)
      setError("Failed to invite client")
      toast.error("Failed to invite client")
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    if (!isLoading) {
      onOpenChange(false)
      setSelectedBusinessId("")
      setError(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Invite to Business
          </DialogTitle>
          <DialogDescription>
            Add <span className="font-medium">{clientName}</span> to another business.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="business">Select Business</Label>
            {businesses.length === 0 ? (
              <div className="text-sm text-muted-foreground bg-muted rounded-md p-3 text-center">
                No available businesses to invite this client to.
                <br />
                <span className="text-xs">This client already exists in all your businesses.</span>
              </div>
            ) : (
              <Select
                value={selectedBusinessId}
                onValueChange={setSelectedBusinessId}
                disabled={isLoading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose a business..." />
                </SelectTrigger>
                <SelectContent>
                  {businesses.map((business) => (
                    <SelectItem key={business.id} value={business.id}>
                      {business.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {error && (
            <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
              {error}
            </div>
          )}
        </form>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isLoading}
          >
            Cancel
          </Button>
          <Button 
            type="submit" 
            onClick={handleSubmit} 
            disabled={isLoading || businesses.length === 0}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Inviting...
              </>
            ) : (
              "Invite Client"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
