"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { AuditTable } from "@/components/audit/audit-table"
import { Button } from "@/components/ui/button"
import { Archive } from "lucide-react"
import { cn } from "@/lib/utils"

type AuditEntry = {
  id: string
  user_name: string
  user_email: string
  user_role: string
  action: string
  details?: string | null
  created_at: string
  ip_address?: string | null
  user_agent?: string | null
  user_profile_image?: string | null
  user_thumbnail?: string | null
}

type ActionOption = {
  value: string
  label: string
}

type AuditPageClientProps = {
  entries: AuditEntry[]
  actionOptions: ActionOption[]
  canDelete: boolean
  showArchived?: boolean
}

export function AuditPageClient({ entries, actionOptions, canDelete, showArchived = false }: AuditPageClientProps) {
  const router = useRouter()

  const handleDeleteLog = async (logId: string) => {
    try {
      const response = await fetch(`/api/audit-logs/${logId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        router.refresh()
      }
    } catch (error) {
      console.error("Failed to delete log:", error)
    }
  }

  const toggleArchived = () => {
    if (showArchived) {
      router.push("/logs")
    } else {
      router.push("/logs?showArchived=true")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button
          variant={showArchived ? "default" : "outline"}
          size="sm"
          onClick={toggleArchived}
          className={cn(showArchived && "bg-amber-500 hover:bg-amber-600 text-white")}
        >
          <Archive className="size-3.5 mr-1.5" />
          {showArchived ? "Showing archived" : "Show archived"}
        </Button>
      </div>
      <AuditTable
        entries={entries}
        actionOptions={actionOptions}
        canDelete={canDelete}
        onDeleteLog={handleDeleteLog}
      />
    </div>
  )
}
