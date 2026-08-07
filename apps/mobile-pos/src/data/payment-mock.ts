/**
 * The scripted scenario the payment dialog walks through.
 *
 * Everything here is a hand-written snapshot, and **money is stored
 * pre-formatted as a string on purpose**: nothing in this module can add,
 * subtract or round a rupiah, which is the rule `src/modules/README.md` sets
 * for every screen. When the dialog stops being a mockup these strings are
 * replaced by a `calculatePayment` in `@backsite/shared`, the same way the
 * basket already gets its numbers from `calculateSalesOrder`.
 *
 * The scenario is one bill of Rp187.500 settled with two tenders of Rp100.000,
 * leaving Rp12.500 change. Both tenders are the same amount deliberately: the
 * stage a screen is in is then just *how many* tenders have been added, so the
 * cashier can add them in either order and every figure below stays true.
 */
import {
  ArrowLeftRight,
  Banknote,
  CreditCard,
  QrCode,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';

export type MockTenderKind = 'CASH' | 'QRIS' | 'CARD_DEBIT' | 'EWALLET' | 'TRANSFER';

export type MockTenderStatus = 'SETTLED' | 'PENDING';

export type MockTender = {
  id: string;
  kind: MockTenderKind;
  /** "QRIS · GoPay" — the kanal is part of what the cashier reads back. */
  label: string;
  amount: string;
  status: MockTenderStatus;
  /** Gateway reference or EDC approval code, shown small under the label. */
  reference?: string;
};

export type MockMethod = {
  kind: MockTenderKind;
  label: string;
  icon: LucideIcon;
  /** One line under the label — what the cashier needs to know before tapping. */
  hint: string;
  /** Greyed out and inert: these are later phases, not this one. */
  soon?: boolean;
};

/** The whole bill. For real this is `orderTotalsAtom`'s `grandTotal`. */
export const MOCK_TOTAL = 'Rp187.500';

export const MOCK_METHODS: MockMethod[] = [
  { kind: 'CASH', label: 'Tunai', icon: Banknote, hint: 'Boleh lebih, ada kembalian' },
  { kind: 'QRIS', label: 'QRIS', icon: QrCode, hint: 'Nominal terkunci' },
  { kind: 'EWALLET', label: 'E-wallet', icon: Wallet, hint: 'Nominal terkunci', soon: true },
  {
    kind: 'CARD_DEBIT',
    label: 'Kartu debit',
    icon: CreditCard,
    hint: 'Catat approval code EDC',
    soon: true,
  },
  {
    kind: 'TRANSFER',
    label: 'Transfer',
    icon: ArrowLeftRight,
    hint: 'Konfirmasi manual',
    soon: true,
  },
];

/** The tender each method drops into the list. Keyed so the id stays unique. */
export const MOCK_TENDERS: Record<'CASH' | 'QRIS', MockTender> = {
  CASH: {
    id: 'CASH',
    kind: 'CASH',
    label: 'Tunai',
    amount: 'Rp100.000',
    status: 'SETTLED',
  },
  QRIS: {
    id: 'QRIS',
    kind: 'QRIS',
    label: 'QRIS · GoPay',
    amount: 'Rp100.000',
    status: 'SETTLED',
    reference: 'QR-8F31C0',
  },
};

export type MockStage = {
  /** What is still owed. Drives the big number and the Selesaikan button. */
  remaining: string;
  /** `remaining` being "Rp0", as a boolean the UI can branch on. */
  isSettled: boolean;
  /** Quick-cash chips; the first is always "uang pas" for what is left. */
  cashChips: string[];
  /** What the number pad shows when it opens at this stage. */
  padPreset: string;
  /** Only meaningful once settled. */
  change: string;
};

/** Indexed by how many tenders have been added. */
export const MOCK_STAGES: MockStage[] = [
  {
    remaining: MOCK_TOTAL,
    isSettled: false,
    cashChips: ['Uang pas Rp187.500', 'Rp200.000', 'Rp250.000'],
    padPreset: '100.000',
    change: 'Rp0',
  },
  {
    remaining: 'Rp87.500',
    isSettled: false,
    cashChips: ['Uang pas Rp87.500', 'Rp100.000', 'Rp150.000'],
    padPreset: '100.000',
    change: 'Rp0',
  },
  {
    remaining: 'Rp0',
    isSettled: true,
    cashChips: ['Uang pas Rp0'],
    padPreset: '0',
    change: 'Rp12.500',
  },
];

/** The QR the QRIS step waits on. A real one carries `qrString` and `expiresAt`. */
export const MOCK_QRIS = {
  /** With the "Rp", for the figure under the code. */
  amount: 'Rp100.000',
  /** Without it, for the number pad that has its own prefix. */
  padAmount: '100.000',
  acquirer: 'GoPay',
  expiresIn: '04:32',
};
