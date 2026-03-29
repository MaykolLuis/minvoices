"use client"

import * as React from "react"
import { Check, ChevronDown, Plus, FolderTree, Folder, FolderOpen, Loader2 } from "lucide-react"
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface Category {
  id: string
  name: string
  description: string | null
  parent_id: string | null
  sort_order: number
  is_active: number
}

interface CategorySelectorProps {
  categories: Category[]
  value: string
  onValueChange: (value: string) => void
  onAddNewCategory?: (newCategory: Category) => void
  placeholder?: string
  disabled?: boolean
  label?: string
  required?: boolean
  showAddNew?: boolean
}

export function CategorySelector({
  categories,
  value,
  onValueChange,
  onAddNewCategory,
  placeholder = "Select category",
  disabled = false,
  label = "Category",
  required = false,
  showAddNew = true,
}: CategorySelectorProps) {
  const [open, setOpen] = React.useState(false)
  const [isAddDialogOpen, setIsAddDialogOpen] = React.useState(false)
  const [newCategoryName, setNewCategoryName] = React.useState("")
  const [newCategoryDescription, setNewCategoryDescription] = React.useState("")
  const [newCategoryParentId, setNewCategoryParentId] = React.useState("")
  const [isCreating, setIsCreating] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  // Filter only active categories for selection
  const activeCategories = React.useMemo(() => {
    return categories.filter(cat => cat.is_active === 1)
  }, [categories])

  // Get parent categories (categories without parent)
  const parentCategories = React.useMemo(() => {
    return activeCategories.filter(cat => !cat.parent_id)
  }, [activeCategories])

  const selectedCategory = React.useMemo(() => {
    return categories.find((cat) => cat.id === value)
  }, [categories, value])

  const getParentName = (parentId: string | null) => {
    if (!parentId) return null
    const parent = categories.find(cat => cat.id === parentId)
    return parent?.name || null
  }

  const handleAddNew = () => {
    setIsAddDialogOpen(true)
    setOpen(false)
  }

  const handleCreate = async () => {
    if (!newCategoryName.trim()) {
      setError("Category name is required")
      return
    }

    setIsCreating(true)
    setError(null)

    try {
      const response = await fetch("/api/product-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCategoryName.trim(),
          description: newCategoryDescription.trim() || null,
          parent_id: newCategoryParentId || null,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        const newCategory = data.category
        
        if (onAddNewCategory) {
          onAddNewCategory(newCategory)
        }
        
        onValueChange(newCategory.id)
        
        // Dispatch event to refresh sidebar
        window.dispatchEvent(new CustomEvent("categories-changed"))
        
        setNewCategoryName("")
        setNewCategoryDescription("")
        setNewCategoryParentId("")
        setIsAddDialogOpen(false)
      } else {
        const data = await response.json()
        setError(data.error || "Failed to create category")
      }
    } catch (error) {
      console.error("Failed to create category:", error)
      setError("Failed to create category")
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="category">{label}{required ? "" : " (optional)"}</Label>
        <div className="relative">
          <FolderTree className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground z-10" />
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-expanded={open}
                disabled={disabled}
                className="w-full justify-between border-input bg-background pl-10 pr-3 font-normal outline-none outline-offset-0 hover:bg-background focus-visible:outline-[3px] h-10 rounded-md border text-left flex items-center disabled:cursor-not-allowed disabled:opacity-50"
                id="category"
                role="combobox"
              >
                <span className="truncate">
                  {selectedCategory ? (
                    <span className="flex items-center gap-2">
                      {selectedCategory.name}
                      {selectedCategory.parent_id && (
                        <span className="text-muted-foreground text-xs">
                          ({getParentName(selectedCategory.parent_id)})
                        </span>
                      )}
                    </span>
                  ) : (
                    placeholder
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
                <CommandInput placeholder="Find category" />
                <CommandList>
                  <CommandEmpty>No category found.</CommandEmpty>
                  <CommandGroup>
                    <CommandItem
                      onSelect={() => {
                        onValueChange("")
                        setOpen(false)
                      }}
                      value="__none__ No category"
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-muted-foreground">No category</span>
                        {!value && (
                          <Check className="ml-2" size={16} />
                        )}
                      </div>
                    </CommandItem>
                    {activeCategories.map((category) => (
                      <CommandItem
                        key={category.id}
                        onSelect={() => {
                          onValueChange(category.id)
                          setOpen(false)
                        }}
                        value={`${category.id} ${category.name}`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span className={`flex items-center gap-2 ${category.parent_id ? "pl-4" : ""}`}>
                            {category.parent_id ? (
                              <FolderOpen className="size-4 text-amber-500" />
                            ) : (
                              <Folder className="size-4 text-blue-500" />
                            )}
                            {category.name}
                            {category.parent_id && (
                              <span className="text-muted-foreground text-xs">
                                ({getParentName(category.parent_id)})
                              </span>
                            )}
                          </span>
                          {value === category.id && (
                            <Check className="ml-2" size={16} />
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
                          New category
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

      {/* Add new category dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setError(null)
          setNewCategoryName("")
          setNewCategoryDescription("")
          setNewCategoryParentId("")
        }
        setIsAddDialogOpen(open)
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add New Category</DialogTitle>
            <DialogDescription>
              Create a new product category.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="newCategoryName">Category name</Label>
              <Input
                id="newCategoryName"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="e.g. Electronics"
                autoFocus
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="newCategoryParent">Parent category (optional)</Label>
              <Select
                value={newCategoryParentId}
                onValueChange={setNewCategoryParentId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select parent category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No parent (top-level)</SelectItem>
                  {parentCategories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="newCategoryDescription">Description (optional)</Label>
              <Textarea
                id="newCategoryDescription"
                value={newCategoryDescription}
                onChange={(e) => setNewCategoryDescription(e.target.value)}
                placeholder="Brief description of the category..."
                rows={2}
              />
            </div>

            {error && (
              <div className="text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-md px-3 py-2">
                {error}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsAddDialogOpen(false)
                setError(null)
                setNewCategoryName("")
                setNewCategoryDescription("")
                setNewCategoryParentId("")
              }}
              disabled={isCreating}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleCreate} disabled={isCreating}>
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create Category"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
