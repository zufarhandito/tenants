import { useAtomValue } from 'jotai';
import { ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { deliveryIdsAtom } from '../state/delivery-atoms';
import { DeliveryCard } from './delivery-card';

/**
 * The queue. Subscribes to the id list only, so a status change inside one
 * order never rebuilds the list — the card that owns it re-renders instead.
 */
export function DeliveryQueue() {
  const ids = useAtomValue(deliveryIdsAtom);

  if (ids.length === 0) {
    return (
      <View className="items-center gap-2 px-5 py-16">
        <Text className="text-foreground">Tidak ada pesanan</Text>
        <Text size="sm" className="text-muted-foreground">
          Coba ubah filter status atau kata kunci
        </Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1">
      <View className="gap-3 px-5 pb-8">
        {ids.map((id) => (
          <DeliveryCard key={id} id={id} />
        ))}
      </View>
    </ScrollView>
  );
}
