/**
 * "Pilih metode pembayaran" — the right column when no tender is being entered.
 *
 * The hint under each label is doing real work: it is where the rule that only
 * cash may be overpaid gets taught, before the cashier types a number the
 * engine would refuse.
 *
 * Methods marked `soon` render greyed and inert. They sit on the tile so the
 * shape of the finished screen is visible now; nothing behind them exists yet.
 *
 * Every tile calls `selectMethodAtom` itself rather than taking an `onSelect`
 * prop. That is what lets `memo` hold: `method` is a module constant and
 * `used` is a boolean, so adding QRIS re-renders the QRIS tile alone and
 * leaves the other four untouched.
 */
import { useAtomValue, useSetAtom } from 'jotai';
import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { MOCK_METHODS, type MockMethod } from '@/data/payment-mock';
import { selectMethodAtom, usedKindsAtom } from '../state/payment-ui-atoms';
import { BODY_MUTED, C, HINT, PANEL, SECTION_TITLE } from './payment-tokens';

const TILE_BASE = {
  flexGrow: 1,
  flexBasis: '46%',
  gap: 8,
  borderRadius: 10,
  borderWidth: 1,
  borderColor: C.border,
  backgroundColor: C.card,
  paddingHorizontal: 14,
  paddingVertical: 14,
} as const;

const TILE = {
  enabled: TILE_BASE,
  disabled: { ...TILE_BASE, opacity: 0.45 },
} as const;

const TILE_TEXT = { gap: 2 } as const;
const TILE_LABEL = { fontSize: 14, fontWeight: '500', color: C.foreground } as const;

const GRID = {
  marginTop: 16,
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 12,
} as const;

const INTRO = { ...BODY_MUTED, marginTop: 4 } as const;

const MethodTile = memo(function MethodTile({
  method,
  used,
}: {
  method: MockMethod;
  /** Already on the bill. The mockup allows one tender per method. */
  used: boolean;
}) {
  const selectMethod = useSetAtom(selectMethodAtom);
  const Glyph = method.icon;
  const disabled = Boolean(method.soon) || used;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={method.label}
      disabled={disabled}
      onPress={() => selectMethod(method.kind)}
      style={TILE[disabled ? 'disabled' : 'enabled']}>
      <Glyph size={20} color={C.foreground} />
      <View style={TILE_TEXT}>
        <Text style={TILE_LABEL}>{method.label}</Text>
        <Text style={HINT}>
          {used ? 'Sudah ditambahkan' : method.soon ? 'Belum tersedia' : method.hint}
        </Text>
      </View>
    </Pressable>
  );
});

export const PaymentMethodPicker = memo(function PaymentMethodPicker() {
  const usedKinds = useAtomValue(usedKindsAtom);

  return (
    <View style={PANEL}>
      <Text style={SECTION_TITLE}>Pilih metode pembayaran</Text>
      <Text style={INTRO}>
        Boleh lebih dari satu. Masukkan yang non-tunai dulu, tunai terakhir
        sebagai penutup sisa.
      </Text>

      <View style={GRID}>
        {MOCK_METHODS.map((method) => (
          <MethodTile
            key={method.kind}
            method={method}
            used={usedKinds.includes(method.kind)}
          />
        ))}
      </View>
    </View>
  );
});
