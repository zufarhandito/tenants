/**
 * Allowed frontend origins, shared by CORS and Better Auth's trustedOrigins.
 * Set FRONTEND_URL to a comma-separated list to override, e.g.
 *   FRONTEND_URL=http://localhost:5173,http://localhost:5174
 */
const DEFAULT_ORIGINS = ['http://localhost:5173', 'http://localhost:5174']

export const trustedOrigins: string[] = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map((origin) => origin.trim())
  : DEFAULT_ORIGINS

/**
 * Deep-link scheme of the Expo app (`scheme` in apps/mobile-pos/app.json).
 *
 * A native app sends no browser `Origin`, and the OAuth flow finishes by
 * redirecting the system browser back into the app rather than to a URL — so
 * Better Auth has to trust the scheme itself. It is deliberately *not* passed to
 * `cors()`: `mobilepos://` is not a valid CORS origin, and native fetch is not
 * subject to CORS anyway.
 */
export const MOBILE_SCHEME = 'mobilepos://'

/** What Better Auth trusts: the browser origins plus the mobile scheme. */
export const authTrustedOrigins: string[] = [...trustedOrigins, MOBILE_SCHEME]
