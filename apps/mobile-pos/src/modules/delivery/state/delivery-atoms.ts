/**
 * Delivery state.
 *
 * The queue is one base atom of orders plus the cashier's view of it (search,
 * status chip, which order is open). Everything else derives — including the
 * money, which is not stored anywhere: `calculatedDeliveryAtom` runs the same
 * `calculateSalesOrder` the cashier's basket runs.
 *
 * This module reuses the order module's *pure* utils and never its atoms:
 * `orderLinesAtom` is one cashier's basket at the counter, a different
 * transaction from anything in this queue.
 */
import { atom, type Getter, type Setter } from 'jotai';
import { atomFamily, selectAtom } from 'jotai/utils';

import { DELIVERIES, type DeliveryOrder } from '@/data/deliveries';
// Read straight from the seed rather than an atom: nothing here mutates the
// catalogue, and both tabs move to a catalogue module when the product API lands.
import { PRODUCTS } from '@/data/products';
import { TAX_PROFILE } from '@/data/tax';
import { removeLine, sameIds, setLineQty } from '@/modules/order/utils/order-utils';
import {
  calculateSalesOrder,
  totalsOf,
  type CalculatedSalesOrder,
  type SalesOrderTotals,
} from '@/modules/order/utils/sales-order';
import {
  acceptBlockers,
  applyAction,
  canEditItems,
  type DeliveryActionKind,
} from '../utils/delivery-status';
import {
  countByStatus,
  DELIVERY_FILTERS,
  filterDeliveries,
  findDelivery,
  isOverdue,
  sortDeliveries,
  stockShortages,
  toSalesOrder,
  type DeliveryFilter,
  type StockShortage,
} from '../utils/delivery-utils';

export { DELIVERY_FILTERS };

/** The queue. Base state — swap the seed for the ordering app's API later. */
export const deliveriesAtom = atom<DeliveryOrder[]>(DELIVERIES);

/** Search box contents. */
export const deliverySearchAtom = atom('');

/** Selected status chip. */
export const deliveryFilterAtom = atom<DeliveryFilter>('ALL');

/** Which order the detail panel shows. */
export const selectedDeliveryIdAtom = atom<string | null>(
  DELIVERIES[0]?.id ?? null
);

/**
 * Wall clock, so "12 mnt lalu" and the SLA warning keep moving. Ticked by
 * `<DeliveryClock />`; nothing else writes it.
 */
export const nowAtom = atom(Date.now());

/** The queue after the search box and the status chip, in attention order. */
export const visibleDeliveriesAtom = atom((get) =>
  sortDeliveries(
    filterDeliveries(
      get(deliveriesAtom),
      get(deliverySearchAtom),
      get(deliveryFilterAtom)
    )
  )
);

/** Visible order ids — stable until the list's shape actually changes. */
export const deliveryIdsAtom = selectAtom(
  visibleDeliveriesAtom,
  (orders) => orders.map((order) => order.id),
  sameIds
);

/** Order count after filtering — the header shows it without reading the list. */
export const visibleDeliveryCountAtom = atom(
  (get) => get(visibleDeliveriesAtom).length
);

/** Total order count, for the "x dari y" line. */
export const deliveryCountAtom = atom((get) => get(deliveriesAtom).length);

/** One order. Cards read their own, so a status change re-renders one card. */
export const deliveryAtomFamily = atomFamily((id: string) =>
  atom((get) => findDelivery(get(deliveriesAtom), id))
);

/** Whether one card is the open one. */
export const isDeliverySelectedAtomFamily = atomFamily((id: string) =>
  atom((get) => get(selectedDeliveryIdAtom) === id)
);

/**
 * What one order comes to, for its queue card. Priced by the same engine as the
 * detail panel, so the number on the card and the number in the panel are the
 * same number rather than two arithmetics that agree today.
 */
export const deliveryGrandTotalAtomFamily = atomFamily((id: string) =>
  selectAtom(deliveryAtomFamily(id), (order) =>
    order ? calculateSalesOrder(toSalesOrder(order, TAX_PROFILE)).grandTotal : 0
  )
);

/** Badge count on a status chip. */
export const deliveryCountAtomFamily = atomFamily((filter: DeliveryFilter) =>
  atom((get) => countByStatus(get(deliveriesAtom), filter))
);

/** Whether one status chip is the selected one. */
export const isDeliveryFilterActiveAtomFamily = atomFamily(
  (filter: DeliveryFilter) => atom((get) => get(deliveryFilterAtom) === filter)
);

/** Whether one order has been waiting past the acceptance SLA. */
export const isDeliveryOverdueAtomFamily = atomFamily((id: string) =>
  atom((get) => {
    const order = get(deliveryAtomFamily(id));
    return order ? isOverdue(order, get(nowAtom)) : false;
  })
);

/** The open order, or `undefined` when the panel is empty. */
export const selectedDeliveryAtom = atom((get) => {
  const id = get(selectedDeliveryIdAtom);
  return id ? findDelivery(get(deliveriesAtom), id) : undefined;
});

/** The open order priced by the shared engine — ongkir included. */
export const calculatedDeliveryAtom = atom<CalculatedSalesOrder | undefined>(
  (get) => {
    const order = get(selectedDeliveryAtom);
    return order ? calculateSalesOrder(toSalesOrder(order, TAX_PROFILE)) : undefined;
  }
);

/** Money for the open order, in the shape the shared summary renders. */
export const deliveryTotalsAtom = atom<SalesOrderTotals | undefined>((get) => {
  const calculated = get(calculatedDeliveryAtom);
  return calculated ? totalsOf(calculated) : undefined;
});

/** Lines the shop cannot fill from stock on hand. */
export const deliveryShortagesAtom = atom<StockShortage[]>((get) => {
  const order = get(selectedDeliveryAtom);
  return order ? stockShortages(order.items, PRODUCTS) : [];
});

/** Everything standing between this order and an "Terima". Empty means go. */
export const acceptBlockersAtom = atom<string[]>((get) => {
  const calculated = get(calculatedDeliveryAtom);
  if (!calculated) return [];
  return acceptBlockers(calculated, get(deliveryShortagesAtom));
});

/** Whether the open order's items and ongkir may still be corrected. */
export const isDeliveryEditableAtom = atom((get) => {
  const order = get(selectedDeliveryAtom);
  return order ? canEditItems(order.status) : false;
});

/** Ids of the open order's lines — stable while the line-up is unchanged. */
export const deliveryLineIdsAtom = selectAtom(
  selectedDeliveryAtom,
  (order) => order?.items.map((item) => item.id) ?? [],
  sameIds
);

/** One calculated line of the open order. */
export const deliveryLineAtomFamily = atomFamily((lineId: string) =>
  atom((get) =>
    get(calculatedDeliveryAtom)?.items.find((item) => item.id === lineId)
  )
);

/** Open an order in the detail panel. */
export const selectDeliveryAtom = atom(null, (_get, set, id: string) => {
  set(selectedDeliveryIdAtom, id);
});

/** Move the clock forward; `<DeliveryClock />` is the only caller. */
export const tickClockAtom = atom(null, (_get, set) => {
  set(nowAtom, Date.now());
});

/** Applies `change` to whichever order is open, leaving the rest alone. */
function writeSelected(
  get: Getter,
  set: Setter,
  change: (order: DeliveryOrder) => DeliveryOrder
): void {
  const id = get(selectedDeliveryIdAtom);
  if (!id) return;
  set(deliveriesAtom, (orders) =>
    orders.map((order) => (order.id === id ? change(order) : order))
  );
}

/**
 * Run a transition on the open order. The status machine decides whether it is
 * legal, so a stale button press is a no-op rather than a skipped step.
 */
export const applyDeliveryActionAtom = atom(
  null,
  (get, set, action: DeliveryActionKind, reason?: string) => {
    const at = Date.now();
    writeSelected(get, set, (order) => applyAction(order, action, at, reason));
  }
);

/**
 * Correct a line's quantity — the weighed-goods case, where the scale disagrees
 * with what was ordered. Zero removes the line. The window is the status
 * machine's to decide, so the guard sits here and not only in the UI.
 */
export const setDeliveryLineQtyAtom = atom(
  null,
  (get, set, lineId: string, qty: number) => {
    writeSelected(get, set, (order) =>
      canEditItems(order.status)
        ? { ...order, items: setLineQty(order.items, lineId, qty) }
        : order
    );
  }
);

/** Drop a line the shop cannot supply. */
export const removeDeliveryLineAtom = atom(null, (get, set, lineId: string) => {
  writeSelected(get, set, (order) =>
    canEditItems(order.status)
      ? { ...order, items: removeLine(order.items, lineId) }
      : order
  );
});

/** Set the ongkir, until zone tariffs decide it instead. */
export const setDeliveryFeeAtom = atom(null, (get, set, fee: number) => {
  writeSelected(get, set, (order) =>
    canEditItems(order.status) ? { ...order, deliveryFee: fee } : order
  );
});
