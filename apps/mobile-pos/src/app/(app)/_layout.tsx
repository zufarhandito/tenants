import { Redirect, Slot } from 'expo-router';

import { AppShell } from '@/components/app-shell';
import { ScreenLoader } from '@/components/screen-loader';
import { useSession } from '@/lib/auth-client';

/**
 * The signed-in half of the app. A route group, so the paths are unchanged:
 * these screens are still `/order`, `/delivery`, `/explore`.
 *
 * `isPending` covers the cold start, where the session is still being read out
 * of SecureStore — redirecting during it would bounce a signed-in cashier to
 * the login screen every launch. The guard is UX only; the backend rejects an
 * unauthenticated request regardless (`requireAuth` in backend-backsite).
 */
export default function AppLayout() {
  const { data: session, isPending } = useSession();

  if (isPending) {
    return <ScreenLoader />;
  }

  if (!session) {
    return <Redirect href="/login" />;
  }

  return (
    <AppShell>
      <Slot />
    </AppShell>
  );
}
