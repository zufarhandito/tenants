/**
 * Pure order/cart logic. No React, no jotai — just data in, data out, so the
 * rules stay testable and the atoms in `../state/order-atoms.ts` stay thin.
 */
import { type CartLine, cartTotal, formatIDR, type Product } from '@backsite/shared'

/** Find the line holding `productId`, or `undefined` when it is not in the order yet. */
export function findLine(lines: CartLine[], productId: number): CartLine | undefined {
  return lines.find((line) => line.product.id === productId)
}

/** Add one unit of `product`, merging into the existing line when there already is one. */
export function addProduct(lines: CartLine[], product: Product): CartLine[] {
  if (findLine(lines, product.id)) {
    return lines.map((line) =>
      line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line,
    )
  }
  return [...lines, { product, quantity: 1 }]
}

/** Nudge a line's quantity by `delta`. Lines that drop to zero leave the order. */
export function changeQuantity(lines: CartLine[], productId: number, delta: number): CartLine[] {
  return lines
    .map((line) =>
      line.product.id === productId ? { ...line, quantity: line.quantity + delta } : line,
    )
    .filter((line) => line.quantity > 0)
}

/** Drop a line outright, whatever its quantity. */
export function removeProduct(lines: CartLine[], productId: number): CartLine[] {
  return lines.filter((line) => line.product.id !== productId)
}

/** Subtotal for a single line (price * quantity). */
export function lineSubtotal(line: CartLine): number {
  return line.product.price * line.quantity
}

/** Total units in the order — distinct from `lines.length`, which counts lines. */
export function countItems(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0)
}

/** Message shown by the (still fake) charge flow. */
export function orderSummary(lines: CartLine[]): string {
  return `Charged ${formatIDR(cartTotal(lines))} for ${lines.length} item(s). (demo)`
}
