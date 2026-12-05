import { style } from '@vanilla-extract/css'
import { vars } from '../../styles/theme.css'

// under the cards and tips, at the left
export const edit = style({ marginTop: vars.gap })

// its own panel, so it reads over whatever the game shows behind it
export const heading = style({
  margin: `0 0 ${vars.gap}`,
  padding: '3px 8px',
  borderRadius: '8px',
  background: vars.appPanel,
  textShadow: vars.appTextShadow,
  color: vars.text,
  fontSize: '13px',
  fontWeight: 600,
  overflow: 'hidden',
  whiteSpace: 'nowrap',
  textOverflow: 'ellipsis'
})
