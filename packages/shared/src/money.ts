/**
 * Money arithmetic. Every calculation in this package goes through here.
 *
 * The rule the rest of the package relies on:
 *
 *   **Money crosses a function boundary as a whole-rupiah `number`. Anything
 *   that is not exact in binary floating point — ×, ÷, a percentage, a tax
 *   rate — happens on a `Decimal` in between.**
 *
 * Both halves matter. A `number` at the boundary keeps the results JSON-safe
 * and directly insertable into an `INTEGER` column, and whole rupiah below
 * 2^53 add and subtract exactly, so a running total is never wrong. The
 * `Decimal` in the middle is what stops `0.1 * 3`, `55000 * 0.12` and
 * `base / (1 + 0.12 * 11/12)` from drifting a rupiah — the errors that turn a
 * cashier's preview and the backend's recomputation at payment into two
 * different numbers.
 *
 * Do not `Math.round` money anywhere outside this file. `toRupiah` is the one
 * quantisation point, and it rounds half **away from zero** (`ROUND_HALF_UP`),
 * which is what "pembulatan" means at a counter. `Math.round` rounds half
 * toward +∞, so it disagrees on negative halves; that difference is the reason
 * this is centralised rather than repeated.
 */
import Decimal from 'decimal.js'

/**
 * Our own constructor, not the global one. `Decimal.set` is process-wide: a
 * dependency — or the backend's own code — reconfiguring it would silently
 * change every total this package produces.
 *
 * `precision` is far above anything rupiah needs, so intermediate division
 * (the inclusive-tax DPP, a proportional discount share) is exact to well past
 * the digit that could round. The exponent bounds only keep `toString` out of
 * scientific notation, which would otherwise leak into a rendered label.
 */
const MoneyDecimal = Decimal.clone({
  precision: 40,
  rounding: Decimal.ROUND_HALF_UP,
  toExpNeg: -30,
  toExpPos: 40,
})

/** Anything a `Decimal` can be built from — a number, a string, a `Decimal`. */
export type MoneyValue = Decimal.Value

/** Every `Decimal` in this package is made here, so all of them share the config. */
export function money(value: MoneyValue): Decimal {
  return new MoneyDecimal(value)
}

export const ZERO: Decimal = money(0)

/**
 * The quantisation point: a `Decimal` becomes the whole rupiah that is stored,
 * rendered and handed to the next function.
 */
export function toRupiah(value: MoneyValue): number {
  return money(value).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber()
}

/** Σ, in one `Decimal`, so a long list of lines cannot accumulate drift. */
export function sum(values: MoneyValue[]): Decimal {
  return values.reduce<Decimal>((total, value) => total.plus(value), ZERO)
}

/** Σ, quantised — the form a total is stored and rendered in. */
export function sumRupiah(values: MoneyValue[]): number {
  return toRupiah(sum(values))
}

/** Never below zero: a line, a discount or a total that would go negative is 0. */
export function atLeastZero(value: MoneyValue): Decimal {
  return Decimal.max(money(value), ZERO)
}

/** Clamps to `[min, max]`, for a discount capped at the base it applies to. */
export function clampMoney(value: MoneyValue, min: MoneyValue, max: MoneyValue): Decimal {
  return Decimal.min(Decimal.max(money(value), min), max)
}

/** `percent` of `base`, e.g. `percentOf(33333, 15)`. `percent` is 0–100. */
export function percentOf(base: MoneyValue, percent: MoneyValue): Decimal {
  return money(base).times(percent).dividedBy(100)
}

/**
 * Rounds to the nearest multiple of `to` — cash rounding, where the counter has
 * no coins below `rounding_to`. `to` of 0, 1 or anything non-finite is rounding
 * turned off, and only the quantisation to whole rupiah remains.
 */
export function roundToMultiple(value: MoneyValue, to: number): number {
  if (!Number.isFinite(to) || to <= 1) return toRupiah(value)
  return money(value).dividedBy(to).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).times(to).toNumber()
}

/**
 * "Rp62.000". Written out by hand rather than through `Intl`, because Hermes
 * builds do not all ship the ICU data `Intl.NumberFormat` needs and the same
 * string has to come out of the phone, the browser and the server.
 */
export function formatRupiah(value: MoneyValue): string {
  const rounded = toRupiah(value)
  const sign = rounded < 0 ? '-' : ''
  const digits = Math.abs(rounded).toString()
  return `${sign}Rp${digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`
}
