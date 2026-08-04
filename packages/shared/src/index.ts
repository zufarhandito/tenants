/**
 * Shared domain model used by both the backend (`@backsite/backend`) and the
 * frontend (`@backsite/frontend`). This is the single source of truth for the
 * `User` shape.
 */

/**
 * The transaction engine. The cashier app prices a basket with it and the
 * backend re-runs it to validate the payment, so a total can only ever be
 * decided in one place.
 *
 *   money.ts        Decimal arithmetic — the only place money is rounded
 *   units.ts        quantities: `kg` is fractional, `pcs` is not
 *   tax.ts          VAT (PPN), the rules a regulator owns
 *   sales-order.ts  the pipeline: discounts, tax, ongkir, cash rounding
 */
export * from './money'
export * from './sales-order'
export * from './tax'
export * from './units'

export type UserRole = 'admin' | 'member'

export interface User {
  id: number
  name: string
  email: string
  role: UserRole
}

/** Runtime helper shared across apps — demonstrates value (not just type) reuse. */
export function formatUserLabel(user: User): string {
  return `${user.name} <${user.email}>`
}

/** Product catalog item — used by the POS (cashier) app. `price` is in IDR. */
export interface Product {
  id: number
  name: string
  price: number
  category: string
}

/** A line in the cashier cart. */
export interface CartLine {
  product: Product
  quantity: number
}

const idrFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

/** Format a number as Indonesian Rupiah, e.g. `formatIDR(15000)` -> "Rp 15.000". */
export function formatIDR(amount: number): string {
  return idrFormatter.format(amount)
}

/** Sum the cart total (quantity * price) across all lines. */
export function cartTotal(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0)
}
