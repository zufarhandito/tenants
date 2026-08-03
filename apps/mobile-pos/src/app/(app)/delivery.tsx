import { View } from 'react-native';

import { DeliveryClock } from '@/modules/delivery/components/delivery-clock';
import { DeliveryDetail } from '@/modules/delivery/components/delivery-detail';
import { DeliveryQueue } from '@/modules/delivery/components/delivery-queue';
import { DeliveryToolbar } from '@/modules/delivery/components/delivery-toolbar';

/**
 * Layout only, like the order screen: the queue on the left, the order the
 * cashier is deciding on to the right. It reads no atoms, so it renders once.
 */
export default function DeliveryScreen() {
  return (
    <View className="flex-1 flex-row">
      <View className="flex-1">
        <DeliveryToolbar />
        <DeliveryQueue />
      </View>

      <DeliveryDetail />

      <DeliveryClock />
    </View>
  );
}
