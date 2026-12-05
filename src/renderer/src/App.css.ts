import { globalStyle, style } from '@vanilla-extract/css'
import { vars } from './styles/theme.css'

// no rules of their own: the page background below keys off it
export const app = style({})

// browser: an opaque page with flat text
export const browser = style({
  vars: { [vars.appPanel]: vars.card, [vars.appTextShadow]: 'none' }
})

// app: the window is transparent, so the page lets the game through at --a, collapsed or not.
// html + :where puts it at (0,0,2), over the body rule in the global styles
globalStyle(`html body:where(:has(${app}))`, { background: vars.appBg })

export const top = style({
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: vars.gap,
  marginBottom: vars.gap
})

// a picker row with only the pop-out keeps it on the right, where the rotation row has it
export const end = style({ justifyContent: 'flex-end' })

export const pop = style({
  padding: '2px 6px',
  border: `1px solid ${vars.line}`,
  borderRadius: '6px',
  background: vars.card,
  color: vars.dim,
  fontSize: '11px',
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap'
})
