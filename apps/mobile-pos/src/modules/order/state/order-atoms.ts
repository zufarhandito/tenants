/**
 * Order state, held in jotai atoms instead of component `useState`.
 *
 * Read atoms expose the order; the write-only "action" atoms are the only way
 * to mutate it, and they delegate every rule to `../utils/order-utils`.
 */
import { atom } from 'jotai';
import { atomFamily, selectAtom } from 'jotai/utils';

import { CATEGORIES, PRODUCTS, type Product } from '@/data/products';
import {
  addLine,
  cartTotals,
  filterProducts,
  findLine,
  lineQty,
  quickAddQty,
  removeLine,
  sameIds,
  setLineQty,
  upsertLine,
  type CartLine,
  type Discount,
  type OrderFilter,
} from '../utils/order-utils';

/** Chip row above the grid: "Semua" first, then every category. */
export const ORDER_FILTERS: OrderFilter[] = ['Semua', ...CATEGORIES];

/** Products that can be rung up. Swap the seed for the product API later. */
export const catalogAtom = atom<Product[]>(PRODUCTS);

/** The basket. Base state — everything about the order derives from it. */
export const orderLinesAtom = atom<CartLine[]>([]);

/** Search box contents. */
export const searchQueryAtom = atom('');

/** Selected category chip. */
export const categoryFilterAtom = atom<OrderFilter>('Semua');

/** Product whose detail dialog is open, or `null` when the dialog is closed. */
export const detailProductAtom = atom<Product | null>(null);

/** Catalogue after the search box and the category chip are applied. */
export const visibleProductsAtom = atom((get) =>
  filterProducts(get(catalogAtom), get(searchQueryAtom), get(categoryFilterAtom))
);

/** Item count, subtotal, discount and total for the whole basket. */
export const orderTotalsAtom = atom((get) => cartTotals(get(orderLinesAtom)));

/** True while nothing has been added yet. */
export const isOrderEmptyAtom = atom((get) => get(orderLinesAtom).length === 0);

/** Existing basket line for the open dialog — the dialog edits when set. */
export const detailLineAtom = atom((get) => {
  const product = get(detailProductAtom);
  return product ? findLine(get(orderLinesAtom), product.id) : undefined;
});

/*
 * Fine-grained slices.
 *
 * Everything below exists so a component subscribes to the smallest value it
 * actually renders. jotai bails out of a re-render when a derived atom
 * recomputes to an `Object.is`-equal value, so a card reading only its own
 * quantity stays put while the rest of the basket changes around it.
 */

/** Product count after filtering — the header shows it without reading the list. */
export const visibleCountAtom = atom((get) => get(visibleProductsAtom).length);

/** Total product count, for the "x dari y" line. */
export const catalogCountAtom = atom((get) => get(catalogAtom).length);

/** Quantity of one product in the basket. Undefined when it is not in it. */
export const lineQtyAtomFamily = atomFamily((productId: string) =>
  atom((get) => lineQty(get(orderLinesAtom), productId))
);

/**
 * One basket line. Line objects keep their identity when other lines change,
 * so a row only re-renders when its own line does.
 */
export const lineAtomFamily = atomFamily((productId: string) =>
  atom((get) => findLine(get(orderLinesAtom), productId))
);

/** Basket line ids — stable across changes that don't add or remove a line. */
export const orderLineIdsAtom = selectAtom(
  orderLinesAtom,
  (lines) => lines.map((line) => line.productId),
  sameIds
);

/** Whether one category chip is the selected one. */
export const isFilterActiveAtomFamily = atomFamily((filter: OrderFilter) =>
  atom((get) => get(categoryFilterAtom) === filter)
);

/** Tap-to-add: one piece, or one weighing step for goods sold by weight. */
export const quickAddAtom = atom(null, (_get, set, product: Product) => {
  set(orderLinesAtom, (lines) => addLine(lines, product, quickAddQty(product)));
});

/** Set a line's quantity; zero or below removes the line. */
export const setLineQtyAtom = atom(
  null,
  (_get, set, productId: string, qty: number) => {
    set(orderLinesAtom, (lines) => setLineQty(lines, productId, qty));
  }
);

/** Remove a line regardless of its quantity. */
export const removeLineAtom = atom(null, (_get, set, productId: string) => {
  set(orderLinesAtom, (lines) => removeLine(lines, productId));
});

/** Empty the basket. */
export const clearOrderAtom = atom(null, (_get, set) => {
  set(orderLinesAtom, []);
});

/** Open the detail dialog for a product. */
export const openDetailAtom = atom(null, (_get, set, product: Product) => {
  set(detailProductAtom, product);
});

/** Open the detail dialog for a basket line, resolving it back to its product. */
export const editLineAtom = atom(null, (get, set, line: CartLine) => {
  const product = get(catalogAtom).find((item) => item.id === line.productId);
  set(detailProductAtom, product ?? null);
});

/** Close the detail dialog without saving. */
export const closeDetailAtom = atom(null, (_get, set) => {
  set(detailProductAtom, null);
});

/** Save the dialog: add or update the line with its discount, then close. */
export const submitDetailAtom = atom(
  null,
  (get, set, qty: number, discount: Discount | undefined) => {
    const product = get(detailProductAtom);
    if (!product) return;
    set(orderLinesAtom, (lines) => upsertLine(lines, product, qty, discount));
    set(detailProductAtom, null);
  }
);
