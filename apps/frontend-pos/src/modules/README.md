# Modules

One folder per domain module (`order/`, and whatever comes next). A route in
`src/routes/` stays a thin view: it renders, and pulls everything else from its
module.

```
src/modules/<module>/
  state/<module>-atoms.ts   jotai atoms — the state (replaces useState/useMemo)
  utils/<module>-utils.ts   pure logic — no React, no jotai, data in / data out
  index.ts                  barrel: export * from both
```

Rules of thumb:

- **utils** holds the rules and never imports React or jotai, so it is testable
  on its own. Derived numbers (subtotal, counts, formatting) live here.
- **state** holds base atoms (`atom<T>(initial)`), derived read atoms
  (`atom((get) => ...)`), and write-only action atoms
  (`atom(null, (get, set, arg) => ...)`). Actions delegate to utils rather than
  inlining logic.
- **components** read with `useAtomValue` and write with `useSetAtom`; reach for
  `useAtom` only when a component genuinely needs both halves.
- Shared cross-module types and helpers stay in `@backsite/shared`.

Adding a module: create the folder, the two files, the barrel, then the route in
`src/routes/` and its entry in `src/router.tsx`.
