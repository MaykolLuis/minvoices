"use client"

import React, { useState, useEffect } from "react"
import { PageHeader } from "@/components/page-header"
import { PageLoader } from "@/components/ui/page-loader"
import { useCurrentUser } from "@/hooks/use-current-user"
import { useBusinessContext } from "@/contexts/business-context"
import { TiersTable } from "@/components/tiers/tiers-table"
import { TiersPageHeader } from "@/components/tiers/tiers-page-header"
import { TierDialog } from "@/components/tiers/tier-dialog"
import { DeleteTierDialog } from "@/components/tiers/delete-tier-dialog"
import { SetDefaultTierDialog } from "@/components/tiers/set-default-tier-dialog"
import { ChangeSortOrderDialog } from "@/components/tiers/change-sort-order-dialog"
import { ToggleTierDialog } from "@/components/tiers/toggle-tier-dialog"

export default function TiersPage() {
  const { user } = useCurrentUser()
  const { activeBusiness } = useBusinessContext()

  // Debug: Log business context state
  React.useEffect(() => {
    console.log("TiersPage - activeBusiness:", activeBusiness)
  }, [activeBusiness])
  
  const [tiers, setTiers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isSetDefaultDialogOpen, setIsSetDefaultDialogOpen] = useState(false)
  const [isSortOrderDialogOpen, setIsSortOrderDialogOpen] = useState(false)
  const [isToggleDialogOpen, setIsToggleDialogOpen] = useState(false)
  const [selectedTier, setSelectedTier] = useState<any>(null)

  const fetchTiers = async () => {
    console.log("fetchTiers called, activeBusiness:", activeBusiness)
    try {
      setLoading(true)
      setError(null)
      
      const response = await fetch(`/api/tiers`)
      console.log("Fetch tiers response status:", response.status)
      
      if (!response.ok) {
        throw new Error("Failed to fetch tiers")
      }
      
      const data = await response.json()
      console.log("Fetched tiers data:", data)
      setTiers(data.tiers || [])
    } catch (err) {
      console.error("Failed to fetch tiers:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch tiers")
    } finally {
      setLoading(false)
    }
  }

  const seedTiers = async () => {
    try {
      setLoading(true)
      const response = await fetch(`/api/tiers/seed`, {
        method: "POST",
      })
      
      if (!response.ok) {
        throw new Error("Failed to seed tiers")
      }
      
      const data = await response.json()
      console.log("Seed tiers response:", data)
      
      // Refresh the tiers list
      await fetchTiers()
    } catch (err) {
      console.error("Failed to seed tiers:", err)
      setError(err instanceof Error ? err.message : "Failed to seed tiers")
    } finally {
      setLoading(false)
    }
  }

  const handleBulkToggle = async (tiersToToggle: any[]) => {
    try {
      for (const tier of tiersToToggle) {
        await fetch(`/api/tiers/${tier.id}`, { method: "PATCH" })
      }
      await fetchTiers()
    } catch (error) {
      console.error("Error toggling tiers:", error)
    }
  }

  const handleBulkDelete = async (tiersToDelete: any[]) => {
    try {
      for (const tier of tiersToDelete) {
        await fetch(`/api/tiers/${tier.id}`, { method: "DELETE" })
      }
      await fetchTiers()
    } catch (error) {
      console.error("Error deleting tiers:", error)
    }
  }

  useEffect(() => {
    fetchTiers()
  }, [activeBusiness])

  if (loading) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "Client Management", href: "/clients-management/clients" },
            { label: "Pricing Tiers" },
          ]}
        />
        <PageLoader message="Loading tiers..." />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-full flex-col">
        <PageHeader
          breadcrumbs={[
            { label: "Workspace" },
            { label: "Client Management", href: "/clients-management/clients" },
            { label: "Pricing Tiers" },
          ]}
        />
        <section className="space-y-6 p-6">
          <div className="flex items-center justify-center py-12">
            <div className="text-center">
              <p className="text-sm text-destructive">{error}</p>
            </div>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="flex min-h-full flex-col">
      <PageHeader
        breadcrumbs={[
          { label: "Workspace" },
          { label: "Client Management", href: "/clients-management/clients" },
          { label: "Pricing Tiers" },
        ]}
      />
      <section className="space-y-6 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold text-foreground">Pricing Tiers</h1>
            <p className="text-sm text-muted-foreground">
              Manage pricing tiers and discount groups. Invoices will automatically apply discounts based on client tiers.
            </p>
          </div>
          <TiersPageHeader 
            userRole={user?.role || ""} 
            onAddTier={() => setIsAddDialogOpen(true)}
            onSeedTiers={seedTiers}
            hasTiers={tiers.length > 0}
          />
        </div>

        <TiersTable 
          tiers={tiers} 
          userRole={user?.role || ""}
          onAddTier={() => setIsAddDialogOpen(true)}
          onEditTier={(tier) => {
            setSelectedTier(tier)
            setIsEditDialogOpen(true)
          }}
          onDeleteTier={(tier) => {
            setSelectedTier(tier)
            setIsDeleteDialogOpen(true)
          }}
          onSetDefault={(tier) => {
            setSelectedTier(tier)
            setIsSetDefaultDialogOpen(true)
          }}
          onChangeSortOrder={(tier) => {
            setSelectedTier(tier)
            setIsSortOrderDialogOpen(true)
          }}
          onToggleTier={(tier) => {
            setSelectedTier(tier)
            setIsToggleDialogOpen(true)
          }}
          onBulkToggle={handleBulkToggle}
          onBulkDelete={handleBulkDelete}
          onSeedTiers={seedTiers}
        />
      </section>

      {/* Dialogs */}
      <TierDialog
        open={isAddDialogOpen}
        onOpenChange={setIsAddDialogOpen}
        tier={null}
        onTierCreated={fetchTiers}
      />
      <TierDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        tier={selectedTier}
        onTierCreated={fetchTiers}
      />
      <DeleteTierDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        tier={selectedTier}
        onTierDeleted={fetchTiers}
      />
      <SetDefaultTierDialog
        open={isSetDefaultDialogOpen}
        onOpenChange={setIsSetDefaultDialogOpen}
        tier={selectedTier}
        onTierUpdated={fetchTiers}
      />
      <ChangeSortOrderDialog
        open={isSortOrderDialogOpen}
        onOpenChange={setIsSortOrderDialogOpen}
        tier={selectedTier}
        allTiers={tiers}
        onTierUpdated={fetchTiers}
      />
      <ToggleTierDialog
        open={isToggleDialogOpen}
        onOpenChange={setIsToggleDialogOpen}
        tier={selectedTier}
        onSuccess={fetchTiers}
      />
    </div>
  )
}
