import { describe, expect, it } from 'vitest'
import type { ChipType } from '../data/games'
import { inkChips } from '../components/rotation/ActionChip.css'
import { raw, vars } from './theme.css'

// the sliders and test/rootVars.ts write these by name
it('keeps the CSS names the sliders write', () => {
  expect(vars.a).toBe('var(--a)')
  expect(vars.c).toBe('var(--c)')
})

it('keeps every token at its original CSS variable name', () => {
  expect(vars.bg).toBe('var(--bg)')
  expect(vars.chip.burst).toBe('var(--burst)')
  expect(vars.chip.forte).toBe('var(--forte)')
  expect(vars.element.cryo).toBe('var(--cryo)')
  expect(vars.chipInk).toBe('var(--chip-ink)')
  expect(vars.appPanel).toBe('var(--app-panel)')
})

it('has one page background token, with no collapsed variant', () => {
  expect(vars.appBg).toBe('var(--app-bg)')
  expect(vars).not.toHaveProperty('appBgCollapsed')
  expect(raw).not.toHaveProperty('appBgCollapsed')
})

// WCAG relative luminance and contrast ratio
const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const luminance = (hex: string) => {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1)
  const [r, g, b] = [0, 2, 4].map((i) => channel(parseInt(h.slice(i, i + 2), 16) / 255))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

describe('chip label contrast', () => {
  const types = Object.keys(raw.chip) as ChipType[]

  // swap is the quiet chip: its label is its own colour on the card
  const pair = (type: ChipType) =>
    type === 'swap'
      ? { label: raw.chip.swap, bg: raw.card }
      : {
          label: inkChips.includes(type) ? raw.chipInk : raw.text,
          bg: raw.chip[type]
        }

  it.each(types)('%s label is at least 4.5:1 on its background', (type) => {
    const { label, bg } = pair(type)
    expect(contrast(label, bg)).toBeGreaterThanOrEqual(4.5)
  })
})
