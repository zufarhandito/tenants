/**
 * The bits more than one panel needs.
 *
 * Each of these was copy-pasted two to four times across the dialog before it
 * was pulled up here: the confirm button (footer, keypad, QR step, done
 * screen), the back-arrow header (keypad and QR step, identical), and the
 * label-left / value-right row (tender list and receipt recap). Splitting them
 * out is worth more than the deduplication — they are all leaves that take
 * strings and booleans, so `memo` on each one actually bails, and a panel
 * re-rendering no longer repaints its own furniture.
 */
import { ArrowLeft, type LucideIcon } from 'lucide-react-native';
import { useSetAtom } from 'jotai';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { goToStepAtom, type PaymentStep } from '../state/payment-ui-atoms';
import { C, HINT, ROW_BETWEEN, SECTION_TITLE, TAP } from './payment-tokens';

/* Hoisted: see the note in ./payment-tokens about style identity. */

const BUTTON_BASE = {
  height: TAP,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  borderRadius: 8,
} as const;

const BUTTON_VARIANT = {
  solid: { ...BUTTON_BASE, backgroundColor: C.primary },
  outline: { ...BUTTON_BASE, borderWidth: 1, borderColor: C.border },
} as const;

const BUTTON_TEXT = {
  solid: { fontSize: 14, fontWeight: '500', color: C.primaryForeground },
  outline: { fontSize: 14, fontWeight: '500', color: C.foreground },
  quiet: { fontSize: 14, fontWeight: '500', color: C.muted },
} as const;

const FLEX = { 1: { flex: 1 }, 2: { flex: 2 } } as const;
const DIMMED = { opacity: 0.4 } as const;

export type PaymentButtonVariant = keyof typeof BUTTON_VARIANT;

/**
 * Style arrives as an array of hoisted constants rather than one spread
 * object, so nothing new is allocated per render and React Native flattens the
 * members itself.
 */
export const PaymentButton = memo(function PaymentButton({
  label,
  variant = 'solid',
  icon: Glyph,
  disabled = false,
  /** Share of the row this button takes when it sits beside another. */
  flex,
  /** Renders the label muted — an escape hatch, not the main action. */
  quiet = false,
  onPress,
}: {
  label: string;
  variant?: PaymentButtonVariant;
  icon?: LucideIcon;
  disabled?: boolean;
  flex?: 1 | 2;
  quiet?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        BUTTON_VARIANT[variant],
        flex ? FLEX[flex] : null,
        disabled ? DIMMED : null,
      ]}>
      {Glyph ? <Glyph size={16} color={C.foreground} /> : null}
      <Text style={quiet ? BUTTON_TEXT.quiet : BUTTON_TEXT[variant]}>{label}</Text>
    </Pressable>
  );
});

const HEADER_ROW = { flexDirection: 'row', alignItems: 'center', gap: 10 } as const;

const BACK_BUTTON = {
  height: 30,
  width: 30,
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 8,
  borderWidth: 1,
  borderColor: C.border,
} as const;

const HEADER_TEXT = { gap: 2 } as const;

/**
 * The top of any panel the cashier can back out of.
 *
 * It takes the step to return to rather than an `onBack` callback: a callback
 * prop would be a fresh closure on every parent render, which is precisely
 * what stops `memo` from ever bailing. `useSetAtom` is stable, so this header
 * mounts once per panel and stays put.
 */
export const PaymentPanelHeader = memo(function PaymentPanelHeader({
  title,
  subtitle,
  backLabel,
  backStep,
}: {
  title: string;
  subtitle: string;
  backLabel: string;
  backStep: PaymentStep;
}) {
  const goToStep = useSetAtom(goToStepAtom);

  return (
    <View style={HEADER_ROW}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={backLabel}
        onPress={() => goToStep(backStep)}
        style={BACK_BUTTON}>
        <ArrowLeft size={16} color={C.foreground} />
      </Pressable>
      <View style={HEADER_TEXT}>
        <Text style={SECTION_TITLE}>{title}</Text>
        <Text style={HINT}>{subtitle}</Text>
      </View>
    </View>
  );
});

const SUMMARY_LABEL = { fontSize: 13, color: C.muted } as const;
const SUMMARY_VALUE = { fontSize: 13, color: C.foreground } as const;
const SUMMARY_VALUE_STRONG = {
  fontSize: 13,
  fontWeight: '500',
  color: C.foreground,
} as const;

/** Label left, money right — the shape of every recap line in the dialog. */
export const SummaryRow = memo(function SummaryRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <View style={ROW_BETWEEN}>
      <Text style={SUMMARY_LABEL}>{label}</Text>
      <Text style={strong ? SUMMARY_VALUE_STRONG : SUMMARY_VALUE}>{value}</Text>
    </View>
  );
});
