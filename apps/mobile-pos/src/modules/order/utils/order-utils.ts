/**
 * Basket editing — the rules for turning products into order lines.
 *
 * No money is decided here: every total, discount amount and validation
 * message comes from `./sales-order`. These functions take a line list and
 * hand back a new one, and like that file they import neither React nor jotai.
 */
import type { Product, ProductCategory } from '@/data/products';
import { stepFor } from '@/data/products';
import { taxCategoryFor } from '@/data/tax';
import type { Discount, SalesOrderItem } from './sales-order';

/** Category filter, plus the "no filter" option shown first in the chip row. */
export type OrderFilter = ProductCategory | 'Semua';

/** The editable half of a line — what the product dialog collects. */
export type LineDraft = {
  qty: number;
  unitPrice: number;
  discount?: Discount;
};

/**
 * Name, price and tax category are snapshotted rather than referenced, so a
 * catalogue change mid-transaction never shifts what is already in the basket.
 * The basket merges by product, so the line id is the product id.
 */
export function lineFromProduct(
  product: Product,
  draft: LineDraft
): SalesOrderItem {
  return {
    id: product.id,
    productId: product.id,
    productName: product.name,
    unit: product.unit,
    qty: draft.qty,
    unitPrice: draft.unitPrice,
    discount: draft.discount,
    taxCategory: taxCategoryFor(product),
  };
}

/** The draft a dialog starts from when the product is not in the basket yet. */
export function draftFromProduct(product: Product): LineDraft {
  return { qty: stepFor(product.unit), unitPrice: product.price };
}

/** The draft a dialog starts from when it is editing an existing line. */
export function draftFromLine(line: SalesOrderItem): LineDraft {
  return { qty: line.qty, unitPrice: line.unitPrice, discount: line.discount };
}

/** Adds to an existing line when the product is already in the basket. */
export function addLine(
  lines: SalesOrderItem[],
  product: Product,
  qty: number
): SalesOrderItem[] {
  const index = lines.findIndex((line) => line.productId === product.id);
  if (index === -1) {
    return [...lines, lineFromProduct(product, { qty, unitPrice: product.price })];
  }

  const next = [...lines];
  next[index] = { ...next[index], qty: roundQty(next[index].qty + qty) };
  return next;
}

/*
 * The three editors below key on the line id rather than the product, so they
 * work on any sales order: the cashier's basket, where the id is the product
 * id because it merges by product, and a delivery order, which may well carry
 * the same product twice.
 */

/** Setting a quantity to zero or below removes the line. */
export function setLineQty(
  lines: SalesOrderItem[],
  lineId: string,
  qty: number
): SalesOrderItem[] {
  const rounded = roundQty(qty);
  if (rounded <= 0) return lines.filter((line) => line.id !== lineId);
  return lines.map((line) =>
    line.id === lineId ? { ...line, qty: rounded } : line
  );
}

export function setLineDiscount(
  lines: SalesOrderItem[],
  lineId: string,
  discount: Discount | undefined
): SalesOrderItem[] {
  return lines.map((line) =>
    line.id === lineId ? { ...line, discount } : line
  );
}

export function removeLine(
  lines: SalesOrderItem[],
  lineId: string
): SalesOrderItem[] {
  return lines.filter((line) => line.id !== lineId);
}

/** Keeps weighed quantities free of floating-point dust (0.1 + 0.2 etc). */
export function roundQty(qty: number): number {
  return Number(qty.toFixed(3));
}

/** The line with this id, wherever it lives. */
export function findLine(
  lines: SalesOrderItem[],
  lineId: string
): SalesOrderItem | undefined {
  return lines.find((line) => line.id === lineId);
}

/**
 * The basket line for a product, or `undefined` when it is not in the basket.
 * Catalogue-facing: a product card asks "am I in the basket, and how many?".
 */
export function findLineByProduct(
  lines: SalesOrderItem[],
  productId: string
): SalesOrderItem | undefined {
  return lines.find((line) => line.productId === productId);
}

/** Quantity already in the basket — `undefined` reads as "not in the basket". */
export function lineQty(
  lines: SalesOrderItem[],
  productId: string
): number | undefined {
  return findLineByProduct(lines, productId)?.qty;
}

/** One tap adds a whole piece, or one weighing step for goods sold by weight. */
export function quickAddQty(product: Product): number {
  return stepFor(product.unit);
}

/**
 * The dialog's save: replace the line's editable half when the product is
 * already in the basket, otherwise add it from the draft.
 */
export function upsertLine(
  lines: SalesOrderItem[],
  product: Product,
  draft: LineDraft
): SalesOrderItem[] {
  const existing = findLineByProduct(lines, product.id);
  if (!existing) {
    return [...lines, lineFromProduct(product, { ...draft, qty: roundQty(draft.qty) })];
  }

  return lines.map((line) =>
    line.productId === product.id
      ? {
          ...line,
          qty: roundQty(draft.qty),
          unitPrice: draft.unitPrice,
          discount: draft.discount,
        }
      : line
  );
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
