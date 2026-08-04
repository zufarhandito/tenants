import { formatRupiah } from '@backsite/shared';
import { useAtomValue, useSetAtom } from 'jotai';
import { memo } from 'react';
import { View } from 'react-native';

import { Pressable } from '@/components/ui/pressable';
import { Text } from '@/components/ui/text';
import {
  deliveryAtomFamily,
  deliveryGrandTotalAtomFamily,
  isDeliveryOverdueAtomFamily,
  isDeliverySelectedAtomFamily,
  nowAtom,
  selectDeliveryAtom,
} from '../state/delivery-atoms';
import { ageMinutes, formatAge } from '../utils/delivery-utils';
import { DeliveryStatusBadge } from './delivery-status-badge';

/**
 * One order in the queue. Reads its own order, its own total and its own
 * selected flag, so accepting one order re-renders that card rather than the
 * list, and the 30-second clock tick only moves the ages.
 */
export const DeliveryCard = memo(function DeliveryCard({ id }: { id: string }) {
  const order = useAtomValue(deliveryAtomFamily(id));
  const total = useAtomValue(deliveryGrandTotalAtomFamily(id));
  const selected = useAtomValue(isDeliverySelectedAtomFamily(id));
  const overdue = useAtomValue(isDeliveryOverdueAtomFamily(id));
  const now = useAtomValue(nowAtom);
  const select = useSetAtom(selectDeliveryAtom);

  if (!order) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Pesanan ${order.code} untuk ${order.customer.name}`}
      onPress={() => select(order.id)}
      className={`gap-2 rounded-xl border p-3 active:bg-secondary ${
        selected ? 'border-foreground bg-secondary' : 'border-border bg-card'
      }`}>
      <View className="flex-row items-center justify-between gap-2">
        <Text size="xs" className="font-medium text-muted-foreground">
          {order.code}
        </Text>
        <DeliveryStatusBadge status={order.status} />
      </View>

      <View className="gap-0.5">
        <Text size="sm" className="font-medium text-foreground">
          {order.customer.name}
        </Text>
        <Text size="xs" numberOfLines={1} className="text-muted-foreground">
          {order.customer.address}
        </Text>
      </View>

      <View className="flex-row items-center justify-between gap-2">
        <Text size="xs" className="text-muted-foreground">
          {order.items.length} item ·{' '}
          {order.paymentStatus === 'PAID' ? 'Lunas' : order.paymentMethod}
        </Text>
        <Text size="sm" className="font-semibold text-foreground">
          {formatRupiah(total)}
        </Text>
      </View>

      <Text
        size="xs"
        className={overdue ? 'font-medium text-destructive' : 'text-muted-foreground'}>
        {formatAge(ageMinutes(order, now))}
        {overdue ? ' menunggu — segera proses' : ' lalu'}
      </Text>
    </Pressable>
  );
});
