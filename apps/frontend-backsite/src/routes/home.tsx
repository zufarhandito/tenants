import { formatUserLabel, type User } from '@backsite/shared'

// Example of consuming the shared package at runtime (value import), not just types.
const sample: User = {
  id: 0,
  name: 'Ada Lovelace',
  email: 'ada@backsite.dev',
  role: 'admin',
}

export function HomePage() {
  return (
    <main>
      <h1>backsite</h1>
      <p>
        Bun workspace — React 19 + Vite 8 + TanStack on the frontend, Hono on the backend, wired
        together with end-to-end typed RPC.
      </p>
      <p>
        Shared helper demo (<code>@backsite/shared</code>):{' '}
        <strong>{formatUserLabel(sample)}</strong>
      </p>
      <p>
        Head to the <strong>Users</strong> tab to see data fetched from the Hono API via Hono RPC +
        TanStack Query, rendered with TanStack Table.
      </p>
    </main>
  )
}
