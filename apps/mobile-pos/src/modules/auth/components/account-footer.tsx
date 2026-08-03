import { useSetAtom } from 'jotai';
import { LogOut } from 'lucide-react-native';
import { View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { useSession } from '@/lib/auth-client';

import { signOutAtom } from '../state/auth-atoms';

/**
 * Who is at the till, and the way out. Sits at the bottom of the sidebar; the
 * redirect back to the login screen is `(app)/_layout.tsx`'s job, not this
 * component's — signing out just clears the session.
 */
export function AccountFooter() {
  const { data: session } = useSession();
  const signOut = useSetAtom(signOutAtom);

  if (!session) {
    return null;
  }

  return (
    <View className="mt-auto gap-2 border-t border-border p-3">
      <View className="px-3">
        <Text size="sm" className="font-medium text-foreground" numberOfLines={1}>
          {session.user.name || session.user.email}
        </Text>
        <Text size="xs" className="text-muted-foreground" numberOfLines={1}>
          {session.user.email}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Keluar"
        onPress={() => signOut()}
        className="flex-row items-center gap-3 rounded-lg px-3 py-2.5 active:bg-secondary">
        <Icon as={LogOut} size="md" className="text-muted-foreground" />
        <Text className="text-muted-foreground">Keluar</Text>
      </Pressable>
    </View>
  );
}
