/**
 * Order state, held in jotai atoms instead of component `useState`.
 *
 * Read atoms expose the order; the write-only "action" atoms below are the only
 * way to mutate it, and they delegate the actual rules to `../utils/order-utils`.
 */
import { type CartLine, cartTotal, type Product } from '@backsite/shared'
import { atom } from 'jotai'
import { addProduct, changeQuantity, countItems, removeProduct } from '../utils/order-utils'

// Static catalog for now — swap for a backend RPC route (e.g. client.products.$get()) later.
const STATIC_CATALOG: Product[] = [
  { id: 1, name: 'Espresso', price: 18000, category: 'Coffee' },
  { id: 2, name: 'Cappuccino', price: 28000, category: 'Coffee' },
  { id: 3, name: 'Caffe Latte', price: 30000, category: 'Coffee' },
  { id: 4, name: 'Matcha Latte', price: 32000, category: 'Non-coffee' },
  { id: 5, name: 'Croissant', price: 25000, category: 'Pastry' },
  { id: 6, name: 'Chocolate Muffin', price: 22000, category: 'Pastry' },
]

/** Products the cashier can ring up. */
export const catalogAtom = atom<Product[]>(STATIC_CATALOG)

/** The order being rung up. Base state — everything else derives from it. */
export const orderLinesAtom = atom<CartLine[]>([])

/** Order total in IDR. */
export const orderTotalAtom = atom((get) => cartTotal(get(orderLinesAtom)))

/** Number of units in the order. */
export const orderItemCountAtom = atom((get) => countItems(get(orderLinesAtom)))

/** True while nothing has been added yet. */
export const isOrderEmptyAtom = atom((get) => get(orderLinesAtom).length === 0)

/** Add one unit of a product to the order. */
export const addProductAtom = atom(null, (_get, set, product: Product) => {
  set(orderLinesAtom, (lines) => addProduct(lines, product))
})

/** Nudge a line's quantity; the line disappears when it reaches zero. */
export const changeQuantityAtom = atom(null, (_get, set, productId: number, delta: number) => {
  set(orderLinesAtom, (lines) => changeQuantity(lines, productId, delta))
})

/** Remove a line regardless of its quantity. */
export const removeProductAtom = atom(null, (_get, set, productId: number) => {
  set(orderLinesAtom, (lines) => removeProduct(lines, productId))
})

/** Empty the order — used after a successful charge. */
export const clearOrderAtom = atom(null, (_get, set) => {
  set(orderLinesAtom, [])
})
