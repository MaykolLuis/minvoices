"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Download, PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ClientAddDrawer } from "@/components/clients/client-add-drawer"
import { exportToCsv } from "@/lib/export-csv"

interface ClientsPageHeaderProps {
  userRole: string
  onRefresh?: () => void
  clients?: any[]
}

export function ClientsPageHeader({ userRole, onRefresh, clients = [] }: ClientsPageHeaderProps) {
  const router = useRouter()
  const [isAddDrawerOpen, setIsAddDrawerOpen] = useState(false)
  const canManageClients = userRole === "owner" || userRole === "admin"

  const handleSuccess = () => {
    if (onRefresh) {
      onRefresh()
    } else {
      router.refresh()
    }
  }

  const handleExportCsv = () => {
    if (clients.length === 0) return
    exportToCsv("clients", clients, [
      { key: "name", header: "Name", accessor: (c: any) => c.name },
      { key: "email", header: "Email", accessor: (c: any) => c.email },
      { key: "phone", header: "Phone", accessor: (c: any) => c.phone },
      { key: "company_name", header: "Company", accessor: (c: any) => c.company_name },
      { key: "city", header: "City", accessor: (c: any) => c.city },
      { key: "country", header: "Country", accessor: (c: any) => c.country },
      { key: "tier_name", header: "Tier", accessor: (c: any) => c.tier_name },
      { key: "identification_number", header: "ID Number", accessor: (c: any) => c.identification_number },
      { key: "vat_number", header: "VAT Number", accessor: (c: any) => c.vat_number },
      { key: "status", header: "Status", accessor: (c: any) => c.status },
      { key: "created_at", header: "Created At", accessor: (c: any) => c.created_at },
    ])
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" className="gap-2" onClick={handleExportCsv}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
        {canManageClients && (
          <Button size="sm" onClick={() => setIsAddDrawerOpen(true)}>
            <PlusIcon className="-ms-1 opacity-60" size={16} />
            Add client
          </Button>
        )}
      </div>

      <ClientAddDrawer
        open={isAddDrawerOpen}
        onOpenChange={setIsAddDrawerOpen}
        onSuccess={handleSuccess}
      />
    </>
  )
}
