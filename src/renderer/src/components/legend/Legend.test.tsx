import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { ChipType } from '../../data/games'
import { chip as chipStyle } from '../rotation/ActionChip.css'
import { Legend } from './Legend'

const variant = chipStyle.classNames.variants
const noop = () => {}
// the toggle button leads the row; the rest are chips
const chipsOf = (container: HTMLElement) =>
  Array.from(container.firstElementChild?.children ?? []).filter((c) => c.tagName !== 'BUTTON')
const labelsOf = (container: HTMLElement) =>
  chipsOf(container).map((c) => c.firstChild?.textContent)
// the badge, if any, is the chip's only element and comes after the label
const badgesOf = (container: HTMLElement) =>
  chipsOf(container).map((c) => (c.lastChild === c.lastElementChild ? c.lastElementChild : null))

describe('Legend', () => {
  it('lists the eight chip labels in order', () => {
    const { container } = render(<Legend game="wuwa" open onToggle={noop} />)
    expect(labelsOf(container)).toEqual([
      'Basic', 'Skill', 'Echo', 'Lib', 'Heavy', 'Forte', 'Intro/Outro', 'Move'
    ])
  })

  it('colours each label by its own type', () => {
    const { container } = render(<Legend game="wuwa" open onToggle={noop} />)
    const chips = chipsOf(container)
    const types: ChipType[] = ['basic', 'skill', 'echo', 'lib', 'heavy', 'forte', 'io', 'move']
    types.forEach((t, i) => expect(chips[i]).toHaveClass(variant.type[t]))
  })

  it('draws every chip small', () => {
    const { container } = render(<Legend game="wuwa" open onToggle={noop} />)
    const chips = chipsOf(container)
    expect(chips).toHaveLength(8)
    chips.forEach((c) => expect(c).toHaveClass(variant.small.true))
  })

  it('puts each Genshin default key right of its label', () => {
    const { container } = render(<Legend game="genshin" open onToggle={noop} />)
    expect(badgesOf(container).map((b) => b?.textContent ?? null)).toEqual([
      'LMB', 'hold LMB', 'LMB (airborne)', 'E', 'Q', null, null
    ])
  })

  it('puts each WuWa default key right of its label', () => {
    const { container } = render(<Legend game="wuwa" open onToggle={noop} />)
    expect(badgesOf(container).map((b) => b?.textContent ?? null)).toEqual([
      'LMB', 'E', 'Q', 'R', 'hold LMB', 'E', 'auto', 'Shift · Space'
    ])
  })

  it('draws no key badge on Genshin swap or move', () => {
    const { container } = render(<Legend game="genshin" open onToggle={noop} />)
    chipsOf(container).slice(5).forEach((c) => expect(c.childElementCount).toBe(0))
  })

  it('titles a WuWa chip with its full name', () => {
    const { container } = render(<Legend game="wuwa" open onToggle={noop} />)
    expect(chipsOf(container)[3]?.getAttribute('title')).toBe('Resonance Liberation')
  })

  it('lists the seven Genshin labels in order, coloured by type', () => {
    const { container } = render(<Legend game="genshin" open onToggle={noop} />)
    const chips = chipsOf(container)
    expect(labelsOf(container)).toEqual([
      'Normal', 'Charged', 'Plunge', 'Skill', 'Burst', 'Swap', 'Move'
    ])
    const types: ChipType[] = ['normal', 'charged', 'plunge', 'skill', 'burst', 'swap', 'move']
    types.forEach((t, i) => expect(chips[i]).toHaveClass(variant.type[t]))
  })

  it('gives each Genshin chip its hover title', () => {
    const { container } = render(<Legend game="genshin" open onToggle={noop} />)
    expect(chipsOf(container).map((c) => c.getAttribute('title'))).toEqual([
      'Normal Attack',
      'Charged Attack',
      'Plunging Attack',
      'Elemental Skill',
      'Elemental Burst',
      'Swap character',
      'Dash / Jump / Drift'
    ])
  })

  it('shows no WuWa label in a Genshin legend', () => {
    const { container } = render(<Legend game="genshin" open onToggle={noop} />)
    const labels = labelsOf(container)
    expect(labels).toHaveLength(7)
    for (const wuwaOnly of ['Lib', 'Echo', 'Intro/Outro']) expect(labels).not.toContain(wuwaOnly)
  })

  it('renders an empty legend for a game with no registry entry', () => {
    const { container } = render(<Legend game="hsr" open onToggle={noop} />)
    expect(chipsOf(container)).toHaveLength(0)
  })
})

describe('Legend toggle', () => {
  const toggle = () => screen.getByRole('button')

  it('open: reads Keys ▾, offers to hide, and is followed by the chips in the same row', () => {
    const { container } = render(<Legend game="wuwa" open onToggle={noop} />)
    expect(toggle()).toHaveTextContent('Keys ▾')
    expect(toggle()).toHaveAttribute('title', 'hide the key legend')
    expect(toggle()).toHaveAttribute('aria-expanded', 'true')
    expect(container.firstElementChild?.firstElementChild).toBe(toggle())
    expect(chipsOf(container)).toHaveLength(8)
  })

  it('closed: reads Keys ▸, offers to show, and renders no chips', () => {
    const { container } = render(<Legend game="wuwa" open={false} onToggle={noop} />)
    expect(toggle()).toHaveTextContent('Keys ▸')
    expect(toggle()).toHaveAttribute('title', 'show the key legend')
    expect(toggle()).toHaveAttribute('aria-expanded', 'false')
    expect(chipsOf(container)).toHaveLength(0)
    expect(screen.queryByText('Basic')).not.toBeInTheDocument()
  })

  it('calls onToggle once per click', async () => {
    const onToggle = vi.fn()
    render(<Legend game="wuwa" open onToggle={onToggle} />)
    await userEvent.click(toggle())
    expect(onToggle).toHaveBeenCalledOnce()
  })
})
