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
  on its own. Derived numbers (filtering, queue ordering, basket editing) live
  here. **Money does not**: every total is decided by `calculateSalesOrder` in
  `@backsite/shared`, because the backend re-runs the same function to validate
  a payment. A module's `utils/` shapes the input and renders the output; it
  never does arithmetic on rupiah. See "Money" below.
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
  components — never its atoms.** `delivery/` renders its orders with `order/`'s
  `SalesOrderLineRow` and `SalesOrderSummary`, but `orderLinesAtom` is one
  cashier's basket at the counter and has nothing to do with the delivery queue.
  Pure logic is shared; state is not.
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

## Money

**No file in `src/` does arithmetic on rupiah.** The whole engine lives in
`@backsite/shared`, because this app is not the only thing that has to arrive at
the total:

```
packages/shared/src/
  money.ts        Decimal arithmetic — the only place money is rounded
  units.ts        Unit, stepFor, roundQty, formatQty
  tax.ts          VAT (PPN)
  sales-order.ts  calculateSalesOrder — the pipeline above
```

The cashier screen runs it to **preview**. The backend runs the identical
function from its own prices when the payment arrives, and rejects a total that
does not match. That is the whole reason it is not in this app: an engine here
and a second one on the server would eventually disagree, and the customer would
be the one to find out.

Two consequences for anything written here:

- **Import the engine, never re-derive it.** A screen that needs a subtotal reads
  it off `calculateSalesOrder`'s result. `formatRupiah` and `formatQty` come from
  the same package so the phone and the receipt say the same words.
- **`Math.round` on money is a bug.** The arithmetic is decimal.js: rates like
  12% and 11/12, and any percentage discount, are fractions that binary floats
  cannot hold. `33.3%` of Rp7.500 is Rp2.498 through `toRupiah` and Rp2.497
  through `Math.round`, and the rupiah that goes missing there is one the
  backend would refuse the payment over. `money.ts` documents where the
  Decimal-to-integer boundary sits.

At checkout the backend freezes `tax_rate`, `dpp_multiplier`, `taxable_amount`
and `tax_amount` onto each `order_items` row; `toOrderItemTaxSnapshot()` returns
exactly those columns.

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
- **`dpp_multiplier` applies on both sides.** PMK 131/2024 keeps the tariff at
  12% and shrinks the base instead: DPP nilai lain = 11/12 × harga jual, so an
  effective 11% is collected. An inclusive price therefore takes two steps —
  recover the harga jual (÷ 1,11), *then* take the DPP (× 11/12). Skipping the
  second step collects 12% and files the harga jual under `taxable_amount`,
  which is the column for the DPP. It was wrong that way until it was fixed;
  `tax.test.ts` round-trips both branches against each other to keep it fixed.

The engine is tested — `bun --filter '@backsite/shared' test`. A change to any
money rule should be made there first, with the test that pins it.

`packages/shared/docs/ppn.md` is the long form of every rule above, in
Indonesian, written to be learned from rather than referred to.

The web POS (`apps/frontend-pos`) follows the same layout under its own
`src/modules/`.
