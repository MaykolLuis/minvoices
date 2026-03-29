"use client"

import * as React from "react"
import { Download, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { UserAddDrawer } from "@/components/users/user-add-drawer"
import { useRouter } from "next/navigation"
import { exportToCsv } from "@/lib/export-csv"
import { type WorkspaceUser } from "@/lib/auth"

interface UsersPageHeaderProps {
  users?: WorkspaceUser[]
}

export function UsersPageHeader({ users = [] }: UsersPageHeaderProps) {
  const [isAddDrawerOpen, setIsAddDrawerOpen] = React.useState(false)
  const router = useRouter()

  const handleSuccess = () => {
    router.refresh()
  }

  const handleExportCsv = () => {
    if (users.length === 0) return
    exportToCsv("users", users, [
      { key: "name", header: "Name", accessor: (u) => u.name },
      { key: "email", header: "Email", accessor: (u) => u.email },
      { key: "phone", header: "Phone", accessor: (u) => u.phone },
      { key: "role", header: "Role", accessor: (u) => u.role },
      { key: "job_title", header: "Profession", accessor: (u) => u.job_title_name },
      { key: "country", header: "Country", accessor: (u) => u.country },
      { key: "city", header: "City", accessor: (u) => u.city },
      { key: "status", header: "Status", accessor: (u) => u.suspended_at ? "Suspended" : "Active" },
      { key: "created_at", header: "Created At", accessor: (u) => u.created_at },
    ])
  }

  return (
    <>
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" size="sm" className="gap-2" onClick={handleExportCsv}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
        <Button size="sm" className="gap-2" onClick={() => setIsAddDrawerOpen(true)}>
          <Plus className="h-4 w-4" />
          Add user
        </Button>
      </div>

      <UserAddDrawer
        open={isAddDrawerOpen}
        onOpenChange={setIsAddDrawerOpen}
        onSuccess={handleSuccess}
      />
    </>
  )
}
