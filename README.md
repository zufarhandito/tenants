# backsite

Bun workspace monorepo.

```
.
├─ apps/
│  ├─ backend-backsite/   # Hono API (runs on Bun) — exposes `AppType` for RPC
│  └─ frontend-backsite/  # React 19 + Vite 8 + TanStack Router/Query/Table
└─ packages/
   └─ shared/             # domain types + the sales order engine (@backsite/shared)
```

End-to-end type safety: the frontend imports the backend's `AppType` and talks to
it through [Hono RPC](https://hono.dev/docs/guides/rpc) (`hono/client`), so route
paths and JSON payloads are fully typed.

## Money

Every rupiah a customer is charged is decided by `packages/shared/src/sales-order.ts`
and nowhere else. The POS apps run it to show the cashier what the total will be;
the backend runs the identical function against its own prices when the payment
arrives and rejects anything that does not match. A second implementation would
eventually disagree with the first, and the disagreement would reach a customer.

The arithmetic is [decimal.js](https://mikemcl.github.io/decimal.js/), not binary
floats — `packages/shared/src/money.ts` explains where the boundary sits and why
`Math.round` on money is a bug rather than a shortcut.

The engine is the only thing in the repo with tests, and it is the only thing
that needs them badly enough to be worth the ceremony:

```bash
bun run test          # every workspace that has tests
bun --filter '@backsite/shared' test
```

They cover each stage of the pipeline, one full transaction worked out by hand,
and invariants over thousands of generated orders (every figure a whole rupiah,
no discount exceeding its base, the same input always reaching the same total).
Change a rule and the specific wrong number is what fails, not a vague total.

**[`packages/shared/docs/ppn.md`](packages/shared/docs/ppn.md)** explains the VAT
side in Indonesian: why the tariff stays 12% while the base shrinks to 11/12, the
three amounts that are easy to confuse (harga jual, DPP, what the customer pays),
and the bug that made an 11% scheme collect 12%. Read it before changing anything
in `tax.ts`.

## Requirements

- [Bun](https://bun.sh) >= 1.3

## Setup

```bash
bun install
```

### Database & auth

Auth is [Better Auth](https://better-auth.com) on Postgres, served by
`backend-backsite` at `/api/auth/*`. One auth server for all three clients, so a
cashier is the same `user` row on the web POS, the admin app and the Expo app.

```bash
cp apps/backend-backsite/.env.example apps/backend-backsite/.env
docker compose up -d db     # Postgres 17 on :5432
bun run migrate             # create the Better Auth tables
```

`bun run migrate` is idempotent and re-reads `src/auth.ts`, so run it again after
adding any Better Auth plugin that owns tables. `bun run migrate --dry-run`
prints the SQL instead of applying it. There is deliberately no `@better-auth/cli`
dependency: it pulls in `better-sqlite3`, which cannot build on Windows without
the Visual Studio C++ toolchain. `src/migrate.ts` drives the same API the CLI does.

Google sign-in is registered only when `GOOGLE_CLIENT_ID` and
`GOOGLE_CLIENT_SECRET` are set, so the server still boots with the placeholder
`.env`. Create the credentials in the Google Cloud Console with
`http://localhost:3000/api/auth/callback/google` as an authorized redirect URI.

## Develop

```bash
bun run dev        # backend + web frontends together
bun run dev:be     # backend only   -> http://localhost:3000
bun run dev:fe     # backsite only  -> http://localhost:5173
bun run dev:pos    # pos only       -> http://localhost:5174
```

### Mobile (Expo, `apps/mobile-pos`)

Mobile is deliberately **not** part of `bun run dev` — it needs an emulator and an
interactive Metro session, so it is opt-in:

```bash
bun run dev:mobile          # expo start (dev client); press `a` for Android
bun run dev:mobile:android  # expo run:android — rebuild + install the native app
```

This app uses a **development build** (`expo-dev-client` + a prebuilt `android/`), so
**Expo Go will not work**. Use `dev:mobile:android` on a fresh emulator or after any
native change (new native dep, `app.json` plugin edit, wiped emulator data);
`dev:mobile` is enough for JS/TS-only changes.

The app reaches the API on `http://localhost:3000`, which on a device means the
device itself, so Android needs a port mapping:

```bash
bun run dev:mobile:reverse   # adb reverse tcp:3000 tcp:3000
```

**This does not survive an adb or emulator restart, and Expo only recreates its
own 8081 mapping — not this one.** If the login screen suddenly reports that it
cannot reach the server, check `adb reverse --list` before suspecting the code; a
changed transport id (`host-10` → `host-17`) means the mapping was dropped. The
iOS simulator shares the host's network and needs none of this. The backend must
also be running (`bun run dev:be`).

**`localhost` here is deliberate, and swapping it for the LAN IP breaks Google
sign-in in two separate ways.** First, Google only accepts `https` redirect URIs,
with `http://localhost` as the single exception, so `http://192.168.x.x:3000/...`
cannot even be registered in the console — `BETTER_AUTH_URL` has to stay
`localhost`. Second, `@better-auth/expo` opens the browser at
`${baseURL}/expo-authorization-proxy` to plant the `oauth_state` cookie before
handing off to Google, and Google returns the browser to `BETTER_AUTH_URL`. If the
client's `baseURL` and `BETTER_AUTH_URL` are different hosts, the callback lands on
an origin that never got that cookie and the sign-in fails with `state_mismatch`.
The two must be the same origin.

For a device that only has Wi-Fi, there is no `adb` and plain http cannot work with
Google anyway: put the backend behind an https tunnel and point both
`EXPO_PUBLIC_API_URL` and `BETTER_AUTH_URL` at it.

Start the emulator first, e.g. `emulator -avd Pixel_Tablet`. Note that AVD discovery
needs `ANDROID_AVD_HOME` — the emulator does **not** honour `ANDROID_USER_HOME` for
this, so if `emulator -list-avds` comes back empty, that variable is the reason.

These two scripts use `cd … && bun run …` rather than `bun --filter`, because
`--filter` buffers and prefixes output, which breaks Metro's interactive keypress UI.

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
