import { describe, expect, it } from 'bun:test'

import { formatQty, minQtyFor, QTY_DECIMALS, roundQty, stepFor } from './units'

describe('stepFor() and minQtyFor()', () => {
  it('steps discrete goods by one and weighed goods by a quarter kilo', () => {
    expect(stepFor('pcs')).toBe(1)
    expect(stepFor('kg')).toBe(0.25)
  })

  it('makes the minimum quantity the step', () => {
    expect(minQtyFor('pcs')).toBe(stepFor('pcs'))
    expect(minQtyFor('kg')).toBe(stepFor('kg'))
  })
})

describe('roundQty()', () => {
  it('settles the float dust a cashier can actually produce', () => {
    expect(0.1 + 0.2).toBe(0.30000000000000004)
    expect(roundQty(0.1 + 0.2)).toBe(0.3)
    expect(roundQty(1.1 * 3)).toBe(3.3)
    expect(roundQty(0.25 * 3)).toBe(0.75)
  })

  it('keeps three decimals — a weight is meaningful to the gram', () => {
    expect(QTY_DECIMALS).toBe(3)
    expect(roundQty(1.2345)).toBe(1.235)
    expect(roundQty(1.2344)).toBe(1.234)
    expect(roundQty(0.0005)).toBe(0.001)
    expect(roundQty(0.0004)).toBe(0)
  })

  it('leaves whole and already-settled quantities alone', () => {
    expect(roundQty(7)).toBe(7)
    expect(roundQty(0.25)).toBe(0.25)
    expect(roundQty(0)).toBe(0)
  })
})

describe('formatQty()', () => {
  it('writes pieces as whole numbers', () => {
    expect(formatQty(7, 'pcs')).toBe('7')
    expect(formatQty(1, 'pcs')).toBe('1')
    expect(formatQty(2.5, 'pcs')).toBe('3')
  })

  it('writes weights with an id-ID comma', () => {
    expect(formatQty(0.25, 'kg')).toBe('0,25')
    expect(formatQty(2.75, 'kg')).toBe('2,75')
    expect(formatQty(1.005, 'kg')).toBe('1,005')
  })

  it('does not pad a weight with trailing zeros', () => {
    expect(formatQty(1, 'kg')).toBe('1')
    expect(formatQty(1.5, 'kg')).toBe('1,5')
    expect(formatQty(1.25, 'kg')).toBe('1,25')
  })

  it('shows the dust as the settled weight, not as itself', () => {
    expect(formatQty(0.1 + 0.2, 'kg')).toBe('0,3')
  })

  it('never falls back to scientific notation', () => {
    expect(formatQty(0.0001, 'kg')).toBe('0')
    expect(formatQty(1000000, 'kg')).toBe('1000000')
  })
})
