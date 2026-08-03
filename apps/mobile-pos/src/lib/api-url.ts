/** Port `backend-backsite` listens on (see its PORT env / README). */
const API_PORT = 3000;

/**
 * Base URL of backend-backsite.
 *
 * **This must stay the same origin as the backend's `BETTER_AUTH_URL`.** Google
 * only accepts `https` redirect URIs, with `http://localhost` as the single
 * exception, so `BETTER_AUTH_URL` has to be `http://localhost:3000` in
 * development — and therefore so does this.
 *
 * They cannot differ, because `@better-auth/expo` opens the browser at
 * `${baseURL}/expo-authorization-proxy` to plant the `oauth_state` cookie before
 * handing off to Google. Google then returns the browser to `BETTER_AUTH_URL`.
 * Point the two at different hosts and the callback lands on an origin that
 * never received that cookie, which fails with `state_mismatch`.
 *
 * The obvious-looking "fix" — deriving the dev machine's LAN address from
 * `Constants.expoConfig.hostUri` — is what causes that bug. Don't.
 *
 * `localhost` is the device itself, so reaching the API needs:
 *   - Android emulator / USB device: `adb reverse tcp:3000 tcp:3000`
 *   - iOS simulator: nothing, it shares the host's network
 *   - device over Wi-Fi only: no `adb`, and plain http cannot work with Google
 *     anyway — expose the backend over https (a tunnel) and set both
 *     `EXPO_PUBLIC_API_URL` and `BETTER_AUTH_URL` to it.
 */
function resolveApiUrl(): string {
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) {
    return explicit.replace(/\/+$/, '');
  }

  return `http://localhost:${API_PORT}`;
}

export const API_URL = resolveApiUrl();
