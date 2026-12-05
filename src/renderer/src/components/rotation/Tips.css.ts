import { globalStyle, style } from '@vanilla-extract/css'
import { vars } from '../../styles/theme.css'

export const tips = style({
  listStyle: 'none',
  margin: 0,
  padding: '6px 8px',
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  borderRadius: '8px',
  background: vars.appPanel,
  textShadow: vars.appTextShadow,
  fontSize: '12px',
  color: vars.dim
})

export const tip = style({ margin: 0, padding: 0 })

globalStyle(`${tips} b`, { color: vars.text })
