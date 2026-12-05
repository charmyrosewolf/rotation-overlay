import { style } from '@vanilla-extract/css'

export const legend = style({ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 3 })

// keeps the button no taller than a chip row needs
export const toggle = style({ lineHeight: 1 })
