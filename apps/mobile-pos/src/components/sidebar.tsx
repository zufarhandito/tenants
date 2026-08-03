import { Href, usePathname, useRouter } from 'expo-router';
import {
  BarChart3,
  LucideIcon,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Truck,
} from 'lucide-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import { AccountFooter } from '@/modules/auth/components/account-footer';

export const SIDEBAR_WIDTH = 256;

type NavItem = {
  label: string;
  icon: LucideIcon;
  /** Omitted while the screen does not exist yet. */
  href?: Href;
};

const NAV_ITEMS: NavItem[] = [
  { label: 'Order', icon: ShoppingCart, href: '/order' },
  { label: 'Delivery', icon: Truck, href: '/delivery' },
  { label: 'Produk', icon: Package },
  { label: 'Transaksi', icon: Receipt },
  { label: 'Laporan', icon: BarChart3 },
  { label: 'Pengaturan', icon: Settings },
];

function NavRow({ item, active }: { item: NavItem; active: boolean }) {
  const router = useRouter();
  const disabled = !item.href;

  return (
    <Pressable
      disabled={disabled}
      onPress={() => item.href && router.push(item.href)}
      className={[
        'flex-row items-center gap-3 rounded-lg px-3 py-2.5',
        active ? 'bg-secondary' : 'bg-transparent',
        disabled ? 'opacity-40' : '',
      ].join(' ')}>
      <Icon
        as={item.icon}
        size="md"
        className={active ? 'text-foreground' : 'text-muted-foreground'}
      />
      <Text
        className={
          active ? 'font-medium text-foreground' : 'text-muted-foreground'
        }>
        {item.label}
      </Text>
      {disabled ? (
        <Text size="xs" className="ml-auto text-muted-foreground">
          soon
        </Text>
      ) : null}
    </Pressable>
  );
}

export function Sidebar({ open }: { open: boolean }) {
  const pathname = usePathname();
  const width = useSharedValue(open ? SIDEBAR_WIDTH : 0);

  useEffect(() => {
    width.value = withTiming(open ? SIDEBAR_WIDTH : 0, { duration: 220 });
  }, [open, width]);

  // The animated width lives on a plain Animated.View: applying a className to a
  // Reanimated component blows past TypeScript's union complexity limit, so the
  // styling sits on the fixed-width child instead.
  const animatedStyle = useAnimatedStyle(() => ({ width: width.value }));

  return (
    <Animated.View style={[{ overflow: 'hidden' }, animatedStyle]}>
      <View
        style={{ width: SIDEBAR_WIDTH }}
        className="h-full border-r border-border bg-card">
        <View className="gap-1 px-4 py-5">
          <Heading size="md" className="text-foreground">
            Backsite POS
          </Heading>
          <Text size="xs" className="text-muted-foreground">
            Kasir
          </Text>
        </View>

        <Divider className="bg-border" />

        <View className="gap-1 p-3">
          {NAV_ITEMS.map((item) => (
            <NavRow
              key={item.label}
              item={item}
              active={item.href === pathname}
            />
          ))}
        </View>

        <AccountFooter />
      </View>
    </Animated.View>
  );
}
