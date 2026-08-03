import { createMiddleware } from 'hono/factory'
import { auth, type Session } from './auth'

/**
 * What `requireAuth` puts on the context. `new Hono<AuthEnv>()` makes
 * `c.get('user')` typed inside every handler that sits behind the middleware.
 */
export type AuthEnv = {
  Variables: {
    user: Session['user']
    session: Session['session']
  }
}

/**
 * Rejects the request with 401 unless Better Auth resolves a session from the
 * incoming headers — the cookie for the web apps, the `Authorization` header the
 * Expo client sends. This is the real gate; route guards in the clients are only
 * there so the user does not stare at an empty screen.
 */
export const requireAuth = createMiddleware<AuthEnv>(async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers })

  if (!session) {
    return c.json({ error: 'Unauthorized' }, 401)
  }

  c.set('user', session.user)
  c.set('session', session.session)
  await next()
})
