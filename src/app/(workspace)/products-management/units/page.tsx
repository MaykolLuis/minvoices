"use client"

import * as React from "react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useBusinessContext } from "@/contexts/business-context"
import { Button } from "@/components/ui/button"
import { UnitsTable } from "@/components/units/units-table"
import { UnitDialog } from "@/components/units/unit-dialog"
import { DeleteUnitDialog } from "@/components/units/delete-unit-dialog"
import { ToggleUnitDialog } from "@/components/units/toggle-unit-dialog"
import { Plus } from "lucide-react"
import { toast } from "sonner"

interface Unit {
  id: string
  name: string
  abbreviation: string
  is_active: number
  created_at: string
}

export default function UnitsPage() {
  const { user } = useCurrentUser()
  const { activeBusiness } = useBusinessContext()
  
  const [units, setUnits] = React.useState<Unit[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  
  // Dialog states
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = React.useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false)
  const [isToggleDialogOpen, setIsToggleDialogOpen] = React.useState(false)
  const [selectedUnit, setSelectedUnit] = React.useState<Unit | null>(null)

  const canManage = user?.role === "owner" || user?.role === "admin"

  // Fetch units
  const fetchUnits = React.useCallback(async () => {
    try {
      const response = await fetch("/api/units?includeInactive=true")
      if (response.ok) {
        const data = await response.json()
        setUnits(data.units || [])
      }
    } catch (error) {
      console.error("Error fetching units:", error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchUnits()
  }, [fetchUnits, activeBusiness])

  const seedUnits = async () => {
    try {
      const response = await fetch("/api/units/seed", { method: "POST" })
      if (response.ok) {
        await fetchUnits()
        toast.success("Default units seeded")
      }
    } catch (error) {
      console.error("Error seeding units:", error)
      toast.error("Failed to seed units")
    }
  }

  const handleBulkToggle = async (unitsToToggle: Unit[]) => {
    try {
      for (const unit of unitsToToggle) {
        await fetch(`/api/units/${unit.id}`, { method: "PATCH" })
      }
      await fetchUnits()
      toast.success(`${unitsToToggle.length} unit${unitsToToggle.length > 1 ? "s" : ""} toggled`)
    } catch (error) {
      console.error("Error toggling units:", error)
      toast.error("Failed to toggle units")
    }
  }

  const handleBulkDelete = async (unitsToDelete: Unit[]) => {
    try {
      for (const unit of unitsToDelete) {
        await fetch(`/api/units/${unit.id}`, { method: "DELETE" })
      }
      await fetchUnits()
      toast.success(`${unitsToDelete.length} unit${unitsToDelete.length > 1 ? "s" : ""} deleted`)
    } catch (error) {
      console.error("Error deleting units:", error)
      toast.error("Failed to delete units")
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Product Management", href: "/products-management/products" }, { label: "Units" }]} />
        <PageLoader message="Loading units..." />
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader breadcrumbs={[{ label: "Workspace" }, { label: "Product Management", href: "/products-management/products" }, { label: "Units" }]} />
      
      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Units</h1>
            <p className="text-sm text-muted-foreground">
              Manage measurement units for your products and services.
            </p>
          </div>
          {canManage && (
            <Button onClick={() => setIsAddDialogOpen(true)}>
              <Plus className="mr-2 size-4" />
              Add Unit
            </Button>
          )}
        </div>

        <UnitsTable 
          units={units} 
          userRole={user?.role || ""}
          onAddUnit={() => setIsAddDialogOpen(true)}
          onEditUnit={(unit) => {
            setSelectedUnit(unit)
            setIsEditDialogOpen(true)
          }}
          onDeleteUnit={(unit) => {
            setSelectedUnit(unit)
            setIsDeleteDialogOpen(true)
          }}
          onToggleUnit={(unit) => {
            setSelectedUnit(unit)
            setIsToggleDialogOpen(true)
          }}
          onBulkToggle={handleBulkToggle}
          onBulkDelete={handleBulkDelete}
          onSeedUnits={seedUnits}
        />
      </section>

      {/* Dialogs */}
      <UnitDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        unit={null}
        onSuccess={fetchUnits}
      />
      <UnitDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        unit={selectedUnit}
        onSuccess={fetchUnits}
      />
      <DeleteUnitDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        unit={selectedUnit}
        onSuccess={fetchUnits}
      />
      <ToggleUnitDialog
        open={isToggleDialogOpen}
        onOpenChange={setIsToggleDialogOpen}
        unit={selectedUnit}
        onSuccess={fetchUnits}
      />
    </div>
  )
}
