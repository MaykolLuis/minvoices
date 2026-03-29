"use client"

import * as React from "react"
import { StickyNote, Plus, Pencil, Trash2, Loader2, Search, ChevronDown, ChevronUp, ChevronLeft, ChevronRight } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { PageLoader } from "@/components/ui/page-loader"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { toast } from "sonner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface ProductNote {
  id: string
  product_id: string
  business_id: string
  note: string
  created_by: string | null
  user_name?: string | null
  user_email?: string | null
  created_at: string
  updated_at: string
}

interface ProductNotesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: { id: string; name: string } | null
  canManage?: boolean
}

export function ProductNotesDialog({ 
  open, 
  onOpenChange, 
  product,
  canManage = false 
}: ProductNotesDialogProps) {
  const [notes, setNotes] = React.useState<ProductNote[]>([])
  const [loading, setLoading] = React.useState(true)
  const [isAdding, setIsAdding] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [deleteId, setDeleteId] = React.useState<string | null>(null)
  const [newNote, setNewNote] = React.useState("")
  const [editNote, setEditNote] = React.useState("")
  const [saving, setSaving] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [expandedNotes, setExpandedNotes] = React.useState<Set<string>>(new Set())
  const [page, setPage] = React.useState(1)
  const pageSize = 5

  const fetchNotes = React.useCallback(async () => {
    if (!product) return
    setLoading(true)
    try {
      const response = await fetch(`/api/products/${product.id}/notes`)
      if (response.ok) {
        const data = await response.json()
        setNotes(data.notes || [])
      }
    } catch (err) {
      console.error("Failed to fetch notes:", err)
    } finally {
      setLoading(false)
    }
  }, [product])

  React.useEffect(() => {
    if (open && product) {
      fetchNotes()
    }
  }, [open, product, fetchNotes])

  const handleAddNote = async () => {
    if (!newNote.trim() || !product) return
    setSaving(true)
    try {
      const response = await fetch(`/api/products/${product.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: newNote.trim() }),
      })
      if (response.ok) {
        setNewNote("")
        setIsAdding(false)
        fetchNotes()
        toast.success("Note added")
      } else {
        toast.error("Failed to add note")
      }
    } catch (err) {
      console.error("Failed to add note:", err)
      toast.error("Failed to add note")
    } finally {
      setSaving(false)
    }
  }

  const handleUpdateNote = async (noteId: string) => {
    if (!editNote.trim() || !product) return
    setSaving(true)
    try {
      const response = await fetch(`/api/products/${product.id}/notes/${noteId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: editNote.trim() }),
      })
      if (response.ok) {
        setEditingId(null)
        setEditNote("")
        fetchNotes()
        toast.success("Note updated")
      } else {
        toast.error("Failed to update note")
      }
    } catch (err) {
      console.error("Failed to update note:", err)
      toast.error("Failed to update note")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteNote = async () => {
    if (!deleteId || !product) return
    setDeleting(true)
    try {
      const response = await fetch(`/api/products/${product.id}/notes/${deleteId}`, {
        method: "DELETE",
      })
      if (response.ok) {
        setDeleteId(null)
        fetchNotes()
        toast.success("Note deleted")
      } else {
        toast.error("Failed to delete note")
      }
    } catch (err) {
      console.error("Failed to delete note:", err)
      toast.error("Failed to delete note")
    } finally {
      setDeleting(false)
    }
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  const toggleExpand = (noteId: string) => {
    setExpandedNotes(prev => {
      const newSet = new Set(prev)
      if (newSet.has(noteId)) {
        newSet.delete(noteId)
      } else {
        newSet.add(noteId)
      }
      return newSet
    })
  }

  const filteredNotes = React.useMemo(() => {
    if (!search.trim()) return notes
    const searchLower = search.toLowerCase()
    return notes.filter(note => 
      note.note.toLowerCase().includes(searchLower) ||
      note.user_name?.toLowerCase().includes(searchLower)
    )
  }, [notes, search])

  const paginatedNotes = React.useMemo(() => {
    const start = (page - 1) * pageSize
    return filteredNotes.slice(start, start + pageSize)
  }, [filteredNotes, page])

  const totalPages = Math.ceil(filteredNotes.length / pageSize)

  const truncateNote = (text: string, maxLength = 150) => {
    if (text.length <= maxLength) return { text, truncated: false }
    return { text: text.slice(0, maxLength) + '...', truncated: true }
  }

  if (!product) return null

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[800px] max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <StickyNote className="h-5 w-5" />
              Internal Notes - {product.name}
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-hidden flex flex-col gap-4">
            {canManage && !isAdding && (
              <Button variant="outline" onClick={() => setIsAdding(true)} className="w-fit">
                <Plus className="h-4 w-4 mr-2" />
                Add Note
              </Button>
            )}

            {isAdding && (
              <div className="space-y-2 p-3 border rounded-lg bg-muted/30">
                <Textarea
                  placeholder="Write an internal note..."
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  rows={3}
                  className="resize-none"
                  autoFocus
                />
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={() => { setIsAdding(false); setNewNote("") }}>
                    Cancel
                  </Button>
                  <Button size="sm" onClick={handleAddNote} disabled={saving || !newNote.trim()}>
                    {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                    Save Note
                  </Button>
                </div>
              </div>
            )}

            {/* Search */}
            {notes.length > 0 && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search notes..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                  className="pl-9"
                />
              </div>
            )}

            <div className="flex-1 overflow-auto border rounded-lg">
              {loading ? (
                <PageLoader message="Loading notes..." />
              ) : notes.length === 0 ? (
                <div className="text-center py-12">
                  <StickyNote className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">No internal notes yet.</p>
                  {canManage && (
                    <p className="text-xs text-muted-foreground mt-1">
                      Click "Add Note" to create the first note.
                    </p>
                  )}
                </div>
              ) : filteredNotes.length === 0 ? (
                <div className="text-center py-12">
                  <Search className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">No notes match your search.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[45%]">Note</TableHead>
                      <TableHead>Created By</TableHead>
                      <TableHead>Date</TableHead>
                      {canManage && <TableHead className="w-[80px] text-right">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedNotes.map((note) => {
                      const isExpanded = expandedNotes.has(note.id)
                      const { text: displayText, truncated } = truncateNote(note.note)
                      
                      return (
                        <TableRow key={note.id}>
                          <TableCell className="align-top">
                            {editingId === note.id ? (
                              <div className="space-y-2">
                                <Textarea
                                  value={editNote}
                                  onChange={(e) => setEditNote(e.target.value)}
                                  rows={3}
                                  className="resize-none text-sm"
                                  autoFocus
                                />
                                <div className="flex gap-2">
                                  <Button variant="ghost" size="sm" onClick={() => { setEditingId(null); setEditNote("") }}>
                                    Cancel
                                  </Button>
                                  <Button size="sm" onClick={() => handleUpdateNote(note.id)} disabled={saving || !editNote.trim()}>
                                    {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                                    Save
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div>
                                <p className="text-sm whitespace-pre-wrap">
                                  {isExpanded ? note.note : displayText}
                                </p>
                                {truncated && (
                                  <Button
                                    variant="link"
                                    size="sm"
                                    className="h-auto p-0 text-xs text-primary"
                                    onClick={() => toggleExpand(note.id)}
                                  >
                                    {isExpanded ? (
                                      <>Show less <ChevronUp className="h-3 w-3 ml-1" /></>
                                    ) : (
                                      <>Show more <ChevronDown className="h-3 w-3 ml-1" /></>
                                    )}
                                  </Button>
                                )}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="align-top">
                            <span className="text-sm">{note.user_name || "Unknown"}</span>
                          </TableCell>
                          <TableCell className="align-top">
                            <span className="text-sm text-muted-foreground whitespace-nowrap">
                              {formatDate(note.created_at)}
                            </span>
                          </TableCell>
                          {canManage && (
                            <TableCell className="align-top text-right">
                              {editingId !== note.id && (
                                <div className="flex justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0"
                                    onClick={() => { setEditingId(note.id); setEditNote(note.note) }}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                                    onClick={() => setDeleteId(note.id)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Page {page} of {totalPages} ({filteredNotes.length} notes)
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Note</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this note? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteNote} disabled={deleting} className="bg-destructive hover:bg-destructive/90">
              {deleting && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
