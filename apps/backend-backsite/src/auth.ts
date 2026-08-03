import { expo } from '@better-auth/expo'
import { type BetterAuthOptions, betterAuth } from 'better-auth'
import { Pool } from 'pg'
import { authTrustedOrigins } from './origins'

const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)

/**
 * Exported on its own so `src/migrate.ts` can hand the *same* config to
 * `getMigrations()`. The schema is derived from these options, so a plugin added
 * here is a plugin the migration knows how to create tables for.
 */
export const authOptions = {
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
  // React Native has no cookie jar. This plugin lets the Expo client store the
  // session cookie itself and replay it as a header, and it recognises the
  // `mobilepos://` redirect that closes the OAuth browser. It adds no tables.
  plugins: [expo()],
  // Both Vite dev servers plus the Expo app's deep-link scheme.
  trustedOrigins: authTrustedOrigins,
} satisfies BetterAuthOptions

export const auth = betterAuth(authOptions)

export type Session = typeof auth.$Infer.Session
