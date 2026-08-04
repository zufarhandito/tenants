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
 *     harga jual = (gross − discount)
 *     DPP        = harga jual × dpp_multiplier
 *     tax        = DPP × rate
 *     total      = harga jual + tax           ← tax is added on top
 *
 *   inclusive (price_includes_tax = true)
 *     harga jual = (gross − discount) / (1 + rate × dpp_multiplier)
 *     DPP        = harga jual × dpp_multiplier
 *     tax        = DPP × rate
 *     total      = (gross − discount)         ← unchanged; tax is already inside
 *
 * The two branches are the same three steps; inclusive only has to recover the
 * harga jual from a price that already contains the tax. **`dpp_multiplier` is
 * applied in both.** Skipping it on the inclusive side collects the full rate
 * on the harga jual — 12% where the DPP scheme exists to collect 11% — and puts
 * the harga jual in `taxable_amount`, which is the column for the DPP.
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
 *
 * Every rate and every division runs on a `Decimal` from `./money` — a rate is
 * a fraction that binary floating point cannot hold, and `11/12` is the worst
 * of them. Money still enters and leaves as whole-rupiah numbers.
 *
 * `../docs/ppn.md` is the long form: where the 11/12 comes from, the three
 * amounts that are easy to confuse, and the bug this file used to have.
 */
import {
  atLeastZero,
  clampMoney,
  money,
  roundToMultiple,
  sum,
  sumRupiah,
  toRupiah,
  ZERO,
} from './money'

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
  const base = atLeastZero(money(line.gross).minus(line.discount))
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
      line_total: toRupiah(base),
    }
  }

  const { rate, dpp_multiplier } = category

  if (profile.price_includes_tax) {
    // The price the customer sees is final, so the harga jual has to be
    // recovered from it before anything else — that is all the division does.
    const divisor = money(1).plus(money(rate).times(dpp_multiplier))
    const hargaJual = divisor.isZero() ? ZERO : base.dividedBy(divisor)
    // And then the same DPP as the exclusive branch takes. Dropping this step
    // is what made an 11% scheme collect 12%.
    const taxable = hargaJual.times(dpp_multiplier)
    return {
      id: line.id,
      tax_category_id: category.id,
      tax_rate: rate,
      dpp_multiplier,
      // Both quantised from the unrounded DPP rather than from each other, so
      // the stored `tax_amount` is the rate applied to the real base.
      taxable_amount: toRupiah(taxable),
      tax_amount: toRupiah(taxable.times(rate)),
      // Unchanged: an inclusive price already contains its tax.
      line_total: toRupiah(base),
    }
  }

  const taxable = base.times(dpp_multiplier)
  const tax = toRupiah(taxable.times(rate))
  return {
    id: line.id,
    tax_category_id: category.id,
    tax_rate: rate,
    dpp_multiplier,
    taxable_amount: toRupiah(taxable),
    tax_amount: tax,
    // Added on top.
    line_total: toRupiah(base.plus(tax)),
  }
}

/**
 * Rounds to the nearest multiple; `to` of 0 or 1 leaves the value alone. The
 * tax profile's name for `roundToMultiple` — `rounding_to` is the only thing
 * that ever decides the multiple.
 */
export function roundTotal(total: number, to: number): number {
  return roundToMultiple(total, to)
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

  const taxableTotal = sumRupiah(calculated.map((line) => line.taxable_amount))
  const taxTotal = sumRupiah(calculated.map((line) => line.tax_amount))
  const totalBeforeRounding = sumRupiah(calculated.map((line) => line.line_total))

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
  const total = sum(lineNets)
  if (orderDiscount <= 0 || total.lessThanOrEqualTo(0)) return lineNets.map(() => 0)

  // Never give away more than the lines are worth. Quantised here, so the
  // shares below can add up to it exactly.
  const capped = toRupiah(clampMoney(orderDiscount, 0, total))

  const exact = lineNets.map((net) => money(net).times(capped).dividedBy(total))
  const shares = exact.map((share) => share.floor().toNumber())
  let remainder = capped - shares.reduce((running, share) => running + share, 0)

  const order = exact
    .map((share, index) => ({ index, fraction: share.minus(share.floor()) }))
    .sort((a, b) => b.fraction.comparedTo(a.fraction))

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
