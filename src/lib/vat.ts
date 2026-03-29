/**
 * Centralized VAT / tax calculation utilities.
 *
 * All prices in the system are NET (excl. tax) unless explicitly stated.
 * These helpers ensure consistent tax math across the entire application.
 */

// ─── Core calculation helpers ────────────────────────────────────────

/**
 * Compute the gross (incl. tax) price from a net price and a tax rate.
 * @param netPrice  Price excluding tax
 * @param taxRate   Tax rate as a percentage (e.g. 21 for 21%)
 */
export function priceInclTax(netPrice: number, taxRate: number | null | undefined): number {
  const rate = taxRate ?? 0
  return netPrice * (1 + rate / 100)
}

/**
 * Compute the tax amount for a given net price.
 */
export function taxAmount(netPrice: number, taxRate: number | null | undefined): number {
  return netPrice * ((taxRate ?? 0) / 100)
}

// ─── Invoice line-item canonical calculation ─────────────────────────

export interface LineAmounts {
  /** Net subtotal: qty × unit_price */
  total: number
  /** Discount applied: total × (discountPercent / 100) */
  discount_amount: number
  /** Tax on net-after-discount */
  tax_amount: number
  /** Final line total incl. tax */
  line_total: number
}

/**
 * Canonical per-line calculation used by invoice new/edit pages,
 * preview drawer, and PDF generation.
 *
 * Rules:
 *   total            = quantity × unit_price
 *   discount_amount  = total × (discountPercent / 100)
 *   net_after_disc   = total − discount_amount
 *   tax_amount       = net_after_disc × (tax_rate / 100)
 *   line_total       = net_after_disc + tax_amount
 */
export function computeLineAmounts(
  quantity: number,
  unitPrice: number,
  taxRateSnapshot: number | null | undefined,
  discountPercent: number = 0,
): LineAmounts {
  const total = quantity * unitPrice
  const discount_amount = total * (discountPercent / 100)
  const netAfterDiscount = total - discount_amount
  const tax_amount_val = netAfterDiscount * ((taxRateSnapshot ?? 0) / 100)
  const line_total = netAfterDiscount + tax_amount_val
  return { total, discount_amount, tax_amount: tax_amount_val, line_total }
}

// ─── Bundle effective tax rate helper ────────────────────────────────

/**
 * Returns the VAT rate to use for a bundle in display contexts.
 *
 * - `components_plus_labor` → uses effective_tax_rate (blended rate)
 * - `fixed_total`           → uses tax_rate (single bundle-level rate)
 */
export function bundleVatRate(bundle: {
  pricing_mode: string
  effective_tax_rate?: number | null
  tax_rate?: number | null
}): number {
  if (bundle.pricing_mode === "components_plus_labor" && bundle.effective_tax_rate != null) {
    return bundle.effective_tax_rate
  }
  return bundle.tax_rate ?? 0
}

/**
 * Compute the gross price of a bundle (incl. all taxes).
 *
 * For components_plus_labor: net_price + components_tax_total + labor_tax
 * For fixed_total:           net_price × (1 + tax_rate / 100)
 */
export function bundlePriceInclTax(bundle: {
  pricing_mode: string
  computed_price?: number | null
  tax_rate?: number | null
  effective_tax_rate?: number | null
  components_tax_total?: number | null
  labor_tax?: number | null
}): number {
  const net = bundle.computed_price ?? 0
  if (bundle.pricing_mode === "components_plus_labor") {
    return net + (bundle.components_tax_total ?? 0) + (bundle.labor_tax ?? 0)
  }
  return priceInclTax(net, bundle.tax_rate)
}

// ─── VAT breakdown (grouping by rate) ────────────────────────────────

export interface VatBreakdownEntry {
  rate: number
  amount: number
}

/**
 * Build a VAT breakdown from an array of items, each with a tax rate
 * and tax amount. Returns sorted entries by ascending rate.
 */
export function buildVatBreakdown(
  items: { tax_rate_snapshot?: number; tax_amount?: number }[],
): VatBreakdownEntry[] {
  const map = new Map<number, number>()
  for (const item of items) {
    const rate = item.tax_rate_snapshot || 0
    const amt = item.tax_amount || 0
    if (rate > 0 && amt > 0) {
      map.set(rate, (map.get(rate) || 0) + amt)
    }
  }
  return Array.from(map.entries())
    .map(([rate, amount]) => ({ rate, amount }))
    .sort((a, b) => a.rate - b.rate)
}

// ─── Formatting helpers ──────────────────────────────────────────────

/**
 * Format a currency amount using Intl.NumberFormat.
 * Falls back to plain formatting if the currency code is invalid.
 */
export function formatCurrencyAmount(
  amount: number,
  currencyCode: string,
  locale: string = "en-US",
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currencyCode,
      minimumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${currencyCode} ${amount.toFixed(2)}`
  }
}
