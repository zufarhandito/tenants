/**
 * Allowed frontend origins, shared by CORS and Better Auth's trustedOrigins.
 * Set FRONTEND_URL to a comma-separated list to override, e.g.
 *   FRONTEND_URL=http://localhost:5173,http://localhost:5174
 */
const DEFAULT_ORIGINS = ['http://localhost:5173', 'http://localhost:5174']

export const trustedOrigins: string[] = process.env.FRONTEND_URL
  ? process.env.FRONTEND_URL.split(',').map((origin) => origin.trim())
  : DEFAULT_ORIGINS
