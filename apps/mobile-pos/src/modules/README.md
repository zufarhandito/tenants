# Modules

One folder per domain module (`order/`, and whatever comes next). A route in
`src/app/` stays a thin screen: it renders, and pulls everything else from its
module.

```
src/modules/<module>/
  state/<module>-atoms.ts   jotai atoms — the state (replaces useState/useMemo)
  utils/<module>-utils.ts   pure logic — no React, no jotai, data in / data out
  components/               the module's own components
  index.ts                  barrel: export * from state and utils
```

Rules of thumb:

- **utils** holds the rules and never imports React or jotai, so it is testable
  on its own. Derived numbers (totals, discounts, filtering) live here.
- **state** holds base atoms (`atom<T>(initial)`), derived read atoms
  (`atom((get) => ...)`), and write-only action atoms
  (`atom(null, (get, set, ...args) => ...)`). Actions delegate to utils rather
  than inlining logic.
- **components** read with `useAtomValue` and write with `useSetAtom`; reach for
  `useAtom` only when a component genuinely needs both halves. A component that
  reads its own atoms needs no props — that is the point. They import
  `../state/...` and `../utils/...` directly, not the barrel, so the barrel
  never has to import back into them.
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

The web POS (`apps/frontend-pos`) follows the same layout under its own
`src/modules/`.
