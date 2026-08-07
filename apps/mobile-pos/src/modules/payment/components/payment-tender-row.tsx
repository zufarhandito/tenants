/**
 * One tender against the bill.
 *
 * Props in, JSX out, exactly like `order/`'s `SalesOrderLineRow`: it takes a
 * tender someone else decided the status of and renders it, so the payment
 * dialog, a receipt and a delivery order's payment recap can all show the same
 * row without any of them growing an opinion about the money. Which controls
 * appear is decided by which handlers are passed — a settled tender on a
 * receipt gets no remove button because none is given.
 */
import { Check, Loader, X } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { MockTender } from '@/data/payment-mock';
import { C } from './payment-tokens';

const ROW_BASE = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 10,
  borderRadius: 8,
  borderWidth: 1,
  borderColor: C.border,
  paddingHorizontal: 12,
  paddingVertical: 10,
} as const;

/* Two whole rows rather than one spread with a conditional colour: the branch
   then picks between two stable objects instead of building a third. */
const ROW = {
  settled: { ...ROW_BASE, backgroundColor: C.successSurface },
  pending: { ...ROW_BASE, backgroundColor: C.card },
} as const;

const BADGE_BASE = {
  height: 22,
  width: 22,
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 11,
} as const;

const BADGE = {
  settled: { ...BADGE_BASE, backgroundColor: C.success },
  pending: { ...BADGE_BASE, backgroundColor: C.secondary },
} as const;

const BODY = { flex: 1, gap: 2 } as const;
const LABEL = { fontSize: 13, fontWeight: '500', color: C.foreground } as const;
const META = { fontSize: 11, color: C.muted } as const;
const AMOUNT = { fontSize: 14, fontWeight: '600', color: C.foreground } as const;
const REMOVE = { padding: 4, borderRadius: 4 } as const;

export const PaymentTenderRow = memo(function PaymentTenderRow({
  tender,
  /** Omit to render the row flat — a receipt has nothing to remove. */
  onRemove,
}: {
  tender: MockTender;
  onRemove?: () => void;
}) {
  const settled = tender.status === 'SETTLED';
  const state = settled ? 'settled' : 'pending';

  return (
    <View style={ROW[state]}>
      <View style={BADGE[state]}>
        {settled ? (
          <Check size={13} color={C.primaryForeground} />
        ) : (
          <Loader size={13} color={C.muted} />
        )}
      </View>

      <View style={BODY}>
        <Text style={LABEL}>{tender.label}</Text>
        <Text style={META}>
          {settled ? 'Diterima' : 'Menunggu pembayaran'}
          {tender.reference ? ` · ${tender.reference}` : ''}
        </Text>
      </View>

      <Text style={AMOUNT}>{tender.amount}</Text>

      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Hapus ${tender.label}`}
          onPress={onRemove}
          style={REMOVE}>
          <X size={14} color={C.muted} />
        </Pressable>
      ) : null}
    </View>
  );
});
