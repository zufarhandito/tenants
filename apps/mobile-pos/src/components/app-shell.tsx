import { PanelLeft } from 'lucide-react-native';
import { styled } from 'nativewind';
import { ReactNode, useState } from 'react';
import { Pressable as RNPressable, useWindowDimensions, View } from 'react-native';
import { SafeAreaView as RNSafeAreaView } from 'react-native-safe-area-context';

import { Sidebar } from '@/components/sidebar';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';

// NativeWind's globalClassNamePolyfill only adds className to React Native
// primitives. SafeAreaView is a third-party component, so without this its
// className is dropped and the whole layout collapses to content height.
const SafeAreaView = styled(RNSafeAreaView, { className: 'style' });

/** Below this width the sidebar would squeeze the content out, so it overlays. */
const COMPACT_BREAKPOINT = 900;

export function AppShell({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const compact = width < COMPACT_BREAKPOINT;
  // Starts closed on narrow screens, where it would otherwise cover the content.
  const [open, setOpen] = useState(() => width >= COMPACT_BREAKPOINT);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <View className="flex-1 flex-row">
        {compact ? null : <Sidebar open={open} />}

        <View className="flex-1">
          <View className="flex-row items-center gap-3 border-b border-border px-4 py-3">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                open ? 'Sembunyikan sidebar' : 'Tampilkan sidebar'
              }
              onPress={() => setOpen((prev) => !prev)}
              className="rounded-lg p-2 active:bg-secondary">
              <Icon as={PanelLeft} size="md" className="text-foreground" />
            </Pressable>
          </View>

          <View className="flex-1">{children}</View>
        </View>
      </View>

      {compact && open ? (
        <>
          <RNPressable
            accessibilityRole="button"
            accessibilityLabel="Tutup sidebar"
            onPress={() => setOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <View className="absolute bottom-0 left-0 top-0">
            <Sidebar open />
          </View>
        </>
      ) : null}
    </SafeAreaView>
  );
}
