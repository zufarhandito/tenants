/**
 * The left column: what is owed, what is still missing, and every tender
 * already put against the bill.
 *
 * It is split into three components that subscribe to three different things,
 * because they change at three different times. Moving between the keypad and
 * the QR touches none of them; adding a tender moves the headline and the
 * list but not the total; and a tender changing status moves one row. Before
 * the split, all of it repainted on every tap anywhere in the dialog.
 */
import { useAtomValue, useSetAtom } from 'jotai';
import { memo } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { MOCK_TOTAL } from '@/data/payment-mock';
import {
  isSettledAtom,
  isTenderListEmptyAtom,
  remainingAtom,
  removeTenderAtom,
  tenderAtomFamily,
  tenderIdsAtom,
} from '../state/payment-ui-atoms';
import { SummaryRow } from './payment-primitives';
import { PaymentTenderRow } from './payment-tender-row';
import { C, DIVIDER, LABEL } from './payment-tokens';

const COLUMN = {
  width: 268,
  borderRightWidth: 1,
  borderRightColor: C.border,
  backgroundColor: C.secondary,
  padding: 20,
} as const;

const HEADLINE_BLOCK = { marginTop: 16, gap: 2 } as const;

const HEADLINE_BASE = { fontSize: 34, fontWeight: '700', letterSpacing: -0.5 } as const;
const HEADLINE = {
  owed: { ...HEADLINE_BASE, color: C.foreground },
  settled: { ...HEADLINE_BASE, color: C.success },
} as const;

const SPACED_DIVIDER = { ...DIVIDER, marginVertical: 16 } as const;

const EMPTY_BOX = {
  marginTop: 10,
  borderRadius: 8,
  borderWidth: 1,
  borderStyle: 'dashed',
  borderColor: C.border,
  paddingHorizontal: 12,
  paddingVertical: 18,
} as const;

const EMPTY_TEXT = { fontSize: 12, textAlign: 'center', color: C.muted } as const;

const LIST = { marginTop: 10 } as const;
const LIST_CONTENT = { gap: 8 } as const;

/**
 * The number the cashier is chasing. Its own component because it is the only
 * thing here that changes when a tender lands, and it changes to a string —
 * so the two atoms behind it re-render this and nothing else.
 */
const RemainingHeadline = memo(function RemainingHeadline() {
  const remaining = useAtomValue(remainingAtom);
  const settled = useAtomValue(isSettledAtom);

  return (
    <View style={HEADLINE_BLOCK}>
      <Text style={LABEL}>{settled ? 'Lunas' : 'Sisa'}</Text>
      <Text style={HEADLINE[settled ? 'settled' : 'owed']}>{remaining}</Text>
    </View>
  );
});

/**
 * Reads its own tender by id and hands it to the shared row. Memoised on a
 * string, so rebuilding the list leaves untouched rows exactly where they are
 * — the same arrangement `CartPanel` uses for basket lines.
 */
const TenderRow = memo(function TenderRow({ id }: { id: string }) {
  const tender = useAtomValue(tenderAtomFamily(id));
  const removeTender = useSetAtom(removeTenderAtom);

  if (!tender) return null;

  return (
    <PaymentTenderRow tender={tender} onRemove={() => removeTender(tender.id)} />
  );
});

/** The list, subscribed to ids only: it rebuilds when the shape changes. */
const TenderRows = memo(function TenderRows() {
  const ids = useAtomValue(tenderIdsAtom);
  const empty = useAtomValue(isTenderListEmptyAtom);

  if (empty) {
    return (
      <View style={EMPTY_BOX}>
        <Text style={EMPTY_TEXT}>
          Belum ada pembayaran.{'\n'}Pilih metode di sebelah kanan.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={LIST} contentContainerStyle={LIST_CONTENT}>
      {ids.map((id) => (
        <TenderRow key={id} id={id} />
      ))}
    </ScrollView>
  );
});

/** Reads nothing itself, so it mounts once and never re-renders. */
export const PaymentTenderList = memo(function PaymentTenderList() {
  return (
    <View style={COLUMN}>
      <SummaryRow label="Total tagihan" value={MOCK_TOTAL} strong />
      <RemainingHeadline />
      <View style={SPACED_DIVIDER} />
      <Text style={LABEL}>Pembayaran masuk</Text>
      <TenderRows />
    </View>
  );
});
