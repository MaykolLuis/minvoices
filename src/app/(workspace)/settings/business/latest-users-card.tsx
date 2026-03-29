"use client"

import { UserPlus, Calendar, Crown, Shield, Briefcase, IdCardLanyard } from "lucide-react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

interface LatestUser {
  id: string
  name: string
  email: string
  role: "owner" | "admin" | "employee"
  created_at: string
  job_title?: string | null
  profile_image?: string | null
  thumbnail_path?: string | null
}

interface LatestUsersCardProps {
  users: LatestUser[]
  currentUserRole?: "owner" | "admin" | "employee"
}

export function LatestUsersCard({ users, currentUserRole }: LatestUsersCardProps) {
  const router = useRouter()
  
  const getRoleIcon = (role: string) => {
    switch (role) {
      case "owner":
        return Crown
      case "admin":
        return Shield
      default:
        return IdCardLanyard
    }
  }

  const getRoleColor = (role: string) => {
    switch (role) {
      case "owner":
        return "text-amber-600 dark:text-amber-400"
      case "admin":
        return "text-blue-600 dark:text-blue-400"
      default:
        return "text-gray-600 dark:text-gray-400"
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffTime = Math.abs(now.getTime() - date.getTime())
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
    
    if (diffDays === 0) return "Today"
    if (diffDays === 1) return "Yesterday"
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
    return `${Math.floor(diffDays / 30)} months ago`
  }

  if (!users || users.length === 0) {
    return (
      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="space-y-1 mb-6">
          <h2 className="text-lg font-semibold">Latest team members</h2>
          <p className="text-sm text-muted-foreground">
            Recently added users to this business.
          </p>
        </div>
        <div className="flex flex-col items-center justify-center py-6 text-center">
          <UserPlus className="h-10 w-10 text-muted-foreground/50 mb-2" />
          <p className="text-xs text-muted-foreground">No team members yet</p>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold">Latest team members</h2>
          <p className="text-xs text-muted-foreground">
            Recently added users to this business.
          </p>
        </div>
        {(currentUserRole === "owner" || currentUserRole === "admin") && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/users")}
            className="text-xs h-7 px-2 text-primary hover:text-primary/80"
          >
            View all
          </Button>
        )}
      </div>

      <div className="space-y-2">
        {users.map((user, index) => {
          const RoleIcon = getRoleIcon(user.role)
          return (
            <div
              key={user.id}
              className="flex items-center gap-2 p-2 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors"
            >
              <Avatar className="size-7 flex-shrink-0">
                {(user.thumbnail_path || user.profile_image) && (
                  <AvatarImage src={user.thumbnail_path || user.profile_image!} alt={user.name} />
                )}
                <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                  {user.name.split(' ').slice(0, 2).map(word => word.charAt(0).toUpperCase()).join('')}
                </AvatarFallback>
              </Avatar>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <p className="text-sm font-medium truncate">{user.name}</p>
                  <RoleIcon className={`h-3 w-3 flex-shrink-0 ${getRoleColor(user.role)}`} />
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="truncate">{user.email}</span>
                  {user.job_title && (
                    <>
                      <span className="flex-shrink-0">•</span>
                      <span className="truncate">{user.job_title}</span>
                    </>
                  )}
                </div>
              </div>
              
              <div className="flex items-center gap-1 text-xs text-muted-foreground flex-shrink-0">
                <Calendar className="h-3 w-3" />
                <span className="hidden sm:inline">{formatDate(user.created_at)}</span>
                <span className="sm:hidden">{formatDate(user.created_at).split(' ')[0]}</span>
              </div>
            </div>
          )
        })}
      </div>

      {users.length > 0 && (
        <div className="mt-3 pt-3 border-t">
          <p className="text-xs text-muted-foreground text-center">
            Latest {users.length} team members
          </p>
        </div>
      )}
    </div>
  )
}
