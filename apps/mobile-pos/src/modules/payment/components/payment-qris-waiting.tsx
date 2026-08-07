/**
 * The QRIS wait — the only step where the cashier is not in control.
 *
 * Three things have to be on screen at once, and all three are here because
 * leaving any of them out is what makes a QR step feel broken: the amount the
 * customer is about to approve, that nothing has arrived yet, and how long the
 * QR has left. Expiry is not decoration — the QR really does lapse (Midtrans
 * defaults to about 15 minutes), and a cashier staring at a dead code is the
 * failure this countdown exists to prevent.
 *
 * "Tandai sudah dibayar" is the manual escape hatch, and it is deliberately
 * the quiet button: for real, only the gateway webhook may settle a tender.
 * In the mockup it is what advances the scenario.
 *
 * Reads one action atom and no state, so it renders once per visit to the step.
 * When the countdown becomes a real ticking value it belongs in its own leaf
 * beneath this one — a clock re-rendering the QR image every second is exactly
 * the kind of thing the rest of this module is arranged to avoid.
 */
import { useSetAtom } from 'jotai';
import { Loader, QrCode } from 'lucide-react-native';
import { memo } from 'react';
import { Text, View } from 'react-native';

import { MOCK_QRIS } from '@/data/payment-mock';
import { addTenderAtom } from '../state/payment-ui-atoms';
import { PaymentButton, PaymentPanelHeader } from './payment-primitives';
import { C, HINT, PANEL } from './payment-tokens';

const STAGE = { alignItems: 'center', marginTop: 18, gap: 12 } as const;

const QR_FRAME = {
  height: 190,
  width: 190,
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 12,
  borderWidth: 1,
  borderColor: C.border,
  backgroundColor: C.card,
} as const;

const AMOUNT = { fontSize: 26, fontWeight: '700', color: C.foreground } as const;

const STATUS_ROW = { flexDirection: 'row', alignItems: 'center', gap: 7 } as const;
const STATUS_TEXT = { fontSize: 13, color: C.muted } as const;

const PILL = {
  borderRadius: 999,
  backgroundColor: C.secondary,
  paddingHorizontal: 12,
  paddingVertical: 6,
} as const;

const PILL_TEXT = { fontSize: 12, color: C.muted } as const;

const SPACER = { flex: 1 } as const;
const ACTION = { marginTop: 16 } as const;
const FOOTNOTE = { ...HINT, marginTop: 6, textAlign: 'center' } as const;

export const PaymentQrisWaiting = memo(function PaymentQrisWaiting() {
  const addTender = useSetAtom(addTenderAtom);

  return (
    <View style={PANEL}>
      <PaymentPanelHeader
        title={`QRIS · ${MOCK_QRIS.acquirer}`}
        subtitle="Pelanggan memindai kode ini"
        backLabel="Batalkan QRIS"
        backStep="QRIS_AMOUNT"
      />

      <View style={STAGE}>
        <View style={QR_FRAME}>
          <QrCode size={132} color={C.foreground} />
        </View>

        <Text style={AMOUNT}>{MOCK_QRIS.amount}</Text>

        <View style={STATUS_ROW}>
          <Loader size={14} color={C.muted} />
          <Text style={STATUS_TEXT}>Menunggu pembayaran…</Text>
        </View>

        <View style={PILL}>
          <Text style={PILL_TEXT}>Kedaluwarsa dalam {MOCK_QRIS.expiresIn}</Text>
        </View>
      </View>

      <View style={SPACER} />

      <View style={ACTION}>
        <PaymentButton
          label="Tandai sudah dibayar"
          variant="outline"
          quiet
          onPress={() => addTender('QRIS')}
        />
      </View>
      <Text style={FOOTNOTE}>
        Hanya untuk QRIS stiker. Pembayaran lewat gateway terkonfirmasi sendiri.
      </Text>
    </View>
  );
});
