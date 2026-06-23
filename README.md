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
bun run typecheck  # tsgo (TypeScript 7 native preview) across the workspace
bun run lint       # Biome
bun run format     # Biome formatter
```

## TypeScript 7 (native / Go) note

Type-checking uses `tsgo` from `@typescript/native-preview`. To make VS Code use it
too, set `"typescript.experimental.useTsgo": true` and install the
**TypeScript (Native Preview)** extension.
