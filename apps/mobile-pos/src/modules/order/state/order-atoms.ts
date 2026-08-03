/**
 * Order state, held in jotai atoms instead of component `useState`.
 *
 * Two base atoms hold the whole transaction — the lines and the order
 * discount. Everything else is derived: `calculatedOrderAtom` runs
 * `calculateSalesOrder` once and every money atom below reads its result, so
 * there is exactly one place the numbers come from. The write-only "action"
 * atoms are the only way to mutate, and they delegate every rule to
 * `../utils/order-utils`.
 */
import { atom } from 'jotai';
import { atomFamily, selectAtom } from 'jotai/utils';

import type { TaxProfile } from '@backsite/shared';

import { CATEGORIES, PRODUCTS, type Product } from '@/data/products';
import { TAX_PROFILE } from '@/data/tax';
import {
  addLine,
  filterProducts,
  findLineByProduct,
  lineQty,
  quickAddQty,
  removeLine,
  sameIds,
  setLineQty,
  upsertLine,
  type LineDraft,
  type OrderFilter,
} from '../utils/order-utils';
import {
  calculateSalesOrder,
  calculateSalesOrderItem,
  totalsOf,
  type Discount,
  type SalesOrder,
  type SalesOrderItem,
  type SalesOrderTotals,
} from '../utils/sales-order';

/** Chip row above the grid: "Semua" first, then every category. */
export const ORDER_FILTERS: OrderFilter[] = ['Semua', ...CATEGORIES];

/** Products that can be rung up. Swap the seed for the product API later. */
export const catalogAtom = atom<Product[]>(PRODUCTS);

/** The basket. Base state — every line and its own discount. */
export const orderLinesAtom = atom<SalesOrderItem[]>([]);

/** The one transaction-wide discount, applied after every line discount. */
export const orderDiscountAtom = atom<Discount | undefined>(undefined);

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

/**
 * The outlet's tax settings. Seeded from dummy data; this is the atom the
 * `GET /outlets/:id/tax-profile` response fills once at launch.
 */
export const taxProfileAtom = atom<TaxProfile>(TAX_PROFILE);

/** The transaction as the calculation service wants it — input only. */
export const salesOrderAtom = atom<SalesOrder>((get) => ({
  items: get(orderLinesAtom),
  orderDiscount: get(orderDiscountAtom),
  taxProfile: get(taxProfileAtom),
}));

/**
 * The calculation. Runs whenever a line or the order discount changes, which is
 * what makes the summary reactive — there is no "hitung" button to press.
 */
export const calculatedOrderAtom = atom((get) =>
  calculateSalesOrder(get(salesOrderAtom))
);

/** Money for the whole basket, without the per-line detail rows carry themselves. */
export const orderTotalsAtom = atom<SalesOrderTotals>((get) =>
  totalsOf(get(calculatedOrderAtom))
);

/**
 * Order-level issues only. Line issues render on their own row, and the
 * equality check keeps this list identical while nothing new goes wrong.
 */
export const orderIssuesAtom = selectAtom(
  calculatedOrderAtom,
  (order) => order.issues.filter((issue) => issue.itemId === undefined),
  (a, b) =>
    a.length === b.length && a.every((issue, index) => issue.code === b[index].code)
);

/** True while nothing has been added yet. */
export const isOrderEmptyAtom = atom((get) => get(orderLinesAtom).length === 0);

/** False while any line or the order discount fails validation. */
export const isOrderValidAtom = atom((get) => get(calculatedOrderAtom).isValid);

/** Existing basket line for the open dialog — the dialog edits when set. */
export const detailLineAtom = atom((get) => {
  const product = get(detailProductAtom);
  return product ? findLineByProduct(get(orderLinesAtom), product.id) : undefined;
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
  atom((get) => findLineByProduct(get(orderLinesAtom), productId))
);

/**
 * One calculated line — gross, discount amount, subtotal and its own validation
 * issues. Derived from the line rather than sliced out of `calculatedOrderAtom`
 * so it recomputes only when that line changes: a line's numbers never depend
 * on the rest of the basket, and the order discount deliberately leaves them
 * alone. `selectAtom` caches on the source line, keeping the result identical
 * across unrelated basket updates.
 */
export const calculatedLineAtomFamily = atomFamily((productId: string) =>
  selectAtom(lineAtomFamily(productId), (line) =>
    line ? calculateSalesOrderItem(line) : undefined
  )
);

/** Basket line ids — stable across changes that don't add or remove a line. */
export const orderLineIdsAtom = selectAtom(
  orderLinesAtom,
  (lines) => lines.map((line) => line.id),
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
  (_get, set, lineId: string, qty: number) => {
    set(orderLinesAtom, (lines) => setLineQty(lines, lineId, qty));
  }
);

/** Remove a line regardless of its quantity. */
export const removeLineAtom = atom(null, (_get, set, lineId: string) => {
  set(orderLinesAtom, (lines) => removeLine(lines, lineId));
});

/** Set or clear the transaction-wide discount. */
export const setOrderDiscountAtom = atom(
  null,
  (_get, set, discount: Discount | undefined) => {
    set(orderDiscountAtom, discount);
  }
);

/** Empty the basket — the order discount goes with it. */
export const clearOrderAtom = atom(null, (_get, set) => {
  set(orderLinesAtom, []);
  set(orderDiscountAtom, undefined);
});

/** Open the detail dialog for a product. */
export const openDetailAtom = atom(null, (_get, set, product: Product) => {
  set(detailProductAtom, product);
});

/** Open the detail dialog for a basket line, resolving it back to its product. */
export const editLineAtom = atom(null, (get, set, line: SalesOrderItem) => {
  const product = get(catalogAtom).find((item) => item.id === line.productId);
  set(detailProductAtom, product ?? null);
});

/** Close the detail dialog without saving. */
export const closeDetailAtom = atom(null, (_get, set) => {
  set(detailProductAtom, null);
});

/** Save the dialog: add or update the line from its draft, then close. */
export const submitDetailAtom = atom(null, (get, set, draft: LineDraft) => {
  const product = get(detailProductAtom);
  if (!product) return;
  set(orderLinesAtom, (lines) => upsertLine(lines, product, draft));
  set(detailProductAtom, null);
});
