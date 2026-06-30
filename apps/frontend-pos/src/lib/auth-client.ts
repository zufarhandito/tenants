import { createAuthClient } from 'better-auth/react'

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000'

/**
 * Better Auth React client for the POS app. Points at the same backend as the
 * admin app; the client appends `/api/auth/*` and sends cookies automatically.
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
})

export const { signIn, signUp, signOut, useSession } = authClient
