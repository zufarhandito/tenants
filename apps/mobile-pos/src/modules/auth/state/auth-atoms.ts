import { atom } from 'jotai';

import { API_URL } from '@/lib/api-url';
import { authClient } from '@/lib/auth-client';

import {
  type AuthMode,
  type Credentials,
  toFriendlyMessage,
  toNetworkMessage,
  toSocialMessage,
  validateCredentials,
} from '../utils/auth-form';

export const authModeAtom = atom<AuthMode>('signin');
export const authNameAtom = atom('');
export const authEmailAtom = atom('');
export const authPasswordAtom = atom('');

/** Set from a failed submit; cleared the moment another one starts. */
export const authErrorAtom = atom<string | null>(null);
export const authPendingAtom = atom(false);

/** Derived, never stored — the fields already are the credentials. */
export const authCredentialsAtom = atom<Credentials>((get) => ({
  mode: get(authModeAtom),
  name: get(authNameAtom),
  email: get(authEmailAtom),
  password: get(authPasswordAtom),
}));

/** What is still wrong with the form. Drives the submit button, not a banner. */
export const authValidationErrorAtom = atom((get) =>
  validateCredentials(get(authCredentialsAtom)),
);

export const canSubmitAuthAtom = atom(
  (get) => !get(authPendingAtom) && get(authValidationErrorAtom) === null,
);

/** Switching mode keeps what was typed — only the stale error goes. */
export const toggleAuthModeAtom = atom(null, (get, set) => {
  set(authModeAtom, get(authModeAtom) === 'signin' ? 'signup' : 'signin');
  set(authErrorAtom, null);
});

export const resetAuthFormAtom = atom(null, (_get, set) => {
  set(authNameAtom, '');
  set(authEmailAtom, '');
  set(authPasswordAtom, '');
  set(authErrorAtom, null);
  set(authPendingAtom, false);
});

/**
 * Sign in or sign up, whichever the form is in.
 *
 * Nothing navigates here: `(app)/_layout.tsx` renders from the session, so the
 * screen swaps as soon as Better Auth's store updates. That also covers the
 * paths this atom never sees — a restored session on cold start, a sign-out
 * from another screen.
 */
export const submitCredentialsAtom = atom(null, async (get, set) => {
  const credentials = get(authCredentialsAtom);

  const invalid = validateCredentials(credentials);
  if (invalid) {
    set(authErrorAtom, invalid);
    return;
  }

  set(authPendingAtom, true);
  set(authErrorAtom, null);

  const { mode, name, email, password } = credentials;

  try {
    const { error } =
      mode === 'signup'
        ? await authClient.signUp.email({
            name: name.trim(),
            email: email.trim(),
            password,
          })
        : await authClient.signIn.email({ email: email.trim(), password });

    if (error) {
      set(authErrorAtom, toFriendlyMessage(error.code, error.message));
      return;
    }

    set(resetAuthFormAtom);
  } catch {
    // Thrown, not returned: the request never reached the server.
    set(authErrorAtom, toNetworkMessage(API_URL));
  } finally {
    set(authPendingAtom, false);
  }
});

/**
 * Opens the system browser for Google, which redirects back into the app via
 * the `mobilepos://` scheme once the account is linked.
 */
export const signInWithGoogleAtom = atom(null, async (_get, set) => {
  set(authPendingAtom, true);
  set(authErrorAtom, null);

  try {
    const { error } = await authClient.signIn.social({
      provider: 'google',
      callbackURL: '/order',
    });

    if (error) {
      set(authErrorAtom, toSocialMessage(error.code, error.message));
    }
  } catch {
    set(authErrorAtom, toNetworkMessage(API_URL));
  } finally {
    set(authPendingAtom, false);
  }
});

export const signOutAtom = atom(null, async (_get, set) => {
  await authClient.signOut();
  set(resetAuthFormAtom);
});
