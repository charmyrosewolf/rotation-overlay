// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { fitHeight, nextWidth } from './windowSize'

describe('fitHeight', () => {
  it('uses the content height when it fits', () => {
    expect(fitHeight(120, 760)).toBe(120)
  })

  it('caps at the max', () => {
    expect(fitHeight(900, 760)).toBe(760)
    expect(fitHeight(760, 760)).toBe(760)
  })

  it('floors at 1', () => {
    expect(fitHeight(0, 760)).toBe(1)
    expect(fitHeight(-20, 760)).toBe(1)
  })

  it('rejects values that are not finite numbers', () => {
    expect(fitHeight(NaN, 760)).toBeUndefined()
    expect(fitHeight(Infinity, 760)).toBeUndefined()
    expect(fitHeight(-Infinity, 760)).toBeUndefined()
  })
})

describe('nextWidth', () => {
  // 150 % scaling: getSize() reads 1 px over what was set
  it('keeps the known width when the live one is only 1 px off', () => {
    expect(nextWidth(300, 301)).toBe(300)
    expect(nextWidth(300, 299)).toBe(300)
  })

  it('takes the live width after the user widens the window', () => {
    expect(nextWidth(300, 340)).toBe(340)
  })

  it('takes the live width after the user narrows the window', () => {
    expect(nextWidth(300, 260)).toBe(260)
  })

  it('treats 2 px as a resize', () => {
    expect(nextWidth(300, 302)).toBe(302)
  })
})
