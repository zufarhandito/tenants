# Modules

One folder per domain module (`order/`, `delivery/`, and whatever comes next). A
route in `src/app/` stays a thin screen: it renders, and pulls everything else
from its module.

```
src/modules/<module>/
  state/<module>-atoms.ts   jotai atoms — the state (replaces useState/useMemo)
  utils/<module>-utils.ts   pure logic — no React, no jotai, data in / data out
  components/               the module's own components
  index.ts                  barrel: export * from state and utils
```

Rules of thumb:

- **utils** holds the rules and never imports React or jotai, so it is testable
  on its own. Derived numbers (totals, discounts, filtering) live here. Split it
  into more than one file when the rules divide cleanly: `order/` keeps basket
  editing in `order-utils.ts` and every money rule in `sales-order.ts`, whose
  `calculateSalesOrder(order)` is the only place a total is decided.
- **state** holds base atoms (`atom<T>(initial)`), derived read atoms
  (`atom((get) => ...)`), and write-only action atoms
  (`atom(null, (get, set, ...args) => ...)`). Actions delegate to utils rather
  than inlining logic.
- **components** read with `useAtomValue` and write with `useSetAtom`; reach for
  `useAtom` only when a component genuinely needs both halves. A component that
  reads its own atoms needs no props — that is the point. They import
  `../state/...` and `../utils/...` directly, not the barrel, so the barrel
  never has to import back into them.
- **Derived state is never stored.** The basket holds lines and the order
  discount; subtotals, discount amounts, the grand total and validation errors
  are all recomputed by a derived atom, so a keystroke updates the summary with
  no Calculate button and nothing to keep in sync.
- **A module may reuse another module's `utils/` and its props-driven
  components — never its atoms.** `delivery/` prices its orders with `order/`'s
  `calculateSalesOrder` and renders them with `SalesOrderLineRow` and
  `SalesOrderSummary`, but `orderLinesAtom` is one cashier's basket at the
  counter and has nothing to do with the delivery queue. Pure logic is shared;
  state is not.
- Two kinds of state stay in `useState` on purpose: measured layout (a view's
  own `onLayout` width) and dialog draft input that is discarded on cancel.
  Neither is shared, and an atom would leak them across screens.
- Catalogue data stays in `src/data/`; the module seeds an atom from it.

## Keeping re-renders local

Subscribe to the smallest value a component actually renders. jotai skips the
re-render when a derived atom recomputes to an `Object.is`-equal value, which is
what makes this work:

- **`atomFamily`** for per-item slices — `lineQtyAtomFamily(productId)` returns a
  number, so adding one product re-renders that one card rather than the grid.
- **`selectAtom` with an equality function** for lists — `orderLineIdsAtom`
  returns the same ids until a line is added or removed, so the list rebuilds
  only when its shape changes.
- **Split by what changes together.** A screen that reads no atoms renders once;
  push each subscription down to the leaf that displays it (`ResultCount`,
  `CartSummary`, `CategoryChip`). Wrap those leaves in `memo` so a parent
  re-render for an unrelated reason stops there.

Adding a module: create the folder, the two files, the barrel, then the screen
in `src/app/` (expo-router picks it up from the filename) and its tab in
`src/components/sidebar.tsx`.

## The two sales screens

`order/` is the counter: the cashier builds a basket and takes the money.
`delivery/` is the queue of orders placed in another app, where the cashier
accepts one and walks it through `NEW → PREPARING → READY → DELIVERING →
COMPLETED` (or `CANCELLED`, always with a reason). `delivery/utils/
delivery-status.ts` holds that machine as a transition table, so the action bar
is rendered from the table rather than from a chain of conditions, and items
stay editable exactly as long as `canEditItems` says.

Both are the same transaction underneath. A delivery order becomes a
`SalesOrder` through `toSalesOrder`, and ongkir, VAT and cash rounding are all
stages in the calculation pipeline rather than special cases in the screen:

```
gross → line discount → subtotal → order discount → tax → ongkir → rounding → grand total
```

A zone tariff decides `deliveryFee` before the engine sees it; an ongkir
voucher or a service charge becomes another stage in `ORDER_STAGES`, and the
shared summary renders it without being edited.

## Tax

The VAT rules live in `@backsite/shared` (`packages/shared/src/tax.ts`), not
here, because the backend has to run the identical calculation at checkout. The
cashier screen computes **only to preview**; when the API exists, the backend
recomputes from its own prices and freezes `tax_rate`, `dpp_multiplier`,
`taxable_amount` and `tax_amount` onto each `order_items` row.
`toOrderItemTaxSnapshot()` returns exactly those columns.

Things that are easy to get wrong and are therefore settled in one place:

- **Every discount comes off before the DPP.** The order-level discount is
  spread across lines by `allocateOrderDiscount` first, so tax is per line on
  what the customer actually paid for that line — never a slice of the grand
  total.
- **Inclusive prices do not move the total.** The tax row carries
  `informationalAmount` and an `amount` of 0, and is labelled "PPN (termasuk)".
- **A non-PKP outlet shows no tax row at all**, not "PPN: Rp 0".
- **No rate is ever written in code.** 11%, 12% and the 11/12 `dpp_multiplier`
  are rows in `tax_categories`; `src/data/tax.ts` is the dummy stand-in with
  the exact shapes the API will return.
- A line with no tax category (`null`) is untaxed — staples, fresh produce —
  which is a different thing from a zero rate.

The web POS (`apps/frontend-pos`) follows the same layout under its own
`src/modules/`.
