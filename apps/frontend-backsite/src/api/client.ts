import type { AppType } from '@backsite/backend'
import { hc } from 'hono/client'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

/**
 * Typed RPC client. `client` is fully inferred from the backend's `AppType`,
 * so `client.users.$get()` knows its return payload is `User[]`.
 *
 * `credentials: 'include'` makes the browser send the Better Auth session
 * cookie, which the protected `/users` routes require.
 */
export const client = hc<AppType>(API_URL, {
  init: { credentials: 'include' },
})
