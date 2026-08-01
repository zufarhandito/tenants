# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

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

## Adding components

The `gluestack-ui` CLI **does not work in this repo**. `detectProjectType` misreads the app
as a `library` because a prebuilt `android/` directory exists alongside an `expo`
dependency, and `library` + NativeWind v5 silently downgrades to NativeWind v4 /
Tailwind v3.

To add a component, copy it from `apps/starter-kit-expo/components/ui/<name>` on the
`main` branch of https://github.com/gluestack/gluestack-ui into `src/components/ui/`,
then add any new peer packages by hand.
