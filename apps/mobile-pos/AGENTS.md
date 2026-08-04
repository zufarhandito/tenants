# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# State

State lives in **jotai** atoms, not component `useState`, and is organised per domain
module under `src/modules/<module>/` — `state/` for atoms, `utils/` for pure logic.
See `src/modules/README.md` for the layout and what deliberately stays local.

# Auth

Better Auth, same server as the web apps (`apps/backend-backsite`, `/api/auth/*`).
`src/lib/auth-client.ts` is the only place that talks to it.

- React Native has no cookie jar, which is why `@better-auth/expo`'s `expoClient`
  is mandatory: it keeps the session cookie in SecureStore and replays it as a
  header. A plain `fetch` to our own API routes gets nothing — use `authHeaders()`.
- `expo.scheme` in app.json (`mobilepos`), the `scheme` passed to `expoClient`,
  and `MOBILE_SCHEME` in `apps/backend-backsite/src/origins.ts` are one value in
  three places. OAuth cannot return to the app if they disagree.
- **Routing is split by session, not by redirect calls.** `src/app/(app)/` is the
  signed-in half (it owns `AppShell`), `src/app/(auth)/` the signed-out half.
  Each layout renders from `useSession()`; nothing calls `router.replace` after a
  sign-in. Route groups do not change URLs — `/order` is still `/order`.
- Guards here are UX. The backend's `requireAuth` is the actual gate.
- `API_URL` and the backend's `BETTER_AUTH_URL` must be the **same origin**
  (`http://localhost:3000`). Deriving a LAN address from `Constants.expoConfig.hostUri`
  looks like the right fix for "localhost is the device" and is not: it splits the
  OAuth cookie across two origins and fails with `state_mismatch`. The fix is
  `bun run dev:mobile:reverse` (`adb reverse tcp:3000 tcp:3000`), which is dropped
  on every adb/emulator restart — check `adb reverse --list` before believing a
  "cannot reach the server" error. `src/lib/api-url.ts` and the mobile section of
  the root README explain the full chain.

# Shared package

This app consumes `@backsite/shared` (`packages/shared`), which ships **TypeScript
source** rather than a build. That works because `metro.config.js` sets
`watchFolders` to the workspace root, lists both `node_modules` roots in
`resolver.nodeModulesPaths`, and enables `unstable_enablePackageExports` (the
package points at `./src/index.ts` through its `exports` field). Removing any of
those three breaks the bundle while `tsc` still passes, so verify with
`bunx expo export --platform android`, not just `bun run typecheck`.

**The whole sales order engine lives there** — `money.ts`, `units.ts`, `tax.ts`
and `sales-order.ts` — because the backend re-runs `calculateSalesOrder` against
its own prices to validate a payment. Nothing in `src/` may do arithmetic on
rupiah, and `Math.round` on money is a bug: the engine is decimal.js. See
`src/modules/README.md`.

`decimal.js` is the shared package's own dependency and reaches the bundle
through the workspace, so it is resolved by the `nodeModulesPaths` entry for the
root `node_modules` rather than by anything in this app's `package.json`. That is
another thing `bunx expo export --platform android` catches and `tsc` does not.

# UI

This app uses **gluestack-ui v5** on **NativeWind v5 + Tailwind CSS v4**. Style with
`className`, not `StyleSheet.create`.

- Components live in `src/components/ui/`. Import them as `@/components/ui/<name>`.
- Design tokens are CSS variables in `src/global.css` (`--primary`, `--background`, …),
  exposed as Tailwind colors via `@theme inline`. Use `bg-background`, `text-foreground`,
  `border-border` rather than hard-coded hex values.
- There is deliberately **no `tailwind.config.js`** — Tailwind v4 is CSS-first. Theme
  changes go in `src/global.css`.
- `lightningcss` is pinned to `1.30.1` in the root `package.json` (`overrides` +
  `resolutions`). NativeWind v5 breaks without this pin; do not remove it.

## Skills

- **`expo-ui`** — ignore it. `@expo/ui` (SwiftUI / Jetpack Compose) is a competing UI
  paradigm and is not used here.
- **`expo-native-ui`** — use only for SF Symbols, gradients, visual effects, animation,
  and storage. Ignore its styling guidance (HIG semantic colors, `StyleSheet`), which
  conflicts with Tailwind classes.
- **`expo-tailwind-setup`** — matches this stack and is the reference for the Metro /
  PostCSS / `global.css` pipeline. Note one deliberate deviation: `metro.config.js` uses
  `withNativewind(config, { inlineRem: 16 })`, which is what gluestack's components
  expect, rather than the skill's `inlineVariables: false` / `globalClassNamePolyfill: false`.
- All other Expo skills (routing, data fetching, EAS, dev client, upgrades) are unaffected.

## Known issue: react-native-css crash

`react-native-css` (`native/styles/index.js:372`) does `path.split('.')` on every
value in a `styled()` config's `nativeStyleMapping`. Two consequences:

1. **Mapping values must be prop-name strings, never `true`.** A bare `true` throws
   "undefined is not a function" at render. `badge` and `spinner` were vendored with
   `true` and are fixed to explicit strings.
2. **`src/components/product-modal.tsx` uses inline styles, not `className`.** Every
   styled component rendered in that dialog crashed with the same error, including
   plain RN `Pressable` with a `className`, and it reproduced on a cold start. Root
   cause is not yet identified. The dialog therefore hardcodes the light-theme token
   values, so **it does not follow dark mode**. Revisit when NativeWind v5 /
   react-native-css leave preview.

## Adding components

The `gluestack-ui` CLI **does not work in this repo**. `detectProjectType` misreads the app
as a `library` because a prebuilt `android/` directory exists alongside an `expo`
dependency, and `library` + NativeWind v5 silently downgrades to NativeWind v4 /
Tailwind v3.

To add a component, copy it from `apps/starter-kit-expo/components/ui/<name>` on the
`main` branch of https://github.com/gluestack/gluestack-ui into `src/components/ui/`,
then add any new peer packages by hand.
