"use client"

import * as React from "react"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CreateBusinessDialog } from "@/components/create-business-dialog"
import { useRouter } from "next/navigation"

export function BusinessesPageHeader() {
  const [isDialogOpen, setIsDialogOpen] = React.useState(false)
  const router = useRouter()

  const handleBusinessCreated = () => {
    router.refresh()
  }

  return (
    <>
      <Button onClick={() => setIsDialogOpen(true)}>
        <Plus className="mr-2 size-4" />
        Add Business
      </Button>
      <CreateBusinessDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onBusinessCreated={handleBusinessCreated}
      />
    </>
  )
}
