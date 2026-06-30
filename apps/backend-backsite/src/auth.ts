import { betterAuth } from 'better-auth'
import { Pool } from 'pg'
import { trustedOrigins } from './origins'

const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)

export const auth = betterAuth({
  // Better Auth reads BETTER_AUTH_SECRET and BETTER_AUTH_URL from the env automatically.
  database: new Pool({
    connectionString: process.env.DATABASE_URL,
  }),
  // Local login (email + password).
  emailAndPassword: {
    enabled: true,
  },
  // Google login — only registered when credentials are present, so the server
  // still boots with the placeholder .env until you drop in real values.
  socialProviders: googleEnabled
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID as string,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
        },
      }
    : {},
  // Allow both the admin (5173) and POS (5174) dev servers to call the auth API.
  trustedOrigins,
})

export type Session = typeof auth.$Infer.Session
