/**
 * The payment dialog — the whole cashier journey, and nothing behind it.
 *
 * This is a mockup on purpose. There is no `calculatePayment`, no gateway, no
 * backend call and no arithmetic anywhere in the module: every figure is a
 * pre-formatted string from `@/data/payment-mock`. That keeps the money rules
 * where `src/modules/README.md` says they belong — in `@backsite/shared` — for
 * whenever they get written.
 *
 * The journey:
 *
 *   Bayar  →  pilih metode  →  QRIS  →  nominal  →  tunggu QR  →  ┐
 *                            ↘ Tunai →  nominal  ─────────────────┤
 *                                                                 ↓
 *             pilih metode (sisa berkurang, tender masuk daftar)  →  Selesaikan
 *                                                                 ↓
 *                                                    kembalian & cetak struk
 *
 * **This file subscribes to one boolean and nothing else.** Everything that
 * changes while the dialog is open — the step, the tenders, the sisa — is read
 * by the leaf that draws it, so the shell, the backdrop and the card around
 * them mount once and stay mounted. The three components below split on the
 * three things that actually change independently: whether the dialog is open,
 * whether it has finished, and whether the bill is covered.
 *
 * Styling is inline rather than `className` — see `./payment-tokens`.
 */
import { useAtomValue, useSetAtom } from 'jotai';
import { X } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
  closePaymentSheetAtom,
  isPaymentDoneAtom,
  isSettledAtom,
  goToStepAtom,
  paymentSheetOpenAtom,
} from '../state/payment-ui-atoms';
import { PaymentDone } from './payment-done';
import { PaymentPanel } from './payment-panel';
import { PaymentButton } from './payment-primitives';
import { PaymentTenderList } from './payment-tender-list';
import { C, DIVIDER, HINT } from './payment-tokens';

const OVERLAY = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 50 } as const;

const BACKDROP = {
  flex: 1,
  alignItems: 'center',
  justifyContent: 'center',
  paddingHorizontal: 24,
  backgroundColor: 'rgba(0,0,0,0.5)',
} as const;

const CARD = {
  width: 760,
  maxWidth: '100%',
  overflow: 'hidden',
  borderRadius: 12,
  borderWidth: 1,
  borderColor: C.border,
  backgroundColor: C.card,
} as const;

const HEADER = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  paddingHorizontal: 20,
  paddingVertical: 14,
} as const;

const HEADER_TEXT = { gap: 2 } as const;
const HEADER_TITLE = { fontSize: 16, fontWeight: '700', color: C.foreground } as const;
const CLOSE = { padding: 6, borderRadius: 6 } as const;

/** Fixed so the two columns do not resize as the right one changes panel. */
const BODY = { height: 520 } as const;
const COLUMNS = { height: 520, flexDirection: 'row' } as const;

const FOOTER = { flexDirection: 'row', gap: 12, padding: 16 } as const;

/**
 * Reads whether the dialog has finished, not which step it is on: the title
 * would otherwise repaint on every move between the keypad and the QR.
 */
const PaymentHeaderBar = memo(function PaymentHeaderBar() {
  const done = useAtomValue(isPaymentDoneAtom);
  const close = useSetAtom(closePaymentSheetAtom);

  return (
    <View style={HEADER}>
      <View style={HEADER_TEXT}>
        <Text style={HEADER_TITLE}>{done ? 'Transaksi selesai' : 'Pembayaran'}</Text>
        <Text style={HINT}>4 item · boleh dibayar dengan lebih dari satu metode</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tutup"
        onPress={() => close()}
        style={CLOSE}>
        <X size={18} color={C.muted} />
      </Pressable>
    </View>
  );
});

/**
 * Only the settled flag reaches here, so the Selesaikan button re-renders once
 * — on the tender that covers the bill — rather than on every tender added.
 */
const PaymentFooter = memo(function PaymentFooter() {
  const settled = useAtomValue(isSettledAtom);
  const close = useSetAtom(closePaymentSheetAtom);
  const goToStep = useSetAtom(goToStepAtom);

  return (
    <View style={FOOTER}>
      <PaymentButton label="Batal" variant="outline" flex={1} onPress={() => close()} />
      <PaymentButton
        label="Selesaikan pembayaran"
        flex={2}
        disabled={!settled}
        onPress={() => goToStep('DONE')}
      />
    </View>
  );
});

/**
 * The done screen replaces both columns and the footer, which is the one
 * layout decision that depends on the step — so it is isolated behind a
 * boolean of its own.
 */
const PaymentBody = memo(function PaymentBody() {
  const done = useAtomValue(isPaymentDoneAtom);

  if (done) {
    return (
      <View style={BODY}>
        <PaymentDone />
      </View>
    );
  }

  return (
    <>
      <View style={COLUMNS}>
        <PaymentTenderList />
        <PaymentPanel />
      </View>
      <View style={DIVIDER} />
      <PaymentFooter />
    </>
  );
});

export function PaymentModal() {
  const open = useAtomValue(paymentSheetOpenAtom);
  const close = useSetAtom(closePaymentSheetAtom);

  if (!open) return null;

  return (
    <View style={OVERLAY}>
      <Pressable onPress={() => close()} style={BACKDROP}>
        {/* Becoming the touch responder stops taps reaching the backdrop. */}
        <View onStartShouldSetResponder={() => true} style={CARD}>
          <PaymentHeaderBar />
          <View style={DIVIDER} />
          <PaymentBody />
        </View>
      </Pressable>
    </View>
  );
}
