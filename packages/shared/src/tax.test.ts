import { describe, expect, it } from 'bun:test'

import { percentOf, toRupiah } from './money'
import {
  allocateOrderDiscount,
  calculateLineTax,
  calculateOrderTax,
  roundTotal,
  showTaxLine,
  type TaxCategory,
  type TaxProfile,
  taxLineLabel,
  toOrderItemTaxSnapshot,
} from './tax'

/** A plain 12% good: the whole price is taxable. */
const PPN12: TaxCategory = {
  id: 'tc-ppn-12',
  name: 'PPN 12%',
  rate: 0.12,
  dpp_multiplier: 1,
}

/** The current scheme: 12% on 11/12 of the base, an effective 11%. */
const PPN12_DPP: TaxCategory = {
  id: 'tc-ppn-12-dpp-11-12',
  name: 'PPN 12% (DPP 11/12)',
  rate: 0.12,
  dpp_multiplier: 11 / 12,
}

const ZERO_RATED: TaxCategory = {
  id: 'tc-zero',
  name: 'PPN 0%',
  rate: 0,
  dpp_multiplier: 1,
}

const EXCLUSIVE: TaxProfile = {
  collects_vat: true,
  price_includes_tax: false,
  rounding_to: 0,
}
const INCLUSIVE: TaxProfile = {
  collects_vat: true,
  price_includes_tax: true,
  rounding_to: 0,
}
const NON_PKP: TaxProfile = {
  collects_vat: false,
  price_includes_tax: true,
  rounding_to: 0,
}

const line = (gross: number, discount = 0, tax_category: TaxCategory | null = null) => ({
  id: 'l1',
  gross,
  discount,
  tax_category,
})

describe('calculateLineTax() — nothing is taxed', () => {
  it('zeroes every tax figure for a non-PKP outlet', () => {
    const result = calculateLineTax(NON_PKP, line(11200, 0, PPN12))

    expect(result.tax_rate).toBe(0)
    expect(result.dpp_multiplier).toBe(0)
    expect(result.taxable_amount).toBe(0)
    expect(result.tax_amount).toBe(0)
    // The customer still pays the price on the shelf.
    expect(result.line_total).toBe(11200)
  })

  it('still records which category the line carried, for the audit trail', () => {
    expect(calculateLineTax(NON_PKP, line(11200, 0, PPN12)).tax_category_id).toBe(PPN12.id)
  })

  it('leaves an untaxed line untaxed — null is not a zero rate', () => {
    const untaxed = calculateLineTax(EXCLUSIVE, line(10000, 0, null))

    expect(untaxed.tax_category_id).toBeNull()
    expect(untaxed.tax_amount).toBe(0)
    expect(untaxed.taxable_amount).toBe(0)
    expect(untaxed.line_total).toBe(10000)
  })

  it('treats a missing category the same as an explicit null', () => {
    const missing = calculateLineTax(EXCLUSIVE, { id: 'l1', gross: 10000, discount: 0 })
    expect(missing).toEqual(calculateLineTax(EXCLUSIVE, line(10000, 0, null)))
  })

  it('taxes a zero-rated line at zero but records the category', () => {
    const zero = calculateLineTax(EXCLUSIVE, line(10000, 0, ZERO_RATED))

    expect(zero.tax_category_id).toBe(ZERO_RATED.id)
    expect(zero.taxable_amount).toBe(10000)
    expect(zero.tax_amount).toBe(0)
    expect(zero.line_total).toBe(10000)
  })
})

describe('calculateLineTax() — tax on top of the price', () => {
  it('adds the rate to the base', () => {
    const result = calculateLineTax(EXCLUSIVE, line(10000, 0, PPN12))

    expect(result.taxable_amount).toBe(10000)
    expect(result.tax_amount).toBe(1200)
    expect(result.line_total).toBe(11200)
  })

  it('taxes only 11/12 of the base under the DPP scheme', () => {
    const result = calculateLineTax(EXCLUSIVE, line(10000, 0, PPN12_DPP))

    // 10000 x 11/12 = 9166.66…, and 12% of that is exactly 1100 — an
    // effective 11%. A float would not land on the round figure.
    expect(result.taxable_amount).toBe(9167)
    expect(result.tax_amount).toBe(1100)
    expect(result.line_total).toBe(11100)
  })

  it('freezes the rate and multiplier that were applied', () => {
    const result = calculateLineTax(EXCLUSIVE, line(10000, 0, PPN12_DPP))

    expect(result.tax_rate).toBe(0.12)
    expect(result.dpp_multiplier).toBe(11 / 12)
  })
})

describe('calculateLineTax() — tax already inside the price', () => {
  it('extracts the tax without moving the total', () => {
    const result = calculateLineTax(INCLUSIVE, line(11200, 0, PPN12))

    expect(result.taxable_amount).toBe(10000)
    expect(result.tax_amount).toBe(1200)
    // The number the customer was quoted does not change.
    expect(result.line_total).toBe(11200)
  })

  it('never moves the total, whatever the category', () => {
    for (const category of [PPN12, PPN12_DPP, ZERO_RATED]) {
      expect(calculateLineTax(INCLUSIVE, line(11100, 0, category)).line_total).toBe(11100)
    }
  })
})

describe('calculateLineTax() — the discount comes off first', () => {
  it('never taxes money the customer did not pay', () => {
    const discounted = calculateLineTax(EXCLUSIVE, line(12000, 2000, PPN12))
    const equivalent = calculateLineTax(EXCLUSIVE, line(10000, 0, PPN12))

    expect(discounted.taxable_amount).toBe(equivalent.taxable_amount)
    expect(discounted.tax_amount).toBe(equivalent.tax_amount)
  })

  it('floors the base at zero when the discount exceeds the line', () => {
    const result = calculateLineTax(EXCLUSIVE, line(5000, 8000, PPN12))

    expect(result.taxable_amount).toBe(0)
    expect(result.tax_amount).toBe(0)
    expect(result.line_total).toBe(0)
  })
})

/**
 * Whether the shelf price includes the tax is a presentation choice, not a
 * different tax. The same transaction has to produce the same DPP and the same
 * PPN either way — and the regression these tests exist for is the inclusive
 * branch skipping `dpp_multiplier`, which quietly collected 12% under a scheme
 * written to collect 11%.
 */
describe('inclusive and exclusive VAT describe the same transaction', () => {
  it('round-trips when the whole price is taxable', () => {
    const exclusive = calculateLineTax(EXCLUSIVE, line(10000, 0, PPN12))
    const inclusive = calculateLineTax(INCLUSIVE, line(exclusive.line_total, 0, PPN12))

    expect(inclusive.taxable_amount).toBe(exclusive.taxable_amount)
    expect(inclusive.tax_amount).toBe(exclusive.tax_amount)
  })

  it('round-trips under the DPP scheme too', () => {
    const exclusive = calculateLineTax(EXCLUSIVE, line(10000, 0, PPN12_DPP))
    const inclusive = calculateLineTax(INCLUSIVE, line(exclusive.line_total, 0, PPN12_DPP))

    expect(exclusive.line_total).toBe(11100)
    expect(inclusive.taxable_amount).toBe(exclusive.taxable_amount)
    expect(inclusive.tax_amount).toBe(exclusive.tax_amount)
  })

  it('takes the DPP off an inclusive price, not the harga jual', () => {
    const inclusive = calculateLineTax(INCLUSIVE, line(11100, 0, PPN12_DPP))

    // 11100 / 1.11 = 10000 harga jual, x 11/12 = 9166.67 DPP, x 12% = 1100.
    expect(inclusive.taxable_amount).toBe(9167)
    expect(inclusive.tax_amount).toBe(1100)
  })

  it('collects the effective 11% the DPP scheme exists for', () => {
    const hargaJual = 10000
    const inclusive = calculateLineTax(INCLUSIVE, line(11100, 0, PPN12_DPP))

    expect(inclusive.tax_amount).toBe(toRupiah(percentOf(hargaJual, 11)))
    // The figures reconcile: harga jual + PPN is what the customer hands over.
    expect(hargaJual + inclusive.tax_amount).toBe(inclusive.line_total)
  })

  /**
   * Across every price a shelf could carry, the PPN has to come out identical —
   * that is the figure that is collected and remitted.
   *
   * The DPP is allowed one rupiah of slack, and cannot be held tighter: an
   * inclusive line only knows its total, and that total was quantised to whole
   * rupiah, so the harga jual behind it is not always recoverable exactly. At
   * `dpp_multiplier = 1` the recovery is exact and the slack is never used;
   * under the 11/12 scheme about a fifth of prices land a rupiah apart.
   */
  it('reports the same PPN from either side, at every price a shelf could carry', () => {
    for (const category of [PPN12, PPN12_DPP, ZERO_RATED]) {
      for (let hargaJual = 100; hargaJual <= 200000; hargaJual += 7) {
        const exclusive = calculateLineTax(EXCLUSIVE, line(hargaJual, 0, category))
        const inclusive = calculateLineTax(INCLUSIVE, line(exclusive.line_total, 0, category))
        const dpp = Math.abs(inclusive.taxable_amount - exclusive.taxable_amount)

        if (inclusive.tax_amount !== exclusive.tax_amount || dpp > 1) {
          throw new Error(
            `${category.name} at ${hargaJual}: exclusive DPP ${exclusive.taxable_amount}/PPN ${exclusive.tax_amount}, inclusive DPP ${inclusive.taxable_amount}/PPN ${inclusive.tax_amount}`,
          )
        }
      }
    }
  })

  it('recovers the harga jual exactly when the whole price is taxable', () => {
    for (let hargaJual = 100; hargaJual <= 200000; hargaJual += 7) {
      const exclusive = calculateLineTax(EXCLUSIVE, line(hargaJual, 0, PPN12))
      const inclusive = calculateLineTax(INCLUSIVE, line(exclusive.line_total, 0, PPN12))

      if (inclusive.taxable_amount !== hargaJual) {
        throw new Error(`${hargaJual} came back as ${inclusive.taxable_amount}`)
      }
    }
  })
})

describe('roundTotal()', () => {
  it("rounds to the profile's multiple", () => {
    expect(roundTotal(21247, 100)).toBe(21200)
    expect(roundTotal(21250, 100)).toBe(21300)
  })

  it('is off at 0 and 1', () => {
    expect(roundTotal(21247, 0)).toBe(21247)
    expect(roundTotal(21247, 1)).toBe(21247)
  })
})

describe('calculateOrderTax()', () => {
  const lines = [
    { id: 'a', gross: 10000, discount: 0, tax_category: PPN12 },
    { id: 'b', gross: 10000, discount: 0, tax_category: null },
  ]

  it('handles an empty order', () => {
    const totals = calculateOrderTax(EXCLUSIVE, [])

    expect(totals.lines).toEqual([])
    expect(totals.tax_total).toBe(0)
    expect(totals.taxable_total).toBe(0)
    expect(totals.grand_total).toBe(0)
  })

  it('aggregates the lines', () => {
    const totals = calculateOrderTax(EXCLUSIVE, lines)

    expect(totals.lines).toHaveLength(2)
    expect(totals.taxable_total).toBe(10000)
    expect(totals.tax_total).toBe(1200)
    expect(totals.total_before_rounding).toBe(21200)
    expect(totals.subtotal_before_tax).toBe(20000)
  })

  it('applies cash rounding to the grand total only', () => {
    const odd = [{ id: 'a', gross: 21247, discount: 0, tax_category: null }]
    const totals = calculateOrderTax({ ...EXCLUSIVE, rounding_to: 100 }, odd)

    expect(totals.total_before_rounding).toBe(21247)
    expect(totals.rounding_adjustment).toBe(-47)
    expect(totals.grand_total).toBe(21200)
    expect(totals.grand_total % 100).toBe(0)
  })

  it('leaves the total alone when rounding is off', () => {
    const totals = calculateOrderTax(EXCLUSIVE, lines)

    expect(totals.rounding_adjustment).toBe(0)
    expect(totals.grand_total).toBe(totals.total_before_rounding)
  })

  it('carries the profile through so the UI never re-reads it', () => {
    expect(calculateOrderTax(INCLUSIVE, lines).price_includes_tax).toBe(true)
    expect(calculateOrderTax(EXCLUSIVE, lines).collects_vat).toBe(true)
    expect(calculateOrderTax(NON_PKP, lines).collects_vat).toBe(false)
  })

  it('reports every figure as a whole rupiah', () => {
    const totals = calculateOrderTax({ ...INCLUSIVE, rounding_to: 100 }, [
      { id: 'a', gross: 19263, discount: 1562, tax_category: PPN12_DPP },
      { id: 'b', gross: 2.75 * 14500, discount: 0, tax_category: null },
    ])

    const figures = [
      totals.taxable_total,
      totals.tax_total,
      totals.total_before_rounding,
      totals.rounding_adjustment,
      totals.grand_total,
      totals.subtotal_before_tax,
      ...totals.lines.flatMap((l) => [l.taxable_amount, l.tax_amount, l.line_total]),
    ]

    expect(figures.every(Number.isInteger)).toBe(true)
  })
})

describe('allocateOrderDiscount()', () => {
  it('gives nothing away when there is nothing to give', () => {
    expect(allocateOrderDiscount([1000, 2000], 0)).toEqual([0, 0])
    expect(allocateOrderDiscount([1000, 2000], -500)).toEqual([0, 0])
    expect(allocateOrderDiscount([], 500)).toEqual([])
    expect(allocateOrderDiscount([0, 0], 500)).toEqual([0, 0])
  })

  it('gives the whole discount to a single line', () => {
    expect(allocateOrderDiscount([10000], 2500)).toEqual([2500])
  })

  it('splits evenly between equal lines', () => {
    expect(allocateOrderDiscount([5000, 5000], 1000)).toEqual([500, 500])
  })

  it('splits in proportion to what each line is worth', () => {
    expect(allocateOrderDiscount([30000, 10000], 4000)).toEqual([3000, 1000])
  })

  it('gives the odd rupiah to the largest fractional share', () => {
    // 1000/3000 of 100 is 33.33 each; the remainder is one rupiah, not three.
    const shares = allocateOrderDiscount([1000, 1000, 1000], 100)

    expect(shares.reduce((sum, share) => sum + share, 0)).toBe(100)
    expect(shares.filter((share) => share === 34)).toHaveLength(1)
    expect(shares.filter((share) => share === 33)).toHaveLength(2)
  })

  it('never gives away more than the lines are worth', () => {
    const shares = allocateOrderDiscount([1000, 2000], 999999)

    expect(shares.reduce((sum, share) => sum + share, 0)).toBe(3000)
    expect(shares).toEqual([1000, 2000])
  })

  it('never takes more off a line than the line holds', () => {
    const nets = [1, 1, 100000]
    const shares = allocateOrderDiscount(nets, 50000)

    for (const [index, share] of shares.entries()) {
      expect(share).toBeLessThanOrEqual(nets[index])
      expect(share).toBeGreaterThanOrEqual(0)
    }
  })

  /**
   * The invariant the whole allocation exists for: rounding must not create or
   * destroy a rupiah, or the tax base stops matching what was actually charged.
   * Seeded so a failure is reproducible rather than a story about one CI run.
   */
  it('allocates exactly, across 20.000 generated orders', () => {
    let seed = 0x5eed
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0
      return seed / 0x100000000
    }

    for (let trial = 0; trial < 20000; trial++) {
      const count = 1 + Math.floor(random() * 8)
      const nets = Array.from({ length: count }, () => 1 + Math.floor(random() * 200000))
      const total = nets.reduce((sum, net) => sum + net, 0)
      const discount = Math.floor(random() * total)

      const shares = allocateOrderDiscount(nets, discount)
      const allocated = shares.reduce((sum, share) => sum + share, 0)

      if (allocated !== discount || shares.some((share, i) => share < 0 || share > nets[i])) {
        throw new Error(
          `nets=[${nets}] discount=${discount} shares=[${shares}] allocated=${allocated}`,
        )
      }
    }
  })
})

describe('showTaxLine() and taxLineLabel()', () => {
  const lines = [{ id: 'a', gross: 10000, discount: 0, tax_category: PPN12 }]

  it('shows nothing at all for a non-PKP outlet', () => {
    expect(showTaxLine(calculateOrderTax(NON_PKP, lines))).toBe(false)
  })

  it('shows nothing when no line in the basket is taxed', () => {
    const untaxed = [{ id: 'a', gross: 10000, discount: 0, tax_category: null }]
    expect(showTaxLine(calculateOrderTax(EXCLUSIVE, untaxed))).toBe(false)
  })

  it('shows the row once there is tax', () => {
    expect(showTaxLine(calculateOrderTax(EXCLUSIVE, lines))).toBe(true)
  })

  it('says so when the tax is already in the price', () => {
    expect(taxLineLabel(calculateOrderTax(INCLUSIVE, lines))).toBe('PPN (termasuk)')
    expect(taxLineLabel(calculateOrderTax(EXCLUSIVE, lines))).toBe('PPN')
  })
})

describe('toOrderItemTaxSnapshot()', () => {
  it('returns exactly the columns order_items freezes', () => {
    const result = calculateLineTax(EXCLUSIVE, line(10000, 0, PPN12_DPP))
    const snapshot = toOrderItemTaxSnapshot(result)

    expect(Object.keys(snapshot).sort()).toEqual([
      'dpp_multiplier',
      'tax_amount',
      'tax_category_id',
      'tax_rate',
      'taxable_amount',
    ])
    expect(snapshot).toEqual({
      tax_category_id: PPN12_DPP.id,
      tax_rate: 0.12,
      dpp_multiplier: 11 / 12,
      taxable_amount: 9167,
      tax_amount: 1100,
    })
  })
})
