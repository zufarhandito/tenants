/**
 * VAT (PPN) calculation — the single implementation, used by the cashier
 * preview and by the backend at checkout.
 *
 * Nothing here reads a database, a request or a screen: a tax profile and a
 * list of lines go in, the numbers go out. Both callers must use this file. The
 * frontend computes only to show the cashier what the customer will pay; the
 * backend recomputes from its own prices at checkout and stores that result.
 *
 * The rules, in full, so nothing has to be guessed:
 *
 *   collects_vat = false  →  every tax number is 0 and the UI hides the tax row
 *                            entirely (never "PPN: Rp 0").
 *
 *   exclusive (price_includes_tax = false)
 *     DPP   = (gross − discount) × dpp_multiplier
 *     tax   = DPP × rate
 *     total = (gross − discount) + tax        ← tax is added on top
 *
 *   inclusive (price_includes_tax = true)
 *     DPP   = (gross − discount) / (1 + rate × dpp_multiplier)
 *     tax   = DPP × rate
 *     total = (gross − discount)              ← unchanged; tax is already inside
 *
 * Two rules that hold in every branch:
 *
 *   - Discount is ALWAYS subtracted before the DPP is computed. Tax is never
 *     charged on money the customer did not pay.
 *   - Tax is computed per line, from that line's own category, never from the
 *     grand total. An order-level discount is spread across the lines first —
 *     see `allocateOrderDiscount`.
 *
 * No rate is ever written down here. 11%, 12%, and the 11/12 `dpp_multiplier`
 * that produces an effective 11% at a 12% rate all live in `tax_categories`
 * rows, because they change by regulation and by product.
 */

/**
 * Tenant-level tax settings, `tax_profiles`. Fetched once at app launch from
 * `GET /outlets/:id/tax-profile`.
 *
 * Field names match the database columns and the JSON on the wire exactly:
 * there is no camelCase mapping layer for these values, so a snapshot can be
 * inserted straight into its columns and mismatches are visible at a glance.
 */
export interface TaxProfile {
  /** A non-PKP shop does not collect VAT at all. */
  collects_vat: boolean
  /** Whether the catalogue prices already contain the tax. */
  price_includes_tax: boolean
  /**
   * Round the grand total to this multiple of rupiah (100 is common at a
   * counter with no small change). 0 or 1 means no rounding.
   */
  rounding_to: number
}

/** Product-level tax settings, `tax_categories`. */
export interface TaxCategory {
  id: string
  name: string
  /** NUMERIC(5,4) — 0.1200 is 12%. */
  rate: number
  /**
   * NUMERIC(10,8) — the fraction of the price that is taxable ("DPP nilai
   * lain"). 1 for a normal good; 11/12 = 0.91666667 makes a 12% rate collect
   * an effective 11%.
   */
  dpp_multiplier: number
}

/** One line handed to the calculation. Money is in whole rupiah. */
export interface TaxLineInput {
  id: string
  /** qty × unit price, before any discount. */
  gross: number
  /**
   * Everything taken off this line: its own discount plus its share of any
   * order-level discount. Already resolved to rupiah.
   */
  discount: number
  /** Missing or null means the line is not taxed. */
  tax_category?: TaxCategory | null
}

/**
 * A calculated line. The first five fields are exactly the columns the backend
 * snapshots into `order_items` — see `toOrderItemTaxSnapshot`.
 */
export interface TaxLineResult {
  id: string
  tax_category_id: string | null
  /** The rate that was applied, frozen at this moment. */
  tax_rate: number
  dpp_multiplier: number
  /** DPP — the taxable base. */
  taxable_amount: number
  tax_amount: number
  /** What this line adds to what the customer pays, tax included. */
  line_total: number
}

export interface TaxTotals {
  lines: TaxLineResult[]
  /** Σ line net of tax, after every discount. */
  subtotal_before_tax: number
  taxable_total: number
  tax_total: number
  /** Σ line_total, before the profile's rounding. */
  total_before_rounding: number
  /** What `rounding_to` moved the total by; 0 when it is off. */
  rounding_adjustment: number
  grand_total: number
  /** Carried through so the UI never has to re-read the profile to render. */
  collects_vat: boolean
  price_includes_tax: boolean
}

/** Rupiah has no sub-unit in practice, so every stored amount is whole. */
function toRupiah(value: number): number {
  return Math.round(value)
}

/** The columns `order_items` freezes at checkout. */
export function toOrderItemTaxSnapshot(line: TaxLineResult): {
  tax_category_id: string | null
  tax_rate: number
  dpp_multiplier: number
  taxable_amount: number
  tax_amount: number
} {
  return {
    tax_category_id: line.tax_category_id,
    tax_rate: line.tax_rate,
    dpp_multiplier: line.dpp_multiplier,
    taxable_amount: line.taxable_amount,
    tax_amount: line.tax_amount,
  }
}

/**
 * One line, start to finish. The base is the discounted price — never the
 * gross — and which formula applies is decided by the profile, not by the
 * caller.
 */
export function calculateLineTax(
  profile: TaxProfile,
  line: TaxLineInput,
): TaxLineResult {
  const base = Math.max(line.gross - line.discount, 0)
  const category = line.tax_category

  // Non-PKP, or a line with no tax category: no tax, and the UI hides the row.
  if (!profile.collects_vat || !category) {
    return {
      id: line.id,
      tax_category_id: category?.id ?? null,
      tax_rate: 0,
      dpp_multiplier: 0,
      taxable_amount: 0,
      tax_amount: 0,
      line_total: base,
    }
  }

  const { rate, dpp_multiplier } = category

  if (profile.price_includes_tax) {
    // The price the customer sees is final; the tax is extracted from it.
    const divisor = 1 + rate * dpp_multiplier
    const taxable = divisor === 0 ? 0 : base / divisor
    return {
      id: line.id,
      tax_category_id: category.id,
      tax_rate: rate,
      dpp_multiplier,
      taxable_amount: toRupiah(taxable),
      tax_amount: toRupiah(taxable * rate),
      // Unchanged: an inclusive price already contains its tax.
      line_total: base,
    }
  }

  const taxable = base * dpp_multiplier
  const tax = toRupiah(taxable * rate)
  return {
    id: line.id,
    tax_category_id: category.id,
    tax_rate: rate,
    dpp_multiplier,
    taxable_amount: toRupiah(taxable),
    tax_amount: tax,
    // Added on top.
    line_total: base + tax,
  }
}

/** Rounds to the nearest multiple; `to` of 0 or 1 leaves the value alone. */
export function roundTotal(total: number, to: number): number {
  if (!Number.isFinite(to) || to <= 1) return toRupiah(total)
  return Math.round(total / to) * to
}

/**
 * The whole order. Every line must already carry its final discount, order
 * discount included — `allocateOrderDiscount` is how that share is worked out.
 */
export function calculateOrderTax(
  profile: TaxProfile,
  lines: TaxLineInput[],
): TaxTotals {
  const calculated = lines.map((line) => calculateLineTax(profile, line))

  let taxableTotal = 0
  let taxTotal = 0
  let totalBeforeRounding = 0
  for (const line of calculated) {
    taxableTotal += line.taxable_amount
    taxTotal += line.tax_amount
    totalBeforeRounding += line.line_total
  }

  const grandTotal = roundTotal(totalBeforeRounding, profile.rounding_to)

  return {
    lines: calculated,
    // Inclusive prices carry the tax inside the line total, so the net is the
    // total less the tax either way.
    subtotal_before_tax: totalBeforeRounding - taxTotal,
    taxable_total: taxableTotal,
    tax_total: taxTotal,
    total_before_rounding: totalBeforeRounding,
    rounding_adjustment: grandTotal - totalBeforeRounding,
    grand_total: grandTotal,
    collects_vat: profile.collects_vat,
    price_includes_tax: profile.price_includes_tax,
  }
}

/**
 * Spreads an order-level discount across lines in proportion to what each line
 * is worth, so tax stays a per-line calculation on what the customer actually
 * paid for that line.
 *
 * The shares are whole rupiah and their sum is exactly the discount: the
 * remainder goes to the lines with the largest fractional part, so no rupiah is
 * created or lost by rounding.
 *
 * `lineNets` are the line amounts after their own line discounts.
 */
export function allocateOrderDiscount(
  lineNets: number[],
  orderDiscount: number,
): number[] {
  const total = lineNets.reduce((sum, net) => sum + net, 0)
  if (orderDiscount <= 0 || total <= 0) return lineNets.map(() => 0)

  // Never give away more than the lines are worth.
  const capped = Math.min(orderDiscount, total)

  const exact = lineNets.map((net) => (net * capped) / total)
  const shares = exact.map((share) => Math.floor(share))
  let remainder = capped - shares.reduce((sum, share) => sum + share, 0)

  const order = exact
    .map((share, index) => ({ index, fraction: share - Math.floor(share) }))
    .sort((a, b) => b.fraction - a.fraction)

  for (const { index } of order) {
    if (remainder <= 0) break
    shares[index] += 1
    remainder -= 1
  }

  return shares
}

/**
 * Whether the receipt and the cashier screen show a tax row at all. A non-PKP
 * shop shows nothing — not a zero.
 */
export function showTaxLine(totals: TaxTotals): boolean {
  return totals.collects_vat && totals.tax_total > 0
}

/**
 * What that row is called. Inclusive tax is labelled so the cashier can see the
 * total is not about to move.
 */
export function taxLineLabel(totals: TaxTotals): string {
  return totals.price_includes_tax ? 'PPN (termasuk)' : 'PPN'
}
