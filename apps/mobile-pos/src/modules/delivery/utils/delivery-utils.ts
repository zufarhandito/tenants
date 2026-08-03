/**
 * Delivery queue rules — filtering, ordering, ageing and stock checks.
 *
 * Like the order module's utils: no React, no jotai, data in and data out. The
 * status machine lives next door in `./delivery-status`, and the money is not
 * decided here at all — `toSalesOrder` hands the order to the same
 * `calculateSalesOrder` the cashier's basket uses.
 */
import type { TaxProfile } from '@backsite/shared';

import type { DeliveryOrder, DeliveryStatus } from '@/data/deliveries';
import type { Product } from '@/data/products';
import type { SalesOrder, SalesOrderItem } from '@/modules/order/utils/sales-order';

/** Status chip row above the queue: "Semua" first, then every status. */
export type DeliveryFilter = DeliveryStatus | 'ALL';

export const DELIVERY_STATUSES: DeliveryStatus[] = [
  'NEW',
  'PREPARING',
  'READY',
  'DELIVERING',
  'COMPLETED',
  'CANCELLED',
];

export const DELIVERY_FILTERS: DeliveryFilter[] = ['ALL', ...DELIVERY_STATUSES];

/** A new order older than this has been sitting too long; the card says so. */
export const ACCEPT_SLA_MINUTES = 10;

/**
 * The transaction the calculation engine understands. This is the whole reuse:
 * a delivery order is a sales order with an address attached, so it is priced
 * by the same pipeline, ongkir included.
 */
export function toSalesOrder(
  order: DeliveryOrder,
  taxProfile?: TaxProfile
): SalesOrder {
  return {
    items: order.items,
    orderDiscount: order.orderDiscount,
    deliveryFee: order.deliveryFee,
    taxProfile,
  };
}

/** Queue order: what needs a decision first, oldest of those at the top. */
const STATUS_PRIORITY: Record<DeliveryStatus, number> = {
  NEW: 0,
  PREPARING: 1,
  READY: 2,
  DELIVERING: 3,
  COMPLETED: 4,
  CANCELLED: 5,
};

export function sortDeliveries(orders: DeliveryOrder[]): DeliveryOrder[] {
  return [...orders].sort((a, b) => {
    const byStatus = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
    return byStatus === 0 ? a.placedAt - b.placedAt : byStatus;
  });
}

/** Matches the order number, the customer, their phone or their address. */
export function filterDeliveries(
  orders: DeliveryOrder[],
  query: string,
  filter: DeliveryFilter
): DeliveryOrder[] {
  const needle = query.trim().toLowerCase();
  return orders.filter((order) => {
    const matchesFilter = filter === 'ALL' || order.status === filter;
    const matchesQuery =
      needle === '' ||
      order.code.toLowerCase().includes(needle) ||
      order.customer.name.toLowerCase().includes(needle) ||
      order.customer.phone.replace(/-/g, '').includes(needle.replace(/-/g, '')) ||
      order.customer.address.toLowerCase().includes(needle);
    return matchesFilter && matchesQuery;
  });
}

export function countByStatus(
  orders: DeliveryOrder[],
  filter: DeliveryFilter
): number {
  if (filter === 'ALL') return orders.length;
  return orders.filter((order) => order.status === filter).length;
}

export function findDelivery(
  orders: DeliveryOrder[],
  id: string
): DeliveryOrder | undefined {
  return orders.find((order) => order.id === id);
}

/** Whole minutes since the order arrived. */
export function ageMinutes(order: DeliveryOrder, now: number): number {
  return Math.max(Math.floor((now - order.placedAt) / 60_000), 0);
}

/** "baru saja" / "12 mnt" / "2 jam 5 mnt" — short enough for a queue card. */
export function formatAge(minutes: number): string {
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} mnt`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} jam` : `${hours} jam ${rest} mnt`;
}

/** A new order left waiting past the SLA. Cards colour their age from this. */
export function isOverdue(order: DeliveryOrder, now: number): boolean {
  return order.status === 'NEW' && ageMinutes(order, now) >= ACCEPT_SLA_MINUTES;
}

/** Clock time in 24h, for the timeline and the scheduled slot. */
export function formatClock(at: number): string {
  const date = new Date(at);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}.${minutes}`;
}

export type StockShortage = {
  productName: string;
  needed: number;
  available: number;
};

/**
 * Lines the shop cannot actually fill. Checked before accepting rather than
 * after, so the cashier substitutes or rejects instead of promising goods that
 * are not on the shelf.
 */
export function stockShortages(
  items: SalesOrderItem[],
  products: Product[]
): StockShortage[] {
  const shortages: StockShortage[] = [];
  for (const item of items) {
    const product = products.find((candidate) => candidate.id === item.productId);
    // An unknown product is the ordering app's problem to fix, not a shortage.
    if (!product || product.stock >= item.qty) continue;
    shortages.push({
      productName: item.productName,
      needed: item.qty,
      available: product.stock,
    });
  }
  return shortages;
}
