# backsite

Bun workspace monorepo.

```
.
├─ apps/
│  ├─ backend-backsite/   # Hono API (runs on Bun) — exposes `AppType` for RPC
│  └─ frontend-backsite/  # React 19 + Vite 8 + TanStack Router/Query/Table
└─ packages/
   └─ shared/             # shared domain types & helpers (@backsite/shared)
```

End-to-end type safety: the frontend imports the backend's `AppType` and talks to
it through [Hono RPC](https://hono.dev/docs/guides/rpc) (`hono/client`), so route
paths and JSON payloads are fully typed.

## Requirements

- [Bun](https://bun.sh) >= 1.3

## Setup

```bash
bun install
```

## Develop

```bash
bun run dev        # runs backend + frontend together
bun run dev:be     # backend only  -> http://localhost:3000
bun run dev:fe     # frontend only -> http://localhost:5173
```

## Quality

```bash
bun run typecheck  # tsc (TypeScript 7, native/Go) across the workspace
bun run lint       # Biome
bun run format     # Biome formatter
```

## TypeScript 7 (native / Go) note

The workspace is on stable `typescript@7`, whose `tsc` is the native Go compiler.
The `@typescript/native-preview` package and its `tsgo` binary are no longer used —
they were the pre-release channel and are being phased out upstream.

Two things to know:

- `baseUrl` was removed in TS 7. Use `paths` alone; entries resolve relative to the
  `tsconfig.json` that declares them.
- TS 7.0 ships without a programmatic API (planned for 7.1), so tooling that hooks
  the compiler API — typescript-eslint, and embedded-TS workflows like Vue, Svelte,
  Astro, MDX, and Angular templates — still needs TS 6. None of that applies to this
  workspace today (Biome handles linting, and all apps are plain `.ts`/`.tsx`). If a
  tool ever does need it, install the compat package side by side:

  ```bash
  bun add -d @typescript/typescript6   # provides a `tsc6` binary
  ```
