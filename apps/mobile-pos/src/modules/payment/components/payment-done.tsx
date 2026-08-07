/**
 * The last screen, and the only one that takes over the whole dialog.
 *
 * The kembalian is the largest thing on it because that is the number the
 * cashier reads while opening the drawer, and getting it wrong is the mistake
 * a customer notices immediately. The recap under it is built from the same
 * `SummaryRow` the tender list uses, so what is on screen and what the receipt
 * prints cannot drift apart.
 */
import { useAtomValue, useSetAtom } from 'jotai';
import { Check, Printer } from 'lucide-react-native';
import { memo } from 'react';
import { Text, View } from 'react-native';

import { MOCK_TOTAL } from '@/data/payment-mock';
import {
  changeAtom,
  closePaymentSheetAtom,
  tendersAtom,
} from '../state/payment-ui-atoms';
import { PaymentButton, SummaryRow } from './payment-primitives';
import { C, DIVIDER, LABEL } from './payment-tokens';

const SCREEN = { flex: 1, alignItems: 'center', padding: 28 } as const;

const CHECK = {
  height: 52,
  width: 52,
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 26,
  backgroundColor: C.success,
} as const;

const TITLE = {
  marginTop: 14,
  fontSize: 17,
  fontWeight: '600',
  color: C.foreground,
} as const;

const CHANGE_BLOCK = { marginTop: 22, alignItems: 'center', gap: 2 } as const;
const CHANGE_VALUE = {
  fontSize: 44,
  fontWeight: '700',
  letterSpacing: -1,
  color: C.foreground,
} as const;

const RECAP = {
  marginTop: 24,
  width: '100%',
  maxWidth: 340,
  gap: 8,
  borderRadius: 10,
  borderWidth: 1,
  borderColor: C.border,
  padding: 14,
} as const;

const SPACER = { flex: 1 } as const;
const ACTIONS = { flexDirection: 'row', gap: 12, width: '100%', maxWidth: 340 } as const;

/** The recap list. Split out so the buttons below it never re-render with it. */
const Recap = memo(function Recap() {
  const tenders = useAtomValue(tendersAtom);

  return (
    <View style={RECAP}>
      <SummaryRow label="Total tagihan" value={MOCK_TOTAL} />
      <View style={DIVIDER} />
      {tenders.map((tender) => (
        <SummaryRow key={tender.id} label={tender.label} value={tender.amount} strong />
      ))}
    </View>
  );
});

export const PaymentDone = memo(function PaymentDone() {
  const change = useAtomValue(changeAtom);
  const close = useSetAtom(closePaymentSheetAtom);

  return (
    <View style={SCREEN}>
      <View style={CHECK}>
        <Check size={28} color={C.primaryForeground} />
      </View>

      <Text style={TITLE}>Pembayaran selesai</Text>

      <View style={CHANGE_BLOCK}>
        <Text style={LABEL}>Kembalian</Text>
        <Text style={CHANGE_VALUE}>{change}</Text>
      </View>

      <Recap />

      <View style={SPACER} />

      <View style={ACTIONS}>
        <PaymentButton
          label="Cetak struk"
          variant="outline"
          icon={Printer}
          flex={1}
          onPress={() => close()}
        />
        <PaymentButton label="Transaksi baru" flex={1} onPress={() => close()} />
      </View>
    </View>
  );
});
