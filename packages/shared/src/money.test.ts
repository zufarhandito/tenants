import { afterAll, describe, expect, it } from 'bun:test'
import Decimal from 'decimal.js'

import {
  atLeastZero,
  clampMoney,
  formatRupiah,
  money,
  percentOf,
  roundToMultiple,
  sum,
  sumRupiah,
  toRupiah,
  ZERO,
} from './money'

describe('money()', () => {
  it('accepts numbers, strings and Decimals alike', () => {
    expect(money(1500).toNumber()).toBe(1500)
    expect(money('1500.5').toNumber()).toBe(1500.5)
    expect(money(money(42)).toNumber()).toBe(42)
  })

  it('adds exactly where binary floats cannot', () => {
    expect(money(0.1).plus(0.2).equals(0.3)).toBe(true)
    expect(0.1 + 0.2 === 0.3).toBe(false)
  })

  it('ZERO is zero', () => {
    expect(ZERO.isZero()).toBe(true)
  })

  /**
   * The reason `money.ts` clones the constructor instead of calling
   * `Decimal.set`. If this test ever fails, some dependency has reconfigured
   * the global and every total in the app moved with it.
   */
  it('is immune to the global Decimal configuration', () => {
    Decimal.set({ precision: 3, rounding: Decimal.ROUND_DOWN })

    expect(toRupiah(2.5)).toBe(3)
    expect(percentOf(7500, 33.3).toString()).toBe('2497.5')
    expect(money(1).dividedBy(3).toDecimalPlaces(10).toString()).toBe('0.3333333333')
  })

  afterAll(() => {
    Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP })
  })
})

describe('toRupiah()', () => {
  it('quantises to whole rupiah', () => {
    expect(toRupiah(1500)).toBe(1500)
    expect(toRupiah(1500.4)).toBe(1500)
    expect(toRupiah(1500.6)).toBe(1501)
  })

  it('rounds a half away from zero, unlike Math.round', () => {
    expect(toRupiah(0.5)).toBe(1)
    expect(toRupiah(1.5)).toBe(2)
    expect(toRupiah(2.5)).toBe(3)
    expect(Math.round(2.5)).toBe(3)

    // Where they part company: Math.round takes -0.5 toward +∞.
    expect(toRupiah(-0.5)).toBe(-1)
    expect(toRupiah(-2.5)).toBe(-3)
    expect(Math.round(-2.5)).toBe(-2)
  })

  it('sees a true half that the float has nudged below one', () => {
    // 249750 / 100 is exactly 2497.5, but the float lands on 2497.4999999999995.
    expect((7500 * 33.3) / 100).toBe(2497.4999999999995)
    expect(Math.round((7500 * 33.3) / 100)).toBe(2497)
    expect(toRupiah(percentOf(7500, 33.3))).toBe(2498)
  })

  it('returns a plain integer, never a Decimal', () => {
    const value = toRupiah(1500.5)
    expect(typeof value).toBe('number')
    expect(Number.isInteger(value)).toBe(true)
  })
})

describe('sum() and sumRupiah()', () => {
  it('sums nothing to zero', () => {
    expect(sum([]).toNumber()).toBe(0)
    expect(sumRupiah([])).toBe(0)
  })

  it('sums a list without drift', () => {
    expect(sum([0.1, 0.2, 0.3]).equals(0.6)).toBe(true)
    expect(0.1 + 0.2 + 0.3 === 0.6).toBe(false)
  })

  it('quantises only at the end', () => {
    // Three lines of 0.4 rupiah are 1.2 rupiah, not three zeros.
    expect(sumRupiah([0.4, 0.4, 0.4])).toBe(1)
  })

  it('holds a hundred lines exactly', () => {
    const lines = Array.from({ length: 100 }, () => 0.01)
    expect(sum(lines).equals(1)).toBe(true)
  })
})

describe('atLeastZero()', () => {
  it('floors at zero', () => {
    expect(atLeastZero(-1).toNumber()).toBe(0)
    expect(atLeastZero(-0.0001).toNumber()).toBe(0)
  })

  it('leaves anything non-negative alone', () => {
    expect(atLeastZero(0).toNumber()).toBe(0)
    expect(atLeastZero(1500).toNumber()).toBe(1500)
  })
})

describe('clampMoney()', () => {
  it('clamps to both ends and passes the middle through', () => {
    expect(clampMoney(-5, 0, 100).toNumber()).toBe(0)
    expect(clampMoney(150, 0, 100).toNumber()).toBe(100)
    expect(clampMoney(50, 0, 100).toNumber()).toBe(50)
  })

  it('handles a zero-width range', () => {
    expect(clampMoney(50, 0, 0).toNumber()).toBe(0)
  })
})

describe('percentOf()', () => {
  it('takes a percentage of a base', () => {
    expect(percentOf(10000, 10).toNumber()).toBe(1000)
    expect(percentOf(10000, 0).toNumber()).toBe(0)
    expect(percentOf(10000, 100).toNumber()).toBe(10000)
  })

  it('is exact on fractional percentages', () => {
    expect(percentOf(96700, 7.5).toString()).toBe('7252.5')
    expect(percentOf(1500, 33.3).toString()).toBe('499.5')
  })
})

describe('roundToMultiple()', () => {
  it('rounds to the nearest multiple', () => {
    expect(roundToMultiple(97447, 100)).toBe(97400)
    expect(roundToMultiple(97450, 100)).toBe(97500)
    expect(roundToMultiple(97451, 100)).toBe(97500)
    expect(roundToMultiple(1234, 500)).toBe(1000)
    expect(roundToMultiple(1250, 500)).toBe(1500)
  })

  it('treats 0, 1 and anything non-finite as rounding turned off', () => {
    expect(roundToMultiple(97447.4, 0)).toBe(97447)
    expect(roundToMultiple(97447.6, 1)).toBe(97448)
    expect(roundToMultiple(97447.4, -100)).toBe(97447)
    expect(roundToMultiple(97447.4, Number.NaN)).toBe(97447)
    expect(roundToMultiple(97447.4, Number.POSITIVE_INFINITY)).toBe(97447)
  })

  it('rounds negatives away from zero too', () => {
    expect(roundToMultiple(-97450, 100)).toBe(-97500)
  })
})

describe('formatRupiah()', () => {
  it('groups thousands with a dot', () => {
    expect(formatRupiah(0)).toBe('Rp0')
    expect(formatRupiah(500)).toBe('Rp500')
    expect(formatRupiah(1500)).toBe('Rp1.500')
    expect(formatRupiah(62000)).toBe('Rp62.000')
    expect(formatRupiah(100375)).toBe('Rp100.375')
    expect(formatRupiah(1234567890)).toBe('Rp1.234.567.890')
  })

  it('signs negatives once, in front', () => {
    expect(formatRupiah(-1500)).toBe('-Rp1.500')
  })

  it('quantises before formatting', () => {
    expect(formatRupiah(1500.4)).toBe('Rp1.500')
    expect(formatRupiah(1500.5)).toBe('Rp1.501')
  })

  it('never falls back to scientific notation', () => {
    expect(formatRupiah(1e12)).toBe('Rp1.000.000.000.000')
    expect(formatRupiah(0.0000001)).toBe('Rp0')
  })
})
