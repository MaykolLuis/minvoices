/**
 * Generic CSV export utility.
 * Accepts an array of objects and column definitions, generates a CSV string,
 * and triggers a browser download.
 */

interface CsvColumn<T> {
  key: string
  header: string
  accessor: (row: T) => string | number | null | undefined
}

export function exportToCsv<T>(
  filename: string,
  data: T[],
  columns: CsvColumn<T>[],
) {
  const escapeCell = (value: string | number | null | undefined): string => {
    if (value == null) return ""
    const str = String(value)
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }

  const headerRow = columns.map((col) => escapeCell(col.header)).join(",")
  const dataRows = data.map((row) =>
    columns.map((col) => escapeCell(col.accessor(row))).join(","),
  )

  const csvContent = [headerRow, ...dataRows].join("\n")
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)

  const link = document.createElement("a")
  link.href = url
  link.download = `${filename}.csv`
  link.style.display = "none"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
