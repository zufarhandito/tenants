/**
 * Payment dialog state.
 *
 * Every figure here is still a pre-formatted string from `@/data/payment-mock`
 * — this module does no arithmetic on rupiah, and will not until
 * `calculatePayment` lands in `@backsite/shared`. What the atoms buy is
 * re-renders, not maths: the dialog is two columns that change for different
 * reasons, so holding one `useState` at the top made a keypad tap repaint the
 * tender list beside it. Split into slices, each panel subscribes to the
 * smallest value it renders and jotai bails out of the rest.
 *
 * The write-only atoms at the bottom exist for the same reason they do in
 * `order/`: `useSetAtom` hands back a stable function, so a memoised leaf can
 * call an action without taking a callback prop that changes identity on every
 * parent render.
 *
 * Named `-ui-` on purpose. The real tenders — amounts, gateway references,
 * PENDING → SETTLED transitions — belong in a `payment-atoms.ts` that derives
 * from the shared engine. This file only knows what is on screen.
 */
import { atom } from 'jotai';
import { atomFamily, selectAtom } from 'jotai/utils';

import {
  MOCK_STAGES,
  MOCK_TENDERS,
  type MockStage,
  type MockTender,
  type MockTenderKind,
} from '@/data/payment-mock';
import { sameIds } from '@/modules/order/utils/order-utils';

/** Which panel the right column is showing. */
export type PaymentStep = 'METHOD' | 'CASH' | 'QRIS_AMOUNT' | 'QRIS_WAITING' | 'DONE';

export const paymentSheetOpenAtom = atom(false);

export const paymentStepAtom = atom<PaymentStep>('METHOD');

/** The tenders put against the bill so far. Base state — everything else derives. */
export const tendersAtom = atom<MockTender[]>([]);

/**
 * How far along the scenario is, which is simply how many tenders are in. The
 * clamp is a bounds guard, not a rule: only two methods can be added and each
 * only once, so the index never actually runs past the last stage.
 */
export const stageAtom = atom<MockStage>((get) => {
  const count = get(tendersAtom).length;
  return MOCK_STAGES[Math.min(count, MOCK_STAGES.length - 1)];
});

/*
 * Slices. Each one is a string or a boolean, so a stage recomputing to the
 * same value re-renders nothing — the footer button stays put while the tender
 * list changes above it, and the headline stays put while the step changes
 * beside it.
 */

export const remainingAtom = selectAtom(stageAtom, (stage) => stage.remaining);
export const isSettledAtom = selectAtom(stageAtom, (stage) => stage.isSettled);
export const changeAtom = selectAtom(stageAtom, (stage) => stage.change);
export const cashChipsAtom = selectAtom(stageAtom, (stage) => stage.cashChips);
export const padPresetAtom = selectAtom(stageAtom, (stage) => stage.padPreset);

/**
 * The one chip a locked-amount method gets: exactly what is still owed. A
 * customer cannot hand a QR a round number, so offering Rp150.000 next to it
 * would be offering something the method cannot do. `selectAtom` caches on the
 * stage, so the slice runs once per stage rather than once per render.
 */
export const exactChipsAtom = selectAtom(stageAtom, (stage) =>
  stage.cashChips.slice(0, 1)
);

/**
 * The done screen takes over the whole dialog, so the shell has to know about
 * it — but only about it. Reading the step itself would repaint the shell on
 * every move between the keypad and the QR.
 */
export const isPaymentDoneAtom = selectAtom(paymentStepAtom, (step) => step === 'DONE');

export const isTenderListEmptyAtom = atom((get) => get(tendersAtom).length === 0);

/**
 * Tender ids, stable until one is added or removed — `orderLineIdsAtom`'s
 * trick, down to reusing `order/`'s `sameIds`. A module may reuse another
 * module's pure utils; it is their atoms it may not touch.
 */
export const tenderIdsAtom = selectAtom(
  tendersAtom,
  (tenders) => tenders.map((tender) => tender.id),
  sameIds
);

/** Which methods are already on the bill, so the picker can grey them out. */
export const usedKindsAtom = selectAtom(
  tendersAtom,
  (tenders) => tenders.map((tender) => tender.kind),
  sameIds
);

/**
 * One tender. Rows read their own, so a tender going PENDING → SETTLED will
 * repaint one row rather than the list — which is the whole point of the
 * family, since that transition is exactly what a real QRIS tender does.
 */
export const tenderAtomFamily = atomFamily((id: string) =>
  atom((get) => get(tendersAtom).find((tender) => tender.id === id))
);

/* Actions. */

export const openPaymentSheetAtom = atom(null, (_get, set) => {
  set(paymentSheetOpenAtom, true);
});

/** Closing resets the dialog: none of it survives a cancel. */
export const closePaymentSheetAtom = atom(null, (_get, set) => {
  set(paymentSheetOpenAtom, false);
  set(paymentStepAtom, 'METHOD');
  set(tendersAtom, []);
});

export const goToStepAtom = atom(null, (_get, set, step: PaymentStep) => {
  set(paymentStepAtom, step);
});

/** Tapping a method opens the nominal step that method needs. */
export const selectMethodAtom = atom(null, (_get, set, kind: MockTenderKind) => {
  set(paymentStepAtom, kind === 'QRIS' ? 'QRIS_AMOUNT' : 'CASH');
});

/** Confirming a nominal drops the tender in and returns to the method list. */
export const addTenderAtom = atom(null, (_get, set, kind: 'CASH' | 'QRIS') => {
  set(tendersAtom, (tenders) => [...tenders, MOCK_TENDERS[kind]]);
  set(paymentStepAtom, 'METHOD');
});

export const removeTenderAtom = atom(null, (_get, set, id: string) => {
  set(tendersAtom, (tenders) => tenders.filter((tender) => tender.id !== id));
});
