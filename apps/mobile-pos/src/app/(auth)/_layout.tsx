import { Redirect, Slot } from 'expo-router';

import { ScreenLoader } from '@/components/screen-loader';
import { useSession } from '@/lib/auth-client';

/**
 * The signed-out half. Redirecting away as soon as a session exists is what
 * ends the sign-in flow — including the Google round trip, which returns
 * through the `mobilepos://` deep link rather than through any navigation this
 * app performs itself. Nothing calls `router.replace` after a sign-in.
 */
export default function AuthLayout() {
  const { data: session, isPending } = useSession();

  if (isPending) {
    return <ScreenLoader />;
  }

  if (session) {
    return <Redirect href="/order" />;
  }

  return <Slot />;
}
