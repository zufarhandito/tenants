import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';

import { API_URL } from './api-url';

/**
 * Better Auth client for the Expo app, talking to the same backend as the two
 * web apps — so a cashier is the same `user` row whether they sign in here or
 * at `frontend-pos`.
 *
 * React Native has no cookie jar, which is the whole reason for `expoClient`:
 * it keeps the session cookie in the OS keychain/keystore via SecureStore and
 * replays it on every request, and it drives the `mobilepos://` deep link that
 * closes the browser at the end of an OAuth round trip. The scheme must match
 * `expo.scheme` in app.json and the backend's `MOBILE_SCHEME`.
 */
export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [
    expoClient({
      scheme: 'mobilepos',
      storagePrefix: 'mobilepos',
      storage: SecureStore,
    }),
  ],
});

export const { signIn, signUp, signOut, useSession } = authClient;

/**
 * Headers that carry the session to our *own* API routes (`/me`, `/users`, …).
 * Better Auth's own endpoints get this for free; a plain `fetch` does not,
 * because there is no cookie jar to read from.
 */
export function authHeaders(): Record<string, string> {
  const cookie = authClient.getCookie();
  return cookie ? { Cookie: cookie } : {};
}
