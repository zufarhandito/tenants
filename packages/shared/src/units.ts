/**
 * Quantities and how they are written.
 *
 * Separate from `./money` because a quantity is not money: it has three
 * decimals rather than none, and it is the one number in an order line that is
 * legitimately fractional. It goes through `Decimal` for the same reason money
 * does — `0.1 + 0.2` is a real weight a cashier will type, and the backend has
 * to agree with the phone about what it means when it validates the payment.
 */
import { money } from './money'

/** `kg` items are weighed, so their quantity may be fractional. */
export type Unit = 'pcs' | 'kg'

/**
 * A weighed quantity is meaningful down to the gram and no further. Also the
 * precision the column stores, so anything below it is dust, not a weight.
 */
export const QTY_DECIMALS = 3

/** Weighed goods step by 0.25 kg, discrete goods by 1. */
export function stepFor(unit: Unit): number {
  return unit === 'kg' ? 0.25 : 1
}

/** Pieces sell one at a time; weighed goods sell by one step of the scale. */
export function minQtyFor(unit: Unit): number {
  return stepFor(unit)
}

/**
 * Quantities are settled here after every edit, so `0.1 + 0.2` is 0.3 and a
 * line's weight is the weight rather than the weight plus a few femtograms.
 */
export function roundQty(qty: number): number {
  return money(qty).toDecimalPlaces(QTY_DECIMALS).toNumber()
}

/** Weighed goods show up to 3 decimals with an id-ID comma; pcs stay integer. */
export function formatQty(qty: number, unit: Unit): string {
  if (unit === 'pcs') return money(qty).toDecimalPlaces(0).toString()
  // `toDecimalPlaces` does not pad, so 0.25 stays "0,25" rather than "0,250".
  return money(qty).toDecimalPlaces(QTY_DECIMALS).toString().replace('.', ',')
}
