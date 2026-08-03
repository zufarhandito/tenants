/**
 * Shared domain model used by both the backend (`@backsite/backend`) and the
 * frontend (`@backsite/frontend`). This is the single source of truth for the
 * `User` shape.
 */

/**
 * VAT calculation. Preview and checkout must both go through this — the
 * formulas live in exactly one place.
 */
export * from './tax'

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
