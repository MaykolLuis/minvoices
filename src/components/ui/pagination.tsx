import Link from "next/link"

import { cn } from "@/lib/utils"

export type PaginationProps = React.ComponentPropsWithoutRef<typeof PaginationContent>

export const Pagination = ({ className, ...props }: React.HTMLAttributes<HTMLElement>) => (
  <nav
    role="navigation"
    aria-label="pagination"
    className={cn("mx-auto flex w-full items-center justify-center", className)}
    {...props}
  />
)

export const PaginationContent = ({ className, ...props }: React.HTMLAttributes<HTMLElement>) => (
  <ul className={cn("flex flex-row flex-wrap items-center gap-2", className)} {...props} />
)

export const PaginationItem = ({ className, ...props }: React.HTMLAttributes<HTMLLIElement>) => (
  <li className={cn(className)} {...props} />
)

export type PaginationLinkProps = React.ComponentProps<typeof Link> & {
  isActive?: boolean
}

export const PaginationLink = ({ isActive, className, ...props }: PaginationLinkProps) => (
  <Link
    aria-current={isActive ? "page" : undefined}
    className={cn(
      "inline-flex h-9 min-w-[36px] items-center justify-center rounded-full border border-border bg-background px-3 text-sm font-medium text-foreground transition hover:bg-muted",
      isActive && "border-primary bg-primary/10 text-primary",
      className,
    )}
    {...props}
  />
)

export const PaginationPrevious = ({ className, ...props }: PaginationLinkProps) => (
  <PaginationLink className={cn("px-3", className)} {...props} />
)

export const PaginationNext = PaginationPrevious

export const PaginationEllipsis = ({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) => (
  <span className={cn("px-2 text-muted-foreground", className)} {...props}>
    …
    <span className="sr-only">More pages</span>
  </span>
)
