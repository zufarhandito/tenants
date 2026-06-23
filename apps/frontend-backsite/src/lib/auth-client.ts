import { createAuthClient } from 'better-auth/react'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

/**
 * Better Auth React client. `baseURL` is the backend origin; the client appends
 * `/api/auth/*` itself and sends credentials (cookies) automatically.
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
})

export const { signIn, signUp, signOut, useSession } = authClient
