import type { Product, Unit } from '@/data/products';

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
