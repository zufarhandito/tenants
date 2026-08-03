import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { DeliveryStatus } from '@/data/deliveries';
import { statusLabel } from '../utils/delivery-status';

/**
 * The theme is monochrome, so weight carries the meaning rather than hue: a new
 * order is solid and loud, a finished one is a whisper, a cancelled one is the
 * only thing allowed to be red.
 */
const BADGE_STYLES: Record<DeliveryStatus, { box: string; text: string }> = {
  NEW: { box: 'border-primary bg-primary', text: 'text-primary-foreground' },
  PREPARING: { box: 'border-foreground bg-secondary', text: 'text-foreground' },
  READY: { box: 'border-border bg-secondary', text: 'text-foreground' },
  DELIVERING: { box: 'border-foreground bg-transparent', text: 'text-foreground' },
  COMPLETED: {
    box: 'border-border bg-transparent',
    text: 'text-muted-foreground',
  },
  CANCELLED: {
    box: 'border-destructive bg-transparent',
    text: 'text-destructive',
  },
};

export function DeliveryStatusBadge({ status }: { status: DeliveryStatus }) {
  const style = BADGE_STYLES[status];

  return (
    <View className={`self-start rounded-full border px-2 py-0.5 ${style.box}`}>
      <Text size="xs" className={`font-medium ${style.text}`}>
        {statusLabel(status)}
      </Text>
    </View>
  );
}
