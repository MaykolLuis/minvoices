import * as React from "react"

type TableElementProps = React.HTMLAttributes<HTMLTableElement>

type TableSectionProps = React.HTMLAttributes<HTMLTableSectionElement>

type TableRowProps = React.HTMLAttributes<HTMLTableRowElement>

type TableCellProps = React.TdHTMLAttributes<HTMLTableCellElement>

type TableHeadCellProps = React.ThHTMLAttributes<HTMLTableCellElement>

export const Table = React.forwardRef<HTMLTableElement, TableElementProps>(function Table(
  { className, ...props },
  ref,
) {
  return (
    <div className="relative w-full overflow-auto">
      <table
        ref={ref}
        className={"w-full caption-bottom text-sm text-foreground/90 " + (className ?? "")}
        {...props}
      />
    </div>
  )
})

export const TableHeader = React.forwardRef<HTMLTableSectionElement, TableSectionProps>(
  function TableHeader({ className, ...props }, ref) {
    return (
      <thead
        ref={ref}
        className={"text-xs uppercase tracking-wide text-muted-foreground " + (className ?? "")}
        {...props}
      />
    )
  },
)

export const TableBody = React.forwardRef<HTMLTableSectionElement, TableSectionProps>(function TableBody(
  { className, ...props },
  ref,
) {
  return <tbody ref={ref} className={className} {...props} />
})

export const TableRow = React.forwardRef<HTMLTableRowElement, TableRowProps>(function TableRow(
  { className, ...props },
  ref,
) {
  return (
    <tr
      ref={ref}
      className={
        "border-b border-border/70 transition-colors hover:bg-muted/30 data-[state=selected]:bg-muted " +
        (className ?? "")
      }
      {...props}
    />
  )
})

export const TableHead = React.forwardRef<HTMLTableCellElement, TableHeadCellProps>(function TableHead(
  { className, ...props },
  ref,
) {
  return (
    <th
      ref={ref}
      className={"px-4 py-3 text-left font-semibold text-muted-foreground bg-muted/50 border-b border-border " + (className ?? "")}
      {...props}
    />
  )
})

export const TableCell = React.forwardRef<HTMLTableCellElement, TableCellProps>(function TableCell(
  { className, ...props },
  ref,
) {
  return <td ref={ref} className={"px-4 py-3 " + (className ?? "")}
  {...props}
  />
})
