export type AuthMode = 'signin' | 'signup';

export type Credentials = {
  mode: AuthMode;
  name: string;
  email: string;
  password: string;
};

/** Must not be lower than the backend's `emailAndPassword` minimum. */
export const MIN_PASSWORD_LENGTH = 8;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The first thing wrong with the form, or `null` when it may be submitted.
 * Client-side only — the server validates again and is the one that decides.
 */
export function validateCredentials({
  mode,
  name,
  email,
  password,
}: Credentials): string | null {
  if (mode === 'signup' && name.trim().length < 2) {
    return 'Nama minimal 2 karakter.';
  }
  if (!EMAIL_PATTERN.test(email.trim())) {
    return 'Format email tidak valid.';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password minimal ${MIN_PASSWORD_LENGTH} karakter.`;
  }
  return null;
}

/**
 * Better Auth reports failures as terse English codes. A cashier reads this
 * screen, so the ones they can actually hit get a sentence in Indonesian;
 * anything unmapped falls back to the raw message rather than being swallowed.
 */
const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Email atau password salah.',
  USER_ALREADY_EXISTS: 'Email ini sudah terdaftar. Coba masuk saja.',
  USER_NOT_FOUND: 'Akun dengan email ini tidak ditemukan.',
  PASSWORD_TOO_SHORT: `Password minimal ${MIN_PASSWORD_LENGTH} karakter.`,
  EMAIL_NOT_VERIFIED: 'Email belum diverifikasi.',
};

export function toFriendlyMessage(
  code: string | undefined,
  message: string | undefined,
): string {
  if (code && MESSAGES[code]) {
    return MESSAGES[code];
  }
  return message ?? 'Gagal masuk. Coba lagi.';
}

/**
 * `signIn.social` fails with a bodyless 500 when the provider was never
 * registered — which is exactly what an unset GOOGLE_CLIENT_ID/SECRET looks
 * like from here, because the backend only registers Google when both are
 * present. Naming that cause beats "Gagal masuk. Coba lagi." Any error that
 * does carry a code or a message keeps it.
 */
export function toSocialMessage(
  code: string | undefined,
  message: string | undefined,
): string {
  if (!code && !message) {
    return 'Login Google belum aktif di server. Isi GOOGLE_CLIENT_ID dan GOOGLE_CLIENT_SECRET di backend, lalu jalankan ulang.';
  }
  return toFriendlyMessage(code, message);
}

/**
 * A failed request and a rejected one look different: `signIn.email` resolves
 * with an `error`, but an unreachable server throws. The second case is the
 * common one in development (API not running, or the phone is on another
 * network), so it gets its own hint instead of a bare "Network request failed".
 */
export function toNetworkMessage(apiUrl: string): string {
  return `Tidak bisa menghubungi server di ${apiUrl}. Pastikan backend berjalan dan perangkat ini satu jaringan dengannya.`;
}
