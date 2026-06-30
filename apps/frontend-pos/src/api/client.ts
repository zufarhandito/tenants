import type { AppType } from '@backsite/backend'
import { hc } from 'hono/client'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

/**
 * Typed Hono RPC client, shared backend with the admin app. `credentials:
 * 'include'` sends the Better Auth session cookie to protected routes.
 */
export const client = hc<AppType>(API_URL, {
  init: { credentials: 'include' },
})
