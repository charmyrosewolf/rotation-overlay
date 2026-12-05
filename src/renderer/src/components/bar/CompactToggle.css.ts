import { style } from '@vanilla-extract/css'
import { vars } from '../../styles/theme.css'

// auto margin: in the browser's top row it sits with the pop-out on the right
export const toggle = style({
  marginLeft: 'auto',
  padding: '2px 6px',
  border: `1px solid ${vars.line}`,
  borderRadius: '6px',
  background: vars.card,
  color: vars.dim,
  fontSize: '14px',
  lineHeight: 1,
  cursor: 'pointer',
  selectors: {
    '&[aria-pressed="true"]': { color: vars.text }
  }
})
