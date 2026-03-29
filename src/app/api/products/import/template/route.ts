import { NextResponse } from "next/server"

const TEMPLATE_HEADERS = [
  "name",
  "type",
  "sku",
  "description",
  "unit_price",
  "cost_price",
  "currency_code",
  "category",
  "unit",
  "tax_rate",
  "track_inventory",
  "opening_stock_qty",
  "opening_stock_location",
  "is_active",
]

const EXAMPLE_ROWS = [
  [
    "Widget A",
    "physical",
    "WDG-001",
    "A sample physical product",
    "29.99",
    "12.50",
    "",
    "Electronics",
    "pcs",
    "Standard VAT 20%",
    "true",
    "100",
    "Main Stock",
    "true",
  ],
  [
    "Consulting Hour",
    "service",
    "SVC-001",
    "One hour of consulting",
    "150.00",
    "",
    "",
    "Services",
    "hr",
    "Standard VAT 20%",
    "",
    "",
    "",
    "true",
  ],
]

export async function GET() {
  const escapeCell = (v: string) => {
    if (v.includes(",") || v.includes('"') || v.includes("\n")) {
      return `"${v.replace(/"/g, '""')}"`
    }
    return v
  }

  const lines = [
    TEMPLATE_HEADERS.map(escapeCell).join(","),
    ...EXAMPLE_ROWS.map(row => row.map(escapeCell).join(",")),
  ]

  const csv = "\uFEFF" + lines.join("\n")

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="product-import-template.csv"',
    },
  })
}
