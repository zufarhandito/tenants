/**
 * Sales order calculation — the one place transaction money is decided.
 *
 * This lives in `@backsite/shared` rather than in an app because both sides of
 * a transaction have to reach the same number: the cashier's screen prices the
 * basket to show what the customer will pay, and the backend re-runs this same
 * function from its own prices when the payment comes in and refuses anything
 * that does not match. Two implementations would eventually disagree, and the
 * disagreement would surface as a customer being charged the wrong amount.
 *
 * Nothing here imports React, jotai or a database driver, and nothing here
 * holds state: an order goes in, a fully calculated order comes out. The
 * mobile app's atoms hold the input and its components render the result;
 * neither one adds a rule of its own, and neither may the backend.
 *
 * The order of operations is fixed:
 *
 *   gross → line discount → subtotal → order adjustments → grand total
 *
 * A line discount only ever touches its own line; the order discount is taken
 * from the subtotal once every line is settled, and never rewrites a line.
 *
 * Every multiplication, division and percentage runs on a `Decimal` from
 * `./money`; money crosses every boundary below as whole-rupiah numbers. See
 * that file for why the split is where it is.
 *
 * Service charge and other order-level money are what `ORDER_STAGES` exists
 * for: the order level is a pipeline rather than a single subtraction, so
 * adding one is appending a stage, not reshaping the result.
 */
import {
  atLeastZero,
  clampMoney,
  formatRupiah,
  money,
  percentOf,
  sumRupiah,
  toRupiah,
} from './money'
import {
  allocateOrderDiscount,
  calculateOrderTax,
  roundTotal,
  type TaxCategory,
  type TaxLineResult,
  type TaxProfile,
  taxLineLabel,
} from './tax'
import { formatQty, minQtyFor, type Unit } from './units'

export const DISCOUNT_TYPES = ['FIXED', 'PERCENTAGE'] as const

export type DiscountType = (typeof DISCOUNT_TYPES)[number]

/** `PERCENTAGE` is 0–100 of the base; `FIXED` is a rupiah amount. */
export type Discount = {
  type: DiscountType
  value: number
}

export type SalesOrderItem = {
  /** Row identity. The basket merges by product, so today this is `productId`. */
  id: string
  productId: string
  /**
   * Snapshotted from the catalogue rather than referenced, so a price or name
   * change mid-transaction never shifts what is already in the basket.
   */
  productName: string
  unit: Unit
  qty: number
  /** Rupiah per `unit`. Seeded from the product, editable per row. */
  unitPrice: number
  discount?: Discount
  /**
   * Snapshotted from the product like the price is, so a category change never
   * re-taxes a transaction that is already open. `null` is a line that is not
   * taxed at all — staples and fresh produce — which is not the same as a zero
   * rate, and is why the column is nullable.
   */
  taxCategory?: TaxCategory | null
}

/** Everything the calculation needs. Derived numbers are deliberately absent. */
export type SalesOrder = {
  items: SalesOrderItem[]
  orderDiscount?: Discount
  /**
   * Ongkir, in rupiah. Added after the order discount, so a percentage discount
   * is never taken off the delivery fee. A cashier's in-store order leaves this
   * unset and the stage that reads it does nothing.
   */
  deliveryFee?: number
  /**
   * The outlet's tax settings, fetched once at launch on the client and read
   * from the tenant's row on the server. Unset means no tax is calculated at
   * all — the same outcome as a non-PKP profile.
   */
  taxProfile?: TaxProfile
}

export type SalesOrderIssueCode =
  | 'QTY_BELOW_MINIMUM'
  | 'PRICE_NEGATIVE'
  | 'DISCOUNT_PERCENT_OUT_OF_RANGE'
  | 'DISCOUNT_NEGATIVE'
  | 'DISCOUNT_EXCEEDS_SUBTOTAL'
  | 'ORDER_DISCOUNT_PERCENT_OUT_OF_RANGE'
  | 'ORDER_DISCOUNT_NEGATIVE'
  | 'ORDER_DISCOUNT_EXCEEDS_SUBTOTAL'
  | 'DELIVERY_FEE_NEGATIVE'

export type SalesOrderIssue = {
  /** What a caller branches on. The backend rejects on this, never on the text. */
  code: SalesOrderIssueCode
  /** The offending row, or `undefined` when the issue is order-level. */
  itemId?: string
  /** Ready to render — the UI never turns a code into words itself. */
  message: string
}

export type CalculatedSalesOrderItem = SalesOrderItem & {
  /** qty × unitPrice, before the line discount. */
  gross: number
  /** What the discount actually took, capped at `gross`. */
  discountAmount: number
  /** gross − discountAmount. The order discount never touches this. */
  subtotal: number
  issues: SalesOrderIssue[]
}

export type OrderAdjustmentKind = 'ORDER_DISCOUNT' | 'TAX' | 'DELIVERY_FEE' | 'ROUNDING'

/** One entry in the order-level running total, in the order it was applied. */
export type OrderAdjustment = {
  kind: OrderAdjustmentKind
  /** Renderable label, so the summary can walk the pipeline generically. */
  label: string
  /** Signed: a discount is negative, a charge like ongkir positive. */
  amount: number
  /**
   * Set when the money is already inside the running total and the row is there
   * to disclose it, not to change anything — tax on tax-inclusive prices. The
   * summary shows this figure and `amount` stays 0.
   */
  informationalAmount?: number
}

/** The money half of a calculated order — what a summary renders. */
export type SalesOrderTotals = {
  itemCount: number
  /** Σ item gross, before any discount at all. */
  grossTotal: number
  lineDiscountTotal: number
  /** Σ item subtotal — every line discount already applied. */
  subtotal: number
  orderDiscountAmount: number
  deliveryFeeAmount: number
  /** VAT for the whole order, whether it sits on top of the prices or inside. */
  taxTotal: number
  /** Σ DPP — the taxable base, for the receipt and later for reporting. */
  taxableTotal: number
  /** What `rounding_to` moved the total by, 0 when rounding is off. */
  roundingAdjustment: number
  /** Everything applied to the subtotal, in application order. */
  adjustments: OrderAdjustment[]
  grandTotal: number
}

export type CalculatedSalesOrder = SalesOrderTotals & {
  items: CalculatedSalesOrderItem[]
  orderDiscount?: Discount
  /**
   * Per-line tax, in the shape the backend freezes into `order_items`. The
   * preview and the checkout snapshot are visibly the same numbers from the
   * same function; the frontend never writes them anywhere.
   */
  taxLines: TaxLineResult[]
  /** Every issue in the order, line-level ones included. */
  issues: SalesOrderIssue[]
  isValid: boolean
}

/**
 * What the discount asks for, before it is capped at the base it applies to.
 * Validation compares against this, so "diskon melebihi subtotal" is reported
 * rather than silently swallowed by the cap.
 */
export function requestedDiscountAmount(discount: Discount, base: number): number {
  return toRupiah(
    discount.type === 'PERCENTAGE' ? percentOf(base, discount.value) : money(discount.value),
  )
}

/** Short label for a discount as entered — "10%" or "Rp5.000". */
export function describeDiscount(discount: Discount): string {
  return discount.type === 'PERCENTAGE' ? `${discount.value}%` : formatRupiah(discount.value)
}

function validateItem(
  item: SalesOrderItem,
  gross: number,
  requestedDiscount: number,
): SalesOrderIssue[] {
  const issues: SalesOrderIssue[] = []
  const itemId = item.id
  const minQty = minQtyFor(item.unit)

  if (!(item.qty >= minQty)) {
    issues.push({
      code: 'QTY_BELOW_MINIMUM',
      itemId,
      message: `Jumlah minimal ${formatQty(minQty, item.unit)} ${item.unit}.`,
    })
  }

  if (item.unitPrice < 0) {
    issues.push({
      code: 'PRICE_NEGATIVE',
      itemId,
      message: 'Harga tidak boleh negatif.',
    })
  }

  const discount = item.discount
  if (discount) {
    if (discount.type === 'PERCENTAGE') {
      if (discount.value < 0 || discount.value > 100) {
        issues.push({
          code: 'DISCOUNT_PERCENT_OUT_OF_RANGE',
          itemId,
          message: 'Diskon persen harus antara 0 dan 100.',
        })
      }
    } else if (discount.value < 0) {
      issues.push({
        code: 'DISCOUNT_NEGATIVE',
        itemId,
        message: 'Diskon tidak boleh negatif.',
      })
    }

    if (requestedDiscount > gross) {
      issues.push({
        code: 'DISCOUNT_EXCEEDS_SUBTOTAL',
        itemId,
        message: `Diskon melebihi subtotal item (${formatRupiah(gross)}).`,
      })
    }
  }

  return issues
}

/**
 * One line, start to finish. Exported on its own so a dialog can price a draft
 * line that is not in the basket yet with exactly the rules the basket uses.
 */
export function calculateSalesOrderItem(item: SalesOrderItem): CalculatedSalesOrderItem {
  // The one multiplication in the whole engine that takes a fractional operand:
  // a weighed line is 0.25 kg × Rp14.500, and it has to land on the rupiah.
  const gross = toRupiah(money(item.unitPrice).times(item.qty))
  const requested = item.discount ? requestedDiscountAmount(item.discount, gross) : 0
  // Capped both ways: a line can never go negative, nor add money back.
  const discountAmount = toRupiah(clampMoney(requested, 0, Math.max(gross, 0)))

  return {
    ...item,
    gross,
    discountAmount,
    subtotal: gross - discountAmount,
    issues: validateItem(item, gross, requested),
  }
}

type StageContext = {
  order: SalesOrder
  /** The lines, already priced. Tax needs them; the money stages do not. */
  items: CalculatedSalesOrderItem[]
  /** Σ item subtotal — the base a percentage is taken from. */
  subtotal: number
  /** The total left by every earlier stage. */
  runningTotal: number
  /**
   * What earlier stages already added, so a stage can act on one of them: an
   * ongkir voucher caps itself at the `DELIVERY_FEE` entry it finds here rather
   * than re-deriving the fee.
   */
  applied: OrderAdjustment[]
}

type StageResult = {
  adjustment: OrderAdjustment | null
  issues: SalesOrderIssue[]
  /** Only the tax stage sets this; it is carried out to the result. */
  taxLines?: TaxLineResult[]
}

type OrderStage = (context: StageContext) => StageResult

const orderDiscountStage: OrderStage = ({ order, subtotal }) => {
  const discount = order.orderDiscount
  if (!discount) return { adjustment: null, issues: [] }

  const requested = requestedDiscountAmount(discount, subtotal)
  const applied = toRupiah(clampMoney(requested, 0, Math.max(subtotal, 0)))
  const issues: SalesOrderIssue[] = []

  if (discount.type === 'PERCENTAGE') {
    if (discount.value < 0 || discount.value > 100) {
      issues.push({
        code: 'ORDER_DISCOUNT_PERCENT_OUT_OF_RANGE',
        message: 'Diskon order harus antara 0 dan 100%.',
      })
    }
  } else if (discount.value < 0) {
    issues.push({
      code: 'ORDER_DISCOUNT_NEGATIVE',
      message: 'Diskon order tidak boleh negatif.',
    })
  }

  if (requested > subtotal) {
    issues.push({
      code: 'ORDER_DISCOUNT_EXCEEDS_SUBTOTAL',
      message: `Diskon order melebihi subtotal (${formatRupiah(subtotal)}).`,
    })
  }

  // A discount that takes nothing off adds no row — the field being open while
  // the cashier types is not yet a discount.
  if (applied === 0) return { adjustment: null, issues }

  return {
    adjustment: {
      kind: 'ORDER_DISCOUNT',
      label: `Diskon order${discount.type === 'PERCENTAGE' ? ` ${discount.value}%` : ''}`,
      amount: -applied,
    },
    issues,
  }
}

/**
 * Ongkir. A charge rather than a discount, so its amount is positive, and it
 * runs after the discount: the customer is never given a percentage off the
 * courier's fee. A zone tariff would decide `order.deliveryFee` before it gets
 * here; an ongkir voucher would be a stage after this one.
 */
const deliveryFeeStage: OrderStage = ({ order }) => {
  const fee = order.deliveryFee ?? 0
  const issues: SalesOrderIssue[] =
    fee < 0 ? [{ code: 'DELIVERY_FEE_NEGATIVE', message: 'Ongkir tidak boleh negatif.' }] : []

  const amount = toRupiah(atLeastZero(fee))
  if (amount === 0) return { adjustment: null, issues }

  return {
    adjustment: { kind: 'DELIVERY_FEE', label: 'Ongkir', amount },
    issues,
  }
}

/**
 * VAT, through `./tax` — the rules that a regulator, not this pipeline, owns.
 *
 * Two things happen here before the tax is computed, and both matter:
 *
 *  1. The order discount is spread across the lines in proportion to what each
 *     is worth. Tax is a per-line calculation on what the customer actually
 *     paid for that line, never a slice of the grand total.
 *  2. Every discount is therefore already subtracted before a DPP is taken.
 *
 * On tax-inclusive prices the row discloses tax that is already in the total,
 * so the adjustment carries 0 and the figure rides along as informational.
 */
const taxStage: OrderStage = ({ order, items, applied }) => {
  const profile = order.taxProfile
  if (!profile) return { adjustment: null, issues: [] }

  // Positive rupiah: what the order-level discount took off, if anything.
  const orderDiscount = Math.abs(sumAdjustments(applied, 'ORDER_DISCOUNT'))
  const shares = allocateOrderDiscount(
    items.map((item) => item.subtotal),
    orderDiscount,
  )

  const totals = calculateOrderTax(
    profile,
    items.map((item, index) => ({
      id: item.id,
      // Already net of the line's own discount; the share is the order's.
      gross: item.subtotal,
      discount: shares[index],
      tax_category: item.taxCategory ?? null,
    })),
  )

  if (totals.tax_total === 0) {
    // Non-PKP, or nothing in the basket is taxed: no row at all, never "Rp 0".
    return { adjustment: null, issues: [], taxLines: totals.lines }
  }

  return {
    adjustment: {
      kind: 'TAX',
      label: taxLineLabel(totals),
      amount: profile.price_includes_tax ? 0 : totals.tax_total,
      informationalAmount: profile.price_includes_tax ? totals.tax_total : undefined,
    },
    issues: [],
    taxLines: totals.lines,
  }
}

/**
 * Cash rounding, last of all, so it lands on the figure the customer hands
 * over. `rounding_to` of 0 or 1 turns it off and no row appears.
 */
const roundingStage: OrderStage = ({ order, runningTotal }) => {
  const to = order.taxProfile?.rounding_to ?? 0
  const delta = roundTotal(runningTotal, to) - runningTotal
  if (delta === 0) return { adjustment: null, issues: [] }

  return {
    adjustment: { kind: 'ROUNDING', label: 'Pembulatan', amount: delta },
    issues: [],
  }
}

/**
 * Applied in sequence, each stage seeing the total the previous one left:
 *
 *   subtotal → order discount → tax → ongkir → rounding → grand total
 *
 * Tax runs after the discount because a DPP is only ever taken from what the
 * customer pays, and before ongkir because delivery is not part of the goods.
 * A service charge would slot in beside ongkir; the summary renders whatever
 * the pipeline produces without being edited.
 */
const ORDER_STAGES: OrderStage[] = [orderDiscountStage, taxStage, deliveryFeeStage, roundingStage]

/** Total of every adjustment of one kind, signed as the pipeline produced it. */
function sumAdjustments(adjustments: OrderAdjustment[], kind: OrderAdjustmentKind): number {
  return sumRupiah(
    adjustments
      .filter((adjustment) => adjustment.kind === kind)
      .map((adjustment) => adjustment.amount),
  )
}

/** The money half of a calculated order, for a summary that renders nothing else. */
export function totalsOf(order: CalculatedSalesOrder): SalesOrderTotals {
  return {
    itemCount: order.itemCount,
    grossTotal: order.grossTotal,
    lineDiscountTotal: order.lineDiscountTotal,
    subtotal: order.subtotal,
    orderDiscountAmount: order.orderDiscountAmount,
    deliveryFeeAmount: order.deliveryFeeAmount,
    taxTotal: order.taxTotal,
    taxableTotal: order.taxableTotal,
    roundingAdjustment: order.roundingAdjustment,
    adjustments: order.adjustments,
    grandTotal: order.grandTotal,
  }
}

/** The whole transaction: every derived number in the order comes from here. */
export function calculateSalesOrder(order: SalesOrder): CalculatedSalesOrder {
  const items = order.items.map(calculateSalesOrderItem)

  const grossTotal = sumRupiah(items.map((item) => item.gross))
  const lineDiscountTotal = sumRupiah(items.map((item) => item.discountAmount))
  const subtotal = sumRupiah(items.map((item) => item.subtotal))
  const issues: SalesOrderIssue[] = items.flatMap((item) => item.issues)

  const adjustments: OrderAdjustment[] = []
  let taxLines: TaxLineResult[] = []
  let runningTotal = subtotal

  for (const stage of ORDER_STAGES) {
    const result = stage({
      order,
      items,
      subtotal,
      runningTotal,
      applied: adjustments,
    })
    issues.push(...result.issues)
    if (result.taxLines) taxLines = result.taxLines
    if (!result.adjustment) continue
    adjustments.push(result.adjustment)
    runningTotal += result.adjustment.amount
  }

  return {
    items,
    itemCount: items.length,
    grossTotal,
    lineDiscountTotal,
    subtotal,
    orderDiscount: order.orderDiscount,
    // Discounts are negative in the pipeline; a summary wants them positive.
    orderDiscountAmount: Math.abs(sumAdjustments(adjustments, 'ORDER_DISCOUNT')),
    deliveryFeeAmount: sumAdjustments(adjustments, 'DELIVERY_FEE'),
    taxTotal: sumRupiah(taxLines.map((line) => line.tax_amount)),
    taxableTotal: sumRupiah(taxLines.map((line) => line.taxable_amount)),
    roundingAdjustment: sumAdjustments(adjustments, 'ROUNDING'),
    taxLines,
    adjustments,
    // Every stage caps its own amount, so this is a floor rather than a rule.
    grandTotal: Math.max(runningTotal, 0),
    issues,
    isValid: issues.length === 0,
  }
}
