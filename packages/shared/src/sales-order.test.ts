import { describe, expect, it } from 'bun:test'

import {
  calculateSalesOrder,
  calculateSalesOrderItem,
  DISCOUNT_TYPES,
  describeDiscount,
  type OrderAdjustmentKind,
  requestedDiscountAmount,
  type SalesOrder,
  type SalesOrderIssueCode,
  type SalesOrderItem,
  totalsOf,
} from './sales-order'
import type { TaxCategory, TaxProfile } from './tax'

const PPN12: TaxCategory = {
  id: 'tc-ppn-12',
  name: 'PPN 12%',
  rate: 0.12,
  dpp_multiplier: 1,
}

const PPN12_DPP: TaxCategory = {
  id: 'tc-ppn-12-dpp-11-12',
  name: 'PPN 12% (DPP 11/12)',
  rate: 0.12,
  dpp_multiplier: 11 / 12,
}

const INCLUSIVE: TaxProfile = {
  collects_vat: true,
  price_includes_tax: true,
  rounding_to: 100,
}
const EXCLUSIVE: TaxProfile = {
  collects_vat: true,
  price_includes_tax: false,
  rounding_to: 0,
}
const NON_PKP: TaxProfile = {
  collects_vat: false,
  price_includes_tax: true,
  rounding_to: 0,
}

function item(overrides: Partial<SalesOrderItem> = {}): SalesOrderItem {
  return {
    id: 'l1',
    productId: 'p1',
    productName: 'Indomie Goreng',
    unit: 'pcs',
    qty: 1,
    unitPrice: 3500,
    ...overrides,
  }
}

const codes = (issues: { code: SalesOrderIssueCode }[]) => issues.map((issue) => issue.code)
const kinds = (adjustments: { kind: OrderAdjustmentKind }[]) => adjustments.map((a) => a.kind)
const adjustment = (order: ReturnType<typeof calculateSalesOrder>, kind: OrderAdjustmentKind) =>
  order.adjustments.find((entry) => entry.kind === kind)

describe('DISCOUNT_TYPES', () => {
  it('is exactly the two kinds a cashier can enter', () => {
    expect(DISCOUNT_TYPES).toEqual(['FIXED', 'PERCENTAGE'])
  })
})

describe('requestedDiscountAmount()', () => {
  it('takes a fixed amount at face value', () => {
    expect(requestedDiscountAmount({ type: 'FIXED', value: 5000 }, 20000)).toBe(5000)
  })

  it('takes a percentage of the base', () => {
    expect(requestedDiscountAmount({ type: 'PERCENTAGE', value: 15 }, 24500)).toBe(3675)
    expect(requestedDiscountAmount({ type: 'PERCENTAGE', value: 0 }, 24500)).toBe(0)
    expect(requestedDiscountAmount({ type: 'PERCENTAGE', value: 100 }, 24500)).toBe(24500)
  })

  it('reports what was asked for, uncapped, so validation can see it', () => {
    expect(requestedDiscountAmount({ type: 'FIXED', value: 50000 }, 10000)).toBe(50000)
    expect(requestedDiscountAmount({ type: 'PERCENTAGE', value: 150 }, 10000)).toBe(15000)
  })

  it('lands on the right rupiah where a float would not', () => {
    // 7500 x 33.3% is exactly 2497.5; the float says 2497.4999999999995.
    expect(requestedDiscountAmount({ type: 'PERCENTAGE', value: 33.3 }, 7500)).toBe(2498)
    expect(Math.round((7500 * 33.3) / 100)).toBe(2497)
  })
})

describe('describeDiscount()', () => {
  it('writes a percentage as typed and an amount as rupiah', () => {
    expect(describeDiscount({ type: 'PERCENTAGE', value: 15 })).toBe('15%')
    expect(describeDiscount({ type: 'PERCENTAGE', value: 7.5 })).toBe('7.5%')
    expect(describeDiscount({ type: 'FIXED', value: 5000 })).toBe('Rp5.000')
  })
})

describe('calculateSalesOrderItem()', () => {
  it('prices a plain line', () => {
    const line = calculateSalesOrderItem(item({ qty: 7, unitPrice: 3500 }))

    expect(line.gross).toBe(24500)
    expect(line.discountAmount).toBe(0)
    expect(line.subtotal).toBe(24500)
    expect(line.issues).toEqual([])
  })

  it('prices a weighed line to the rupiah', () => {
    const line = calculateSalesOrderItem(item({ unit: 'kg', qty: 2.75, unitPrice: 14500 }))
    expect(line.gross).toBe(39875)
  })

  it('does not lose the rupiah a float rounds away', () => {
    // 283 gram at Rp12.500/kg is exactly Rp3.537,50, so the line is Rp3.538.
    // In binary the product lands on 3537.4999999999995 and rounds down.
    expect(0.283 * 12500).toBe(3537.4999999999995)
    expect(Math.round(0.283 * 12500)).toBe(3537)

    const line = calculateSalesOrderItem(item({ unit: 'kg', qty: 0.283, unitPrice: 12500 }))
    expect(line.gross).toBe(3538)
  })

  it('applies a line discount to that line only', () => {
    const line = calculateSalesOrderItem(
      item({ qty: 7, unitPrice: 3500, discount: { type: 'PERCENTAGE', value: 15 } }),
    )

    expect(line.gross).toBe(24500)
    expect(line.discountAmount).toBe(3675)
    expect(line.subtotal).toBe(20825)
  })

  it('carries the snapshotted fields through untouched', () => {
    const source = item({ productName: 'Kopi Kapal Api', taxCategory: PPN12 })
    const line = calculateSalesOrderItem(source)

    expect(line.id).toBe(source.id)
    expect(line.productId).toBe(source.productId)
    expect(line.productName).toBe('Kopi Kapal Api')
    expect(line.taxCategory).toBe(PPN12)
  })

  describe('caps', () => {
    it('never lets a discount take a line below zero', () => {
      const line = calculateSalesOrderItem(
        item({ unitPrice: 10000, discount: { type: 'FIXED', value: 15000 } }),
      )

      expect(line.discountAmount).toBe(10000)
      expect(line.subtotal).toBe(0)
    })

    it('never lets a negative discount add money back', () => {
      const line = calculateSalesOrderItem(
        item({ unitPrice: 10000, discount: { type: 'FIXED', value: -5000 } }),
      )

      expect(line.discountAmount).toBe(0)
      expect(line.subtotal).toBe(10000)
    })
  })

  describe('validation', () => {
    it("rejects a quantity below the unit's minimum", () => {
      expect(codes(calculateSalesOrderItem(item({ qty: 0 })).issues)).toContain('QTY_BELOW_MINIMUM')
      expect(codes(calculateSalesOrderItem(item({ qty: 0.5 })).issues)).toContain(
        'QTY_BELOW_MINIMUM',
      )
      expect(codes(calculateSalesOrderItem(item({ unit: 'kg', qty: 0.1 })).issues)).toContain(
        'QTY_BELOW_MINIMUM',
      )
    })

    it('accepts a quantity exactly at the minimum', () => {
      expect(calculateSalesOrderItem(item({ unit: 'kg', qty: 0.25 })).issues).toEqual([])
      expect(calculateSalesOrderItem(item({ unit: 'pcs', qty: 1 })).issues).toEqual([])
    })

    it('rejects a negative price', () => {
      expect(codes(calculateSalesOrderItem(item({ unitPrice: -100 })).issues)).toContain(
        'PRICE_NEGATIVE',
      )
    })

    it('rejects a percentage outside 0–100', () => {
      const over = calculateSalesOrderItem(item({ discount: { type: 'PERCENTAGE', value: 150 } }))
      const under = calculateSalesOrderItem(item({ discount: { type: 'PERCENTAGE', value: -10 } }))

      expect(codes(over.issues)).toContain('DISCOUNT_PERCENT_OUT_OF_RANGE')
      expect(codes(under.issues)).toContain('DISCOUNT_PERCENT_OUT_OF_RANGE')
    })

    it('rejects a negative fixed discount', () => {
      const line = calculateSalesOrderItem(item({ discount: { type: 'FIXED', value: -1 } }))
      expect(codes(line.issues)).toContain('DISCOUNT_NEGATIVE')
    })

    it('reports a discount larger than the line rather than swallowing it', () => {
      const line = calculateSalesOrderItem(
        item({ unitPrice: 10000, discount: { type: 'FIXED', value: 15000 } }),
      )

      expect(codes(line.issues)).toContain('DISCOUNT_EXCEEDS_SUBTOTAL')
      // Reported and capped, both.
      expect(line.discountAmount).toBe(10000)
    })

    it('names the offending row on every line-level issue', () => {
      const line = calculateSalesOrderItem(item({ id: 'l-42', qty: 0, unitPrice: -1 }))

      expect(line.issues).toHaveLength(2)
      for (const issue of line.issues) {
        expect(issue.itemId).toBe('l-42')
        expect(issue.message.length).toBeGreaterThan(0)
      }
    })
  })
})

describe('calculateSalesOrder() — an empty order', () => {
  it('is zero everywhere and valid', () => {
    const order = calculateSalesOrder({ items: [] })

    expect(order.itemCount).toBe(0)
    expect(order.grossTotal).toBe(0)
    expect(order.subtotal).toBe(0)
    expect(order.grandTotal).toBe(0)
    expect(order.adjustments).toEqual([])
    expect(order.issues).toEqual([])
    expect(order.isValid).toBe(true)
  })
})

describe('calculateSalesOrder() — line totals', () => {
  const order = calculateSalesOrder({
    items: [
      item({ id: 'a', qty: 7, unitPrice: 3500, discount: { type: 'PERCENTAGE', value: 15 } }),
      item({ id: 'b', qty: 3, unitPrice: 12000 }),
    ],
  })

  it('counts the lines', () => {
    expect(order.itemCount).toBe(2)
    expect(order.items).toHaveLength(2)
  })

  it('sums gross, line discounts and subtotal consistently', () => {
    expect(order.grossTotal).toBe(24500 + 36000)
    expect(order.lineDiscountTotal).toBe(3675)
    expect(order.subtotal).toBe(order.grossTotal - order.lineDiscountTotal)
    expect(order.subtotal).toBe(56825)
  })

  it('collects every line issue into the order', () => {
    const broken = calculateSalesOrder({ items: [item({ id: 'a', qty: 0 }), item({ id: 'b' })] })

    expect(codes(broken.issues)).toEqual(['QTY_BELOW_MINIMUM'])
    expect(broken.issues[0].itemId).toBe('a')
    expect(broken.isValid).toBe(false)
  })
})

describe('calculateSalesOrder() — the order discount stage', () => {
  const items = [item({ qty: 10, unitPrice: 10000 })] // subtotal 100000

  it('takes a percentage off the subtotal', () => {
    const order = calculateSalesOrder({
      items,
      orderDiscount: { type: 'PERCENTAGE', value: 10 },
    })

    expect(order.orderDiscountAmount).toBe(10000)
    expect(adjustment(order, 'ORDER_DISCOUNT')?.amount).toBe(-10000)
    expect(order.grandTotal).toBe(90000)
  })

  it('labels a percentage discount with the percentage', () => {
    const percentage = calculateSalesOrder({
      items,
      orderDiscount: { type: 'PERCENTAGE', value: 10 },
    })
    const fixed = calculateSalesOrder({ items, orderDiscount: { type: 'FIXED', value: 10000 } })

    expect(adjustment(percentage, 'ORDER_DISCOUNT')?.label).toBe('Diskon order 10%')
    expect(adjustment(fixed, 'ORDER_DISCOUNT')?.label).toBe('Diskon order')
  })

  it('adds no row while the field is open but still empty', () => {
    const order = calculateSalesOrder({ items, orderDiscount: { type: 'FIXED', value: 0 } })

    expect(order.adjustments).toEqual([])
    expect(order.orderDiscountAmount).toBe(0)
  })

  it('never rewrites a line', () => {
    const order = calculateSalesOrder({
      items,
      orderDiscount: { type: 'PERCENTAGE', value: 10 },
    })

    expect(order.items[0].discountAmount).toBe(0)
    expect(order.items[0].subtotal).toBe(100000)
  })

  it('caps at the subtotal and says so', () => {
    const order = calculateSalesOrder({
      items,
      orderDiscount: { type: 'FIXED', value: 250000 },
    })

    expect(order.orderDiscountAmount).toBe(100000)
    expect(order.grandTotal).toBe(0)
    expect(codes(order.issues)).toContain('ORDER_DISCOUNT_EXCEEDS_SUBTOTAL')
  })

  it('rejects a percentage outside 0–100 and a negative amount', () => {
    const over = calculateSalesOrder({
      items,
      orderDiscount: { type: 'PERCENTAGE', value: 150 },
    })
    const negative = calculateSalesOrder({
      items,
      orderDiscount: { type: 'FIXED', value: -100 },
    })

    expect(codes(over.issues)).toContain('ORDER_DISCOUNT_PERCENT_OUT_OF_RANGE')
    expect(codes(negative.issues)).toContain('ORDER_DISCOUNT_NEGATIVE')
  })

  it('leaves order-level issues without an itemId', () => {
    const order = calculateSalesOrder({
      items,
      orderDiscount: { type: 'FIXED', value: -100 },
    })

    expect(order.issues.every((issue) => issue.itemId === undefined)).toBe(true)
  })
})

describe('calculateSalesOrder() — the delivery fee stage', () => {
  const items = [item({ qty: 10, unitPrice: 10000 })]

  it('adds no row for an in-store order', () => {
    expect(calculateSalesOrder({ items }).adjustments).toEqual([])
    expect(calculateSalesOrder({ items, deliveryFee: 0 }).adjustments).toEqual([])
  })

  it('adds ongkir as a charge, not a discount', () => {
    const order = calculateSalesOrder({ items, deliveryFee: 8000 })

    expect(adjustment(order, 'DELIVERY_FEE')?.amount).toBe(8000)
    expect(adjustment(order, 'DELIVERY_FEE')?.label).toBe('Ongkir')
    expect(order.deliveryFeeAmount).toBe(8000)
    expect(order.grandTotal).toBe(108000)
  })

  it('rejects a negative fee and charges nothing', () => {
    const order = calculateSalesOrder({ items, deliveryFee: -5000 })

    expect(codes(order.issues)).toContain('DELIVERY_FEE_NEGATIVE')
    expect(order.deliveryFeeAmount).toBe(0)
    expect(order.grandTotal).toBe(100000)
  })

  it('is never reduced by a percentage order discount', () => {
    const order = calculateSalesOrder({
      items,
      orderDiscount: { type: 'PERCENTAGE', value: 50 },
      deliveryFee: 8000,
    })

    // 50% comes off the goods only: 50000 + 8000, not 54000.
    expect(order.deliveryFeeAmount).toBe(8000)
    expect(order.grandTotal).toBe(58000)
  })
})

describe('calculateSalesOrder() — the tax stage', () => {
  const taxed = [item({ qty: 1, unitPrice: 10000, taxCategory: PPN12 })]

  it('does not calculate tax at all without a profile', () => {
    const order = calculateSalesOrder({ items: taxed })

    expect(order.taxLines).toEqual([])
    expect(order.taxTotal).toBe(0)
    expect(kinds(order.adjustments)).not.toContain('TAX')
  })

  it('shows no row for a non-PKP outlet — never "PPN Rp 0"', () => {
    const order = calculateSalesOrder({ items: taxed, taxProfile: NON_PKP })

    expect(order.taxTotal).toBe(0)
    expect(kinds(order.adjustments)).not.toContain('TAX')
    // The lines are still calculated, so the snapshot has its columns.
    expect(order.taxLines).toHaveLength(1)
  })

  it('shows no row when nothing in the basket is taxed', () => {
    const order = calculateSalesOrder({
      items: [item({ taxCategory: null })],
      taxProfile: EXCLUSIVE,
    })

    expect(kinds(order.adjustments)).not.toContain('TAX')
  })

  it('adds exclusive tax on top of the subtotal', () => {
    const order = calculateSalesOrder({ items: taxed, taxProfile: EXCLUSIVE })

    expect(order.taxTotal).toBe(1200)
    expect(order.taxableTotal).toBe(10000)
    expect(adjustment(order, 'TAX')?.amount).toBe(1200)
    expect(adjustment(order, 'TAX')?.informationalAmount).toBeUndefined()
    expect(adjustment(order, 'TAX')?.label).toBe('PPN')
    expect(order.grandTotal).toBe(11200)
  })

  it('discloses inclusive tax without moving the total', () => {
    const order = calculateSalesOrder({
      items: [item({ qty: 1, unitPrice: 11200, taxCategory: PPN12 })],
      taxProfile: { ...INCLUSIVE, rounding_to: 0 },
    })

    expect(adjustment(order, 'TAX')?.amount).toBe(0)
    expect(adjustment(order, 'TAX')?.informationalAmount).toBe(1200)
    expect(adjustment(order, 'TAX')?.label).toBe('PPN (termasuk)')
    expect(order.grandTotal).toBe(11200)
    expect(order.taxTotal).toBe(1200)
  })

  it('taxes what the customer paid, after the order discount', () => {
    const order = calculateSalesOrder({
      items: taxed,
      orderDiscount: { type: 'PERCENTAGE', value: 50 },
      taxProfile: EXCLUSIVE,
    })

    // DPP is 5000, not 10000: tax is never charged on a discount.
    expect(order.taxableTotal).toBe(5000)
    expect(order.taxTotal).toBe(600)
    expect(order.grandTotal).toBe(5600)
  })

  it('spreads the order discount across lines before taking a DPP', () => {
    const order = calculateSalesOrder({
      items: [
        item({ id: 'a', qty: 1, unitPrice: 30000, taxCategory: PPN12 }),
        item({ id: 'b', qty: 1, unitPrice: 10000, taxCategory: null }),
      ],
      orderDiscount: { type: 'FIXED', value: 4000 },
      taxProfile: EXCLUSIVE,
    })

    // The taxed line carries 30000/40000 of the discount: 3000.
    expect(order.taxableTotal).toBe(27000)
    expect(order.taxTotal).toBe(3240)
  })

  it('never taxes the delivery fee', () => {
    const order = calculateSalesOrder({
      items: taxed,
      deliveryFee: 8000,
      taxProfile: EXCLUSIVE,
    })

    // 12% of the goods only, not of 18000.
    expect(order.taxTotal).toBe(1200)
    expect(order.grandTotal).toBe(10000 + 1200 + 8000)
  })

  it('reports taxTotal and taxableTotal as the sum of the tax lines', () => {
    const order = calculateSalesOrder({
      items: [
        item({ id: 'a', qty: 1, unitPrice: 19263, taxCategory: PPN12_DPP }),
        item({ id: 'b', qty: 1, unitPrice: 33300, taxCategory: PPN12_DPP }),
      ],
      taxProfile: EXCLUSIVE,
    })

    expect(order.taxTotal).toBe(
      order.taxLines.reduce((sum, taxLine) => sum + taxLine.tax_amount, 0),
    )
    expect(order.taxableTotal).toBe(
      order.taxLines.reduce((sum, taxLine) => sum + taxLine.taxable_amount, 0),
    )
  })
})

describe('calculateSalesOrder() — the rounding stage', () => {
  it("lands the grand total on the profile's multiple", () => {
    const order = calculateSalesOrder({
      items: [item({ qty: 1, unitPrice: 21247 })],
      taxProfile: { collects_vat: false, price_includes_tax: false, rounding_to: 100 },
    })

    expect(order.roundingAdjustment).toBe(-47)
    expect(adjustment(order, 'ROUNDING')?.label).toBe('Pembulatan')
    expect(order.grandTotal).toBe(21200)
    expect(order.grandTotal % 100).toBe(0)
  })

  it('adds no row when rounding is off or already exact', () => {
    const off = calculateSalesOrder({
      items: [item({ qty: 1, unitPrice: 21247 })],
      taxProfile: { collects_vat: false, price_includes_tax: false, rounding_to: 0 },
    })
    const exact = calculateSalesOrder({
      items: [item({ qty: 1, unitPrice: 21200 })],
      taxProfile: { collects_vat: false, price_includes_tax: false, rounding_to: 100 },
    })

    expect(kinds(off.adjustments)).not.toContain('ROUNDING')
    expect(kinds(exact.adjustments)).not.toContain('ROUNDING')
  })

  it('rounds the figure the customer hands over, ongkir included', () => {
    const order = calculateSalesOrder({
      items: [item({ qty: 1, unitPrice: 21247 })],
      deliveryFee: 8000,
      taxProfile: { collects_vat: false, price_includes_tax: false, rounding_to: 100 },
    })

    expect(order.grandTotal).toBe(29200)
  })
})

describe('calculateSalesOrder() — stage order', () => {
  it('applies the adjustments in the documented sequence', () => {
    const order = calculateSalesOrder({
      items: [item({ qty: 1, unitPrice: 21247, taxCategory: PPN12 })],
      orderDiscount: { type: 'PERCENTAGE', value: 10 },
      deliveryFee: 8000,
      taxProfile: { collects_vat: true, price_includes_tax: false, rounding_to: 100 },
    })

    expect(kinds(order.adjustments)).toEqual(['ORDER_DISCOUNT', 'TAX', 'DELIVERY_FEE', 'ROUNDING'])
  })

  it('reaches the grand total by walking the pipeline', () => {
    const order = calculateSalesOrder({
      items: [item({ qty: 1, unitPrice: 21247, taxCategory: PPN12 })],
      orderDiscount: { type: 'PERCENTAGE', value: 10 },
      deliveryFee: 8000,
      taxProfile: { collects_vat: true, price_includes_tax: false, rounding_to: 100 },
    })

    const walked = order.adjustments.reduce((total, entry) => total + entry.amount, order.subtotal)
    expect(order.grandTotal).toBe(walked)
  })
})

describe('calculateSalesOrder() — the grand total is never negative', () => {
  it('floors at zero even when a line is priced below zero', () => {
    const order = calculateSalesOrder({ items: [item({ unitPrice: -100 })] })

    expect(order.subtotal).toBe(-100)
    expect(order.grandTotal).toBe(0)
    expect(codes(order.issues)).toContain('PRICE_NEGATIVE')
    expect(order.isValid).toBe(false)
  })
})

describe('totalsOf()', () => {
  it('is the money half and nothing else', () => {
    const order = calculateSalesOrder({
      items: [item({ qty: 1, unitPrice: 10000, taxCategory: PPN12 })],
      deliveryFee: 8000,
      taxProfile: EXCLUSIVE,
    })
    const totals = totalsOf(order)

    expect(Object.keys(totals).sort()).toEqual([
      'adjustments',
      'deliveryFeeAmount',
      'grandTotal',
      'grossTotal',
      'itemCount',
      'lineDiscountTotal',
      'orderDiscountAmount',
      'roundingAdjustment',
      'subtotal',
      'taxTotal',
      'taxableTotal',
    ])
  })

  it('reports the same figures as the order it came from', () => {
    const order = calculateSalesOrder({
      items: [item({ qty: 1, unitPrice: 10000, taxCategory: PPN12 })],
      taxProfile: EXCLUSIVE,
    })
    const totals = totalsOf(order)

    expect(totals.grandTotal).toBe(order.grandTotal)
    expect(totals.taxTotal).toBe(order.taxTotal)
    expect(totals.adjustments).toBe(order.adjustments)
  })
})

/**
 * One realistic transaction, worked through by hand, so a change to any stage
 * shows up as a specific wrong number rather than a vague failure.
 *
 *   a  2,75 kg x Rp14.500        = 39.875   (sembako, untaxed)
 *   b  7 x Rp3.500, diskon 15%   = 24.500 − 3.675 = 20.825
 *   c  3 x Rp12.000              = 36.000
 *   subtotal                     = 96.700
 *   diskon order 7,5%            = 7.252,5 → 7.253
 *   share: a 2.991, b 1.562, c 2.700         (sums to 7.253 exactly)
 *   PPN termasuk, tarif 12%, DPP nilai lain 11/12, divisor 1,11:
 *     b  harga jual (20.825 − 1.562) / 1,11 = 17.354,05
 *        DPP 17.354,05 x 11/12 = 15.907,55 → 15.908, PPN x 12% = 1.909
 *     c  harga jual (36.000 − 2.700) / 1,11 = 30.000
 *        DPP 30.000 x 11/12 = 27.500,       PPN x 12% = 3.300
 *     PPN 1.909 + 3.300 = 5.209 — an effective 11% of the harga jual, which
 *     is what the 11/12 scheme exists to collect.
 *   96.700 − 7.253 = 89.447, + ongkir 8.000  = 97.447
 *   pembulatan 100                           = 97.400
 */
describe('a full order, worked by hand', () => {
  const order: SalesOrder = {
    items: [
      {
        id: 'a',
        productId: 'p-02',
        productName: 'Beras Pandan Wangi',
        unit: 'kg',
        qty: 2.75,
        unitPrice: 14500,
        taxCategory: null,
      },
      {
        id: 'b',
        productId: 'p-07',
        productName: 'Indomie Goreng',
        unit: 'pcs',
        qty: 7,
        unitPrice: 3500,
        discount: { type: 'PERCENTAGE', value: 15 },
        taxCategory: PPN12_DPP,
      },
      {
        id: 'c',
        productId: 'p-10',
        productName: 'Kopi Kapal Api',
        unit: 'pcs',
        qty: 3,
        unitPrice: 12000,
        taxCategory: PPN12_DPP,
      },
    ],
    orderDiscount: { type: 'PERCENTAGE', value: 7.5 },
    deliveryFee: 8000,
    taxProfile: INCLUSIVE,
  }

  const result = calculateSalesOrder(order)

  it('prices each line', () => {
    expect(result.items.map((line) => line.gross)).toEqual([39875, 24500, 36000])
    expect(result.items.map((line) => line.subtotal)).toEqual([39875, 20825, 36000])
  })

  it('reaches the hand-computed totals', () => {
    expect(result.grossTotal).toBe(100375)
    expect(result.lineDiscountTotal).toBe(3675)
    expect(result.subtotal).toBe(96700)
    expect(result.orderDiscountAmount).toBe(7253)
    expect(result.taxableTotal).toBe(43408)
    expect(result.taxTotal).toBe(5209)
    expect(result.deliveryFeeAmount).toBe(8000)
    expect(result.roundingAdjustment).toBe(-47)
    expect(result.grandTotal).toBe(97400)
  })

  it('is valid and pays out in whole rupiah', () => {
    expect(result.isValid).toBe(true)
    expect(result.issues).toEqual([])
    expect(result.grandTotal % 100).toBe(0)
  })

  it('adds the tax on top once the prices exclude it', () => {
    const exclusive = calculateSalesOrder({
      ...order,
      taxProfile: { ...EXCLUSIVE, rounding_to: 100 },
    })

    // b: 19.263 x 11/12 = 17.657,75 → DPP 17.658, PPN 2.119
    // c: 33.300 x 11/12 = 30.525    → DPP 30.525, PPN 3.663
    expect(exclusive.taxTotal).toBe(5782)
    expect(exclusive.grandTotal).toBe(103200)
    expect(exclusive.grandTotal).toBeGreaterThan(result.grandTotal)
  })
})

/**
 * The property the backend depends on when it validates a payment: the same
 * input has to produce the same total, and every figure has to be a whole
 * rupiah that a column can hold.
 */
describe('invariants, over generated orders', () => {
  let seed = 0xc0ffee
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 0x100000000
  }
  const pick = <T>(options: T[]): T => options[Math.floor(random() * options.length)]

  const generate = (): SalesOrder => {
    const count = 1 + Math.floor(random() * 6)
    return {
      items: Array.from({ length: count }, (_, index) => {
        const unit = pick(['pcs', 'kg'] as const)
        return {
          id: `l${index}`,
          productId: `p${index}`,
          productName: `Item ${index}`,
          unit,
          qty: unit === 'kg' ? Math.floor(1 + random() * 40) / 4 : 1 + Math.floor(random() * 20),
          unitPrice: 500 + Math.floor(random() * 80000),
          discount:
            random() < 0.4
              ? pick([
                  { type: 'PERCENTAGE' as const, value: Math.floor(random() * 101) },
                  { type: 'FIXED' as const, value: Math.floor(random() * 20000) },
                ])
              : undefined,
          taxCategory: pick([PPN12, PPN12_DPP, null]),
        }
      }),
      orderDiscount:
        random() < 0.5
          ? pick([
              { type: 'PERCENTAGE' as const, value: Math.floor(random() * 51) },
              { type: 'FIXED' as const, value: Math.floor(random() * 30000) },
            ])
          : undefined,
      deliveryFee: random() < 0.5 ? Math.floor(random() * 30000) : undefined,
      taxProfile: pick([INCLUSIVE, EXCLUSIVE, NON_PKP, undefined]),
    }
  }

  const orders = Array.from({ length: 2000 }, generate)

  it('reports every figure as a whole rupiah', () => {
    for (const input of orders) {
      const result = calculateSalesOrder(input)
      const figures = [
        result.grossTotal,
        result.lineDiscountTotal,
        result.subtotal,
        result.orderDiscountAmount,
        result.deliveryFeeAmount,
        result.taxTotal,
        result.taxableTotal,
        result.roundingAdjustment,
        result.grandTotal,
        ...result.items.flatMap((l) => [l.gross, l.discountAmount, l.subtotal]),
        ...result.adjustments.map((a) => a.amount),
        ...result.taxLines.flatMap((l) => [l.taxable_amount, l.tax_amount, l.line_total]),
      ]

      const broken = figures.filter((figure) => !Number.isInteger(figure))
      if (broken.length > 0) {
        throw new Error(`non-integer ${broken} in ${JSON.stringify(input)}`)
      }
    }
  })

  it('keeps the subtotal equal to gross less the line discounts', () => {
    for (const input of orders) {
      const result = calculateSalesOrder(input)
      expect(result.subtotal).toBe(result.grossTotal - result.lineDiscountTotal)
    }
  })

  it('reaches the grand total by walking the adjustments', () => {
    for (const input of orders) {
      const result = calculateSalesOrder(input)
      const walked = result.adjustments.reduce((total, a) => total + a.amount, result.subtotal)
      expect(result.grandTotal).toBe(Math.max(walked, 0))
    }
  })

  it('never charges a negative total', () => {
    for (const input of orders) {
      expect(calculateSalesOrder(input).grandTotal).toBeGreaterThanOrEqual(0)
    }
  })

  it('never lets a discount exceed what it applies to', () => {
    for (const input of orders) {
      const result = calculateSalesOrder(input)
      expect(result.orderDiscountAmount).toBeLessThanOrEqual(Math.max(result.subtotal, 0))
      for (const item_ of result.items) {
        expect(item_.discountAmount).toBeLessThanOrEqual(Math.max(item_.gross, 0))
        expect(item_.discountAmount).toBeGreaterThanOrEqual(0)
      }
    }
  })

  it("is deterministic — the backend recomputes the cashier's number", () => {
    for (const input of orders) {
      expect(calculateSalesOrder(input)).toEqual(calculateSalesOrder(input))
    }
  })

  it('does not mutate the order it was given', () => {
    for (const input of orders.slice(0, 200)) {
      const before = JSON.stringify(input)
      calculateSalesOrder(input)
      expect(JSON.stringify(input)).toBe(before)
    }
  })
})
