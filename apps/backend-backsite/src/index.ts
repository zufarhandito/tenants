import type { User } from '@backsite/shared'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { auth } from './auth'
import { trustedOrigins } from './origins'

const PORT = Number(process.env.PORT ?? 3000)

const users: User[] = [
  { id: 1, name: 'Ada Lovelace', email: 'ada@backsite.dev', role: 'admin' },
  { id: 2, name: 'Alan Turing', email: 'alan@backsite.dev', role: 'member' },
  { id: 3, name: 'Grace Hopper', email: 'grace@backsite.dev', role: 'admin' },
  { id: 4, name: 'Linus Torvalds', email: 'linus@backsite.dev', role: 'member' },
]

const app = new Hono()

// CORS must allow credentials so the session cookie flows from the Vite dev servers
// (admin on :5173 and POS on :5174). `origin` accepts the allow-list array.
app.use(
  '*',
  cors({
    origin: trustedOrigins,
    credentials: true,
  }),
)

// Better Auth owns every /api/auth/* route (sign-in, sign-up, OAuth callback, session…).
// Kept outside the RPC chain below so it doesn't affect `AppType`.
app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw))

/**
 * Route chain is assigned so its inferred type can be exported for RPC.
 * Always keep `.get(...).get(...)` chained off `routes` — breaking the chain
 * breaks end-to-end type inference on the client.
 */
const routes = app
  .get('/health', (c) => c.json({ status: 'ok' as const }))
  .get('/users', async (c) => {
    // Protected: requires a valid Better Auth session.
    const session = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!session) {
      return c.json({ error: 'Unauthorized' }, 401)
    }
    return c.json(users)
  })
  .get('/users/:id', async (c) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers })
    if (!session) {
      return c.json({ error: 'Unauthorized' }, 401)
    }
    const id = Number(c.req.param('id'))
    const user = users.find((u) => u.id === id)
    if (!user) {
      return c.json({ error: 'User not found' }, 404)
    }
    return c.json(user)
  })

/** Exported type consumed by the frontend via `hono/client` (`hc<AppType>`). */
export type AppType = typeof routes

console.log(`🔥 backend-backsite listening on http://localhost:${PORT}`)

export default {
  port: PORT,
  fetch: app.fetch,
}
