import { useAtomValue, useSetAtom } from 'jotai';
import { Phone, Truck } from 'lucide-react-native';
import { memo } from 'react';
import { ScrollView, View } from 'react-native';

import { Divider } from '@/components/ui/divider';
import { Heading } from '@/components/ui/heading';
import { Icon } from '@/components/ui/icon';
import { Input, InputField } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import type { DeliveryOrder } from '@/data/deliveries';
import { SalesOrderLineRow } from '@/modules/order/components/sales-order-line-row';
import { SalesOrderSummary } from '@/modules/order/components/sales-order-summary';
import {
  deliveryLineAtomFamily,
  deliveryLineIdsAtom,
  deliveryTotalsAtom,
  isDeliveryEditableAtom,
  removeDeliveryLineAtom,
  selectedDeliveryAtom,
  setDeliveryFeeAtom,
  setDeliveryLineQtyAtom,
} from '../state/delivery-atoms';
import { statusLabel } from '../utils/delivery-status';
import { formatClock } from '../utils/delivery-utils';
import { DeliveryActions } from './delivery-actions';
import { DeliveryStatusBadge } from './delivery-status-badge';

/** Digits only, so the atom is the one copy of the value. */
function parseAmount(text: string): number {
  const digits = text.replace(/[^0-9]/g, '');
  return digits === '' ? 0 : Number(digits);
}

function CustomerBlock({ order }: { order: DeliveryOrder }) {
  return (
    <View className="gap-2 px-4 py-3">
      <View className="gap-0.5">
        <Text size="sm" className="font-medium text-foreground">
          {order.customer.name}
        </Text>
        <View className="flex-row items-center gap-1.5">
          <Icon as={Phone} size="xs" className="text-muted-foreground" />
          <Text size="xs" className="text-muted-foreground">
            {order.customer.phone}
          </Text>
        </View>
      </View>

      <Text size="xs" className="text-muted-foreground">
        {order.customer.address}
      </Text>

      {order.customer.note ? (
        <View className="rounded-lg bg-secondary p-2">
          <Text size="xs" className="text-foreground">
            “{order.customer.note}”
          </Text>
        </View>
      ) : null}

      <View className="flex-row items-center justify-between">
        <Text size="xs" className="text-muted-foreground">
          {order.paymentMethod} ·{' '}
          {order.paymentStatus === 'PAID' ? 'Lunas' : 'Belum bayar'}
        </Text>
        {order.courierName ? (
          <View className="flex-row items-center gap-1.5">
            <Icon as={Truck} size="xs" className="text-muted-foreground" />
            <Text size="xs" className="text-muted-foreground">
              {order.courierName}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * One line of the open order. Whether it can be touched is the status
 * machine's call, passed down as the presence of handlers.
 */
const DeliveryLine = memo(function DeliveryLine({
  lineId,
  editable,
}: {
  lineId: string;
  editable: boolean;
}) {
  const line = useAtomValue(deliveryLineAtomFamily(lineId));
  const setQty = useSetAtom(setDeliveryLineQtyAtom);
  const removeLine = useSetAtom(removeDeliveryLineAtom);

  if (!line) return null;

  return (
    <SalesOrderLineRow
      line={line}
      onRemove={editable ? () => removeLine(line.id) : undefined}
      onStep={editable ? (delta) => setQty(line.id, line.qty + delta) : undefined}
    />
  );
});

/** Ongkir, editable for as long as the items are. */
function DeliveryFeeField() {
  const order = useAtomValue(selectedDeliveryAtom);
  const editable = useAtomValue(isDeliveryEditableAtom);
  const setFee = useSetAtom(setDeliveryFeeAtom);

  if (!order || !editable) return null;

  return (
    <View className="flex-row items-center justify-between gap-2">
      <Text size="sm" className="text-muted-foreground">
        Ubah ongkir
      </Text>
      <Input className="w-32">
        <InputField
          inputMode="numeric"
          keyboardType="number-pad"
          placeholder="0"
          accessibilityLabel="Ongkir"
          value={order.deliveryFee === 0 ? '' : String(order.deliveryFee)}
          onChangeText={(text) => setFee(parseAmount(text))}
        />
      </Input>
    </View>
  );
}

/** The audit trail, oldest first — who moved this order and when. */
function Timeline({ order }: { order: DeliveryOrder }) {
  return (
    <View className="gap-1 px-4 py-3">
      <Text size="xs" className="font-medium text-foreground">
        Riwayat
      </Text>
      {order.timeline.map((event) => (
        <View key={`${event.status}-${event.at}`} className="flex-row gap-2">
          <Text size="xs" className="text-muted-foreground">
            {formatClock(event.at)}
          </Text>
          <Text size="xs" className="flex-1 text-muted-foreground">
            {statusLabel(event.status)}
            {event.reason ? ` — ${event.reason}` : ''}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * The open order. Money comes from the shared summary and the rows from the
 * shared line component, so this panel and the cashier's cart cannot drift
 * apart — the only thing this file adds is the delivery half: who, where, and
 * what happens next.
 */
export function DeliveryDetail() {
  const order = useAtomValue(selectedDeliveryAtom);
  const totals = useAtomValue(deliveryTotalsAtom);
  const lineIds = useAtomValue(deliveryLineIdsAtom);
  const editable = useAtomValue(isDeliveryEditableAtom);

  if (!order || !totals) {
    return (
      <View className="w-96 items-center justify-center border-l border-border bg-card px-8 xl:w-[420px]">
        <Text size="sm" className="text-center text-muted-foreground">
          Pilih pesanan untuk melihat detailnya
        </Text>
      </View>
    );
  }

  return (
    <View className="w-96 border-l border-border bg-card xl:w-[420px]">
      <View className="gap-2 px-4 py-4">
        <View className="flex-row items-center justify-between gap-2">
          <Heading size="sm" className="text-foreground">
            {order.code}
          </Heading>
          <DeliveryStatusBadge status={order.status} />
        </View>
        <Text size="xs" className="text-muted-foreground">
          Masuk {formatClock(order.placedAt)}
          {order.scheduledFor
            ? ` · dijadwalkan ${formatClock(order.scheduledFor)}`
            : ''}
        </Text>
      </View>

      <Divider className="bg-border" />

      <ScrollView className="flex-1">
        <CustomerBlock order={order} />

        <Divider className="bg-border" />

        {lineIds.map((lineId, index) => (
          <View key={lineId}>
            {index === 0 ? null : <Divider className="bg-border" />}
            <DeliveryLine lineId={lineId} editable={editable} />
          </View>
        ))}

        <Divider className="bg-border" />

        <Timeline order={order} />
      </ScrollView>

      <Divider className="bg-border" />

      <View className="gap-2 p-4">
        <SalesOrderSummary totals={totals}>
          <DeliveryFeeField />
        </SalesOrderSummary>

        <View className="mt-2">
          <DeliveryActions />
        </View>
      </View>
    </View>
  );
}
