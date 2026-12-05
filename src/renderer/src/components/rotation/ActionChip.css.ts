import { style, type StyleRule } from '@vanilla-extract/css'
import { recipe } from '@vanilla-extract/recipes'
import type { ChipType } from '../../data/games'
import { vars } from '../../styles/theme.css'

// chips whose label is dark ink; the rest take the light text colour, except the quiet swap
export const inkChips: readonly ChipType[] = ['lib', 'burst', 'charged', 'heavy', 'io']

// satisfies: a chip type added to a game fails typecheck here until it gets a colour.
const fill = (t: ChipType): StyleRule => ({
  background: vars.chip[t],
  ...(inkChips.includes(t) && { color: vars.chipInk })
})

const type = {
  basic: fill('basic'),
  skill: fill('skill'),
  echo: fill('echo'),
  lib: fill('lib'),
  heavy: fill('heavy'),
  forte: fill('forte'),
  io: fill('io'),
  move: fill('move'),
  normal: fill('normal'),
  charged: fill('charged'),
  plunge: fill('plunge'),
  burst: fill('burst'),
  // quiet: an outline on the card, not a fill
  swap: {
    background: vars.card,
    color: vars.chip.swap,
    boxShadow: `inset 0 0 0 1px ${vars.chip.swap}`
  }
} satisfies Record<ChipType, StyleRule>

export const chip = recipe({
  base: {
    padding: '1px 6px',
    borderRadius: 4,
    fontWeight: 600,
    fontSize: 13,
    whiteSpace: 'nowrap'
  },
  variants: {
    type,
    small: { true: { fontWeight: 500, fontSize: 11 } }
  }
})

export const key = style({
  marginLeft: 5,
  padding: '0 4px',
  borderRadius: 3,
  background: vars.badgeBg,
  color: vars.badgeInk,
  font: '600 11px/1.4 ui-monospace, Consolas, monospace'
})