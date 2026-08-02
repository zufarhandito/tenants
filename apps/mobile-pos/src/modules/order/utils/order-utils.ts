/**
 * Pure order logic — moved here from `src/lib/cart.ts`.
 *
 * Nothing in this file imports React or jotai: data in, data out. The atoms in
 * `../state/order-atoms.ts` stay thin because every rule lives here, and these
 * functions can be exercised without rendering anything.
 */
import type { Product, ProductCategory, Unit } from '@/data/products';
import { stepFor } from '@/data/products';

export type Discount = { type: 'amount' | 'percent'; value: number };

/**
 * Name and price are snapshotted rather than referenced, so a price change
 * mid-transaction never shifts what is already in the basket.
 */
export type CartLine = {
  productId: string;
  name: string;
  unitPrice: number;
  unit: Unit;
  qty: number;
  discount?: Discount;
};

export type CartTotals = {
  itemCount: number;
  subtotal: number;
  discountTotal: number;
  total: number;
};

/** Category filter, plus the "no filter" option shown first in the chip row. */
export type OrderFilter = ProductCategory | 'Semua';

export function lineFromProduct(product: Product, qty: number): CartLine {
  return {
    productId: product.id,
    name: product.name,
    unitPrice: product.price,
    unit: product.unit,
    qty,
  };
}

export function lineGross(line: CartLine): number {
  return Math.round(line.unitPrice * line.qty);
}

/** Never exceeds the line's own gross, so a line can't go negative. */
export function lineDiscount(line: CartLine): number {
  if (!line.discount) return 0;
  const gross = lineGross(line);
  const raw =
    line.discount.type === 'percent'
      ? (gross * line.discount.value) / 100
      : line.discount.value;
  return Math.min(Math.max(Math.round(raw), 0), gross);
}

export function lineTotal(line: CartLine): number {
  return lineGross(line) - lineDiscount(line);
}

export function cartTotals(lines: CartLine[]): CartTotals {
  let subtotal = 0;
  let discountTotal = 0;
  for (const line of lines) {
    subtotal += lineGross(line);
    discountTotal += lineDiscount(line);
  }
  return {
    itemCount: lines.length,
    subtotal,
    discountTotal,
    total: subtotal - discountTotal,
  };
}

/** Adds to an existing line when the product is already in the basket. */
export function addLine(
  lines: CartLine[],
  product: Product,
  qty: number
): CartLine[] {
  const index = lines.findIndex((line) => line.productId === product.id);
  if (index === -1) return [...lines, lineFromProduct(product, qty)];

  const next = [...lines];
  next[index] = { ...next[index], qty: roundQty(next[index].qty + qty) };
  return next;
}

/** Setting a quantity to zero or below removes the line. */
export function setLineQty(
  lines: CartLine[],
  productId: string,
  qty: number
): CartLine[] {
  const rounded = roundQty(qty);
  if (rounded <= 0) return lines.filter((line) => line.productId !== productId);
  return lines.map((line) =>
    line.productId === productId ? { ...line, qty: rounded } : line
  );
}

export function setLineDiscount(
  lines: CartLine[],
  productId: string,
  discount: Discount | undefined
): CartLine[] {
  return lines.map((line) =>
    line.productId === productId ? { ...line, discount } : line
  );
}

export function removeLine(lines: CartLine[], productId: string): CartLine[] {
  return lines.filter((line) => line.productId !== productId);
}

/** Keeps weighed quantities free of floating-point dust (0.1 + 0.2 etc). */
export function roundQty(qty: number): number {
  return Number(qty.toFixed(3));
}

/** The basket line for a product, or `undefined` when it is not in the basket. */
export function findLine(
  lines: CartLine[],
  productId: string
): CartLine | undefined {
  return lines.find((line) => line.productId === productId);
}

/** Quantity already in the basket — `undefined` reads as "not in the basket". */
export function lineQty(
  lines: CartLine[],
  productId: string
): number | undefined {
  return findLine(lines, productId)?.qty;
}

/** One tap adds a whole piece, or one weighing step for goods sold by weight. */
export function quickAddQty(product: Product): number {
  return stepFor(product.unit);
}

/**
 * The modal's save: set the quantity when the product is already in the basket,
 * otherwise add it, then apply the discount either way.
 */
export function upsertLine(
  lines: CartLine[],
  product: Product,
  qty: number,
  discount: Discount | undefined
): CartLine[] {
  const withLine = findLine(lines, product.id)
    ? setLineQty(lines, product.id, qty)
    : addLine(lines, product, qty);
  return setLineDiscount(withLine, product.id, discount);
}

/** Shallow id-list equality, so a re-derived list of the same ids compares equal. */
export function sameIds(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

/** Catalogue search — matches on product name or barcode, then category. */
export function filterProducts(
  products: Product[],
  query: string,
  filter: OrderFilter
): Product[] {
  const needle = query.trim().toLowerCase();
  return products.filter((product) => {
    const matchesFilter = filter === 'Semua' || product.category === filter;
    const matchesQuery =
      needle === '' ||
      product.name.toLowerCase().includes(needle) ||
      product.barcode.includes(needle);
    return matchesFilter && matchesQuery;
  });
}
