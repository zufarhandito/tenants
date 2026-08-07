/**
 * The right column, and the only component in the dialog that watches the step.
 *
 * Keeping the `paymentStepAtom` subscription here is the point of the file:
 * moving from the method list to the keypad to the QR repaints this column and
 * nothing else — not the shell around it, not the footer under it, and not the
 * tender list beside it, which is where the cashier's eye actually is.
 *
 * The two pad callers below are thin on purpose. They read the atoms and hand
 * strings to a props-driven `PaymentAmountPad`, so the pad itself stays
 * reusable by anything that needs a nominal — a refund, a down payment — with
 * no knowledge of this dialog's state.
 */
import { useAtomValue, useSetAtom } from 'jotai';
import { memo } from 'react';
import { Text, View } from 'react-native';
import { Check } from 'lucide-react-native';

import { MOCK_QRIS } from '@/data/payment-mock';
import {
  addTenderAtom,
  cashChipsAtom,
  changeAtom,
  exactChipsAtom,
  goToStepAtom,
  isSettledAtom,
  padPresetAtom,
  paymentStepAtom,
} from '../state/payment-ui-atoms';
import { PaymentAmountPad } from './payment-amount-pad';
import { PaymentMethodPicker } from './payment-method-picker';
import { PaymentQrisWaiting } from './payment-qris-waiting';
import { C, LABEL, PANEL } from './payment-tokens';

const READY = {
  flex: 1,
  alignItems: 'center',
  justifyContent: 'center',
  padding: 28,
} as const;

const READY_CHECK = {
  height: 44,
  width: 44,
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 22,
  backgroundColor: C.success,
} as const;

const READY_TITLE = {
  marginTop: 12,
  fontSize: 15,
  fontWeight: '600',
  color: C.foreground,
} as const;

const READY_BODY = {
  marginTop: 4,
  maxWidth: 260,
  fontSize: 12,
  textAlign: 'center',
  color: C.muted,
} as const;

const READY_CHANGE_BLOCK = { marginTop: 20, alignItems: 'center', gap: 2 } as const;
const READY_CHANGE = { fontSize: 30, fontWeight: '700', color: C.foreground } as const;

/** Once the bill is covered — calm, with nothing left to decide. */
const ReadyPanel = memo(function ReadyPanel() {
  const change = useAtomValue(changeAtom);

  return (
    <View style={READY}>
      <View style={READY_CHECK}>
        <Check size={24} color={C.primaryForeground} />
      </View>

      <Text style={READY_TITLE}>Tagihan sudah tertutup</Text>
      <Text style={READY_BODY}>
        Tekan Selesaikan pembayaran untuk menutup transaksi dan mencetak struk.
      </Text>

      <View style={READY_CHANGE_BLOCK}>
        <Text style={LABEL}>Kembalian</Text>
        <Text style={READY_CHANGE}>{change}</Text>
      </View>
    </View>
  );
});

/** Method list while money is still owed, the ready panel once it is not. */
const MethodStep = memo(function MethodStep() {
  const settled = useAtomValue(isSettledAtom);
  return settled ? <ReadyPanel /> : <PaymentMethodPicker />;
});

const CashPad = memo(function CashPad() {
  const amount = useAtomValue(padPresetAtom);
  const chips = useAtomValue(cashChipsAtom);
  const addTender = useSetAtom(addTenderAtom);

  return (
    <PaymentAmountPad
      title="Tunai"
      subtitle="Boleh lebih dari sisa — kembalian dihitung otomatis"
      amount={amount}
      chips={chips}
      confirmLabel="Tambahkan pembayaran"
      backStep="METHOD"
      onConfirm={() => addTender('CASH')}
    />
  );
});

const QrisPad = memo(function QrisPad() {
  const chips = useAtomValue(exactChipsAtom);
  const goToStep = useSetAtom(goToStepAtom);

  return (
    <PaymentAmountPad
      title="QRIS"
      subtitle="Nominal terkunci di QR — tidak bisa lebih dari sisa"
      amount={MOCK_QRIS.padAmount}
      chips={chips}
      confirmLabel="Tampilkan QR"
      backStep="METHOD"
      onConfirm={() => goToStep('QRIS_WAITING')}
    />
  );
});

/** Empty for the done step: that one takes over the dialog from above. */
const EMPTY = <View style={PANEL} />;

export const PaymentPanel = memo(function PaymentPanel() {
  const step = useAtomValue(paymentStepAtom);

  switch (step) {
    case 'METHOD':
      return <MethodStep />;
    case 'CASH':
      return <CashPad />;
    case 'QRIS_AMOUNT':
      return <QrisPad />;
    case 'QRIS_WAITING':
      return <PaymentQrisWaiting />;
    default:
      return EMPTY;
  }
});
