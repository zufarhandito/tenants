/**
 * The delivery status machine.
 *
 * Every transition a cashier can make is one row of `TRANSITIONS`, so the
 * action bar is rendered from the table rather than from a chain of `if`s, and
 * adding a state later means adding rows. Pure functions only: this file
 * decides what is allowed and what the order looks like afterwards, and the
 * atoms just apply the result.
 */
import type { DeliveryOrder, DeliveryStatus } from '@/data/deliveries';
import type { CalculatedSalesOrder } from '@/modules/order/utils/sales-order';
import type { StockShortage } from './delivery-utils';

export type DeliveryActionKind =
  | 'ACCEPT'
  | 'REJECT'
  | 'PACKED'
  | 'DISPATCH'
  | 'COMPLETE'
  | 'CANCEL'
  | 'FAIL';

export type DeliveryTransition = {
  action: DeliveryActionKind;
  /** The button's words. */
  label: string;
  from: DeliveryStatus[];
  to: DeliveryStatus;
  /** `primary` is the expected next step, `danger` ends the order early. */
  tone: 'primary' | 'danger';
  /** The cashier must pick a reason before this one goes through. */
  requiresReason: boolean;
};

const TRANSITIONS: DeliveryTransition[] = [
  {
    action: 'ACCEPT',
    label: 'Terima',
    from: ['NEW'],
    to: 'PREPARING',
    tone: 'primary',
    requiresReason: false,
  },
  {
    action: 'REJECT',
    label: 'Tolak',
    from: ['NEW'],
    to: 'CANCELLED',
    tone: 'danger',
    requiresReason: true,
  },
  {
    action: 'PACKED',
    label: 'Siap kirim',
    from: ['PREPARING'],
    to: 'READY',
    tone: 'primary',
    requiresReason: false,
  },
  {
    action: 'DISPATCH',
    label: 'Kirim',
    from: ['READY'],
    to: 'DELIVERING',
    tone: 'primary',
    requiresReason: false,
  },
  {
    action: 'COMPLETE',
    label: 'Selesai',
    from: ['DELIVERING'],
    to: 'COMPLETED',
    tone: 'primary',
    requiresReason: false,
  },
  {
    action: 'CANCEL',
    label: 'Batalkan',
    from: ['PREPARING', 'READY'],
    to: 'CANCELLED',
    tone: 'danger',
    requiresReason: true,
  },
  {
    action: 'FAIL',
    label: 'Gagal kirim',
    from: ['DELIVERING'],
    to: 'CANCELLED',
    tone: 'danger',
    requiresReason: true,
  },
];

export const STATUS_LABELS: Record<DeliveryStatus, string> = {
  NEW: 'Baru',
  PREPARING: 'Disiapkan',
  READY: 'Siap kirim',
  DELIVERING: 'Dikirim',
  COMPLETED: 'Selesai',
  CANCELLED: 'Dibatalkan',
};

/** Why an order ended early. Chips beat a free-text box at a busy counter. */
export const CANCEL_REASONS = [
  'Stok habis',
  'Di luar jangkauan',
  'Pelanggan batal',
  'Alamat tidak ditemukan',
  'Pelanggan tidak dapat dihubungi',
];

export function statusLabel(status: DeliveryStatus): string {
  return STATUS_LABELS[status];
}

export function isFinal(status: DeliveryStatus): boolean {
  return status === 'COMPLETED' || status === 'CANCELLED';
}

/**
 * Items may be corrected while the order is still in the shop — a weighed line
 * settles at the actual weight, an unavailable line comes off. Once the courier
 * has it, the order is frozen: numbers already given to the customer must not
 * move afterwards.
 */
export function canEditItems(status: DeliveryStatus): boolean {
  return status === 'NEW' || status === 'PREPARING';
}

export function allowedActions(status: DeliveryStatus): DeliveryTransition[] {
  return TRANSITIONS.filter((transition) => transition.from.includes(status));
}

export function findTransition(
  status: DeliveryStatus,
  action: DeliveryActionKind
): DeliveryTransition | undefined {
  return allowedActions(status).find(
    (transition) => transition.action === action
  );
}

/**
 * What stops the cashier accepting this order. Empty means the order can be
 * promised: it prices cleanly and every line is on the shelf.
 */
export function acceptBlockers(
  calculated: CalculatedSalesOrder,
  shortages: StockShortage[]
): string[] {
  const blockers = calculated.issues.map((issue) => issue.message);
  for (const shortage of shortages) {
    blockers.push(
      `Stok ${shortage.productName} tinggal ${shortage.available}, dipesan ${shortage.needed}.`
    );
  }
  if (calculated.items.length === 0) {
    blockers.push('Pesanan tidak punya item.');
  }
  return blockers;
}

/**
 * The order after a transition, with the timeline entry that records it.
 * Returns the order untouched when the action is not allowed from its current
 * status, so a stale button press can never skip a step.
 */
export function applyAction(
  order: DeliveryOrder,
  action: DeliveryActionKind,
  at: number,
  reason?: string
): DeliveryOrder {
  const transition = findTransition(order.status, action);
  if (!transition) return order;
  if (transition.requiresReason && !reason) return order;

  return {
    ...order,
    status: transition.to,
    // Handing over a COD order is also the moment its money arrives.
    paymentStatus:
      transition.to === 'COMPLETED' ? 'PAID' : order.paymentStatus,
    timeline: [...order.timeline, { status: transition.to, at, reason }],
  };
}
