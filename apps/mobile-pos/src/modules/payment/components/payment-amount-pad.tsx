/**
 * The nominal step, shared by cash and by QRIS.
 *
 * One component serves both because the question is the same either way — how
 * much of the bill goes through this tender — and only the wording changes.
 * It stays props-driven for that reason: the two callers in `payment-panel`
 * are what read the atoms, so a third caller (a refund, a down payment) can
 * reuse this without inheriting the dialog's state.
 *
 * The twelve keys and the chips are memoised leaves taking one string each,
 * so they mount once and never render again no matter what the panel above
 * them does. That matters more here than anywhere else in the dialog: it is
 * fifteen-odd pressables, and it is the screen a cashier taps fastest.
 *
 * The keys are deliberately inert. This is the journey, not the keypad: the
 * amount shown is a fixed string from the scenario, so no digit here can
 * disagree with the sisa in the column beside it.
 */
import { Delete } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { PaymentButton, PaymentPanelHeader } from './payment-primitives';
import type { PaymentStep } from '../state/payment-ui-atoms';
import { C, PANEL } from './payment-tokens';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'DEL'];

const KEY = {
  flexGrow: 1,
  flexBasis: '30%',
  height: 52,
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 8,
  borderWidth: 1,
  borderColor: C.border,
  backgroundColor: C.card,
} as const;

const KEY_TEXT = { fontSize: 18, fontWeight: '500', color: C.foreground } as const;

const CHIP = {
  borderRadius: 999,
  borderWidth: 1,
  borderColor: C.border,
  backgroundColor: C.card,
  paddingHorizontal: 12,
  paddingVertical: 7,
} as const;

const CHIP_TEXT = { fontSize: 12, color: C.foreground } as const;

const DISPLAY = {
  marginTop: 16,
  flexDirection: 'row',
  alignItems: 'baseline',
  justifyContent: 'flex-end',
  gap: 6,
  borderRadius: 10,
  borderWidth: 1,
  borderColor: C.border,
  backgroundColor: C.card,
  paddingHorizontal: 16,
  paddingVertical: 14,
} as const;

const DISPLAY_PREFIX = { fontSize: 15, color: C.muted } as const;
const DISPLAY_VALUE = { fontSize: 30, fontWeight: '700', color: C.foreground } as const;

const WRAP_ROW = {
  marginTop: 12,
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 8,
} as const;

const CONFIRM = { marginTop: 16 } as const;

const Key = memo(function Key({ value }: { value: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value === 'DEL' ? 'Hapus digit' : value}
      style={KEY}>
      {value === 'DEL' ? (
        <Delete size={18} color={C.foreground} />
      ) : (
        <Text style={KEY_TEXT}>{value}</Text>
      )}
    </Pressable>
  );
});

const Chip = memo(function Chip({ label }: { label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={CHIP}>
      <Text style={CHIP_TEXT}>{label}</Text>
    </Pressable>
  );
});

/** The keypad never changes, so it is built once outside the render path. */
const KEYPAD = (
  <View style={WRAP_ROW}>
    {KEYS.map((key) => (
      <Key key={key} value={key} />
    ))}
  </View>
);

export function PaymentAmountPad({
  title,
  subtitle,
  amount,
  chips,
  confirmLabel,
  backStep,
  onConfirm,
}: {
  title: string;
  /** The rule for this method — locked amount, or change allowed. */
  subtitle: string;
  /** Pre-formatted, without the "Rp" so the prefix can sit apart from it. */
  amount: string;
  chips: string[];
  confirmLabel: string;
  backStep: PaymentStep;
  onConfirm: () => void;
}) {
  return (
    <View style={PANEL}>
      <PaymentPanelHeader
        title={title}
        subtitle={subtitle}
        backLabel="Kembali ke pilihan metode"
        backStep={backStep}
      />

      <View style={DISPLAY}>
        <Text style={DISPLAY_PREFIX}>Rp</Text>
        <Text style={DISPLAY_VALUE}>{amount}</Text>
      </View>

      <View style={WRAP_ROW}>
        {chips.map((chip) => (
          <Chip key={chip} label={chip} />
        ))}
      </View>

      {KEYPAD}

      <View style={CONFIRM}>
        <PaymentButton label={confirmLabel} onPress={onConfirm} />
      </View>
    </View>
  );
}
