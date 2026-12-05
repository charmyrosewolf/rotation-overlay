import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Team } from '../../data/loadRotations'
import type { Unit, Variant } from '../../data/schema'
import { TeamView } from './TeamView'
import { tips } from './Tips.css'
import { marked } from './UnitCard.css'

const unit = (name: string): Unit => ({
  icon: '🌀',
  name,
  steps: [[{ type: 'skill', label: `${name} skill`, key: 'E' }]]
})

const standard: Variant = {
  id: 'standard',
  label: 'Standard',
  units: [unit('One'), unit('Two'), unit('Three')],
  tips: ['**a** b', 'c']
}
const practice: Variant = {
  id: 'qingxiao-practice',
  label: 'Qingxiao practice',
  units: [unit('Four'), unit('Five')],
  tips: []
}
const soloStandard: Variant = { id: 'standard', label: 'Standard', units: [unit('One')] }

const team: Team = {
  id: 'wuwa/mornye',
  game: 'wuwa',
  source: 'starter',
  label: 'Mornye',
  variants: [standard, practice]
}

const solo: Team = {
  id: 'wuwa/solo',
  game: 'wuwa',
  source: 'starter',
  label: 'Solo',
  variants: [soloStandard]
}
const onSolo = { team: solo, variant: soloStandard }

type Props = Parameters<typeof TeamView>[0]
const props = (over: Partial<Props> = {}): Props => ({
  team,
  variant: standard,
  onSelectVariant: () => {},
  ...over
})

const cards = (c: HTMLElement) => Array.from(c.querySelectorAll('section'))
const markedFlags = (c: HTMLElement) => cards(c).map((s) => s.classList.contains(marked))
const clickUnit = (name: string) =>
  userEvent.click(screen.getByRole('heading', { name: new RegExp(`🌀 ${name}$`) }))
const tipsEl = (c: HTMLElement) => c.querySelector(`.${tips}`)

describe('TeamView variants', () => {
  // one variant leaves nothing to switch between
  it('draws no variant tab for a single-variant team', () => {
    const { container } = render(<TeamView {...props(onSolo)} />)
    expect(screen.queryByRole('button', { name: 'Standard' })).not.toBeInTheDocument()
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    // the heading, then the unit cards: no tab row between them
    expect(container.firstElementChild?.firstElementChild?.tagName).toBe('H1')
    expect(container.firstElementChild?.children[1]?.tagName).toBe('SECTION')
  })

  it('draws a tab per variant and reports the clicked variant id', async () => {
    const onSelectVariant = vi.fn()
    render(<TeamView {...props({ onSelectVariant })} />)
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'Standard',
      'Qingxiao practice'
    ])
    await userEvent.click(screen.getByRole('button', { name: 'Qingxiao practice' }))
    expect(onSelectVariant).toHaveBeenCalledExactlyOnceWith('qingxiao-practice')
  })

  it("shows the active variant's units, in order", () => {
    const { container, rerender } = render(<TeamView {...props()} />)
    const names = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(names()).toEqual(['1🌀 One', '2🌀 Two', '3🌀 Three'])
    expect(cards(container)).toHaveLength(3)
    rerender(<TeamView {...props({ variant: practice })} />)
    expect(names()).toEqual(['1🌀 Four', '2🌀 Five'])
  })

  it('presses the tab of the variant it is given', () => {
    render(<TeamView {...props({ variant: practice })} />)
    expect(screen.getByRole('button', { name: 'Qingxiao practice' })).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(screen.getByRole('button', { name: 'Standard' })).toHaveAttribute(
      'aria-pressed',
      'false'
    )
  })
})

describe('TeamView tips', () => {
  it('renders the active variant tips, one per line', () => {
    const { container } = render(<TeamView {...props()} />)
    expect(Array.from(tipsEl(container)!.children, (li) => li.textContent)).toEqual(['a b', 'c'])
  })

  it('draws the tips after the last unit', () => {
    const { container } = render(<TeamView {...props()} />)
    const last = cards(container).at(-1)!
    expect(last.compareDocumentPosition(tipsEl(container)!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('renders no tips element for an empty tips array', () => {
    const { container } = render(<TeamView {...props({ variant: practice })} />)
    expect(tipsEl(container)).toBeNull()
  })

  it('renders no tips element when the variant has no tips', () => {
    const { container } = render(<TeamView {...props(onSolo)} />)
    expect(tipsEl(container)).toBeNull()
  })
})

describe('TeamView keys', () => {
  it("shows each chip's own key", () => {
    render(<TeamView {...props()} />)
    expect(screen.getAllByText('E')).toHaveLength(3)
  })
})

describe('TeamView marking', () => {
  it('marks nothing at first', () => {
    const { container } = render(<TeamView {...props()} />)
    expect(markedFlags(container)).toEqual([false, false, false])
  })

  it('marks the clicked unit and moves the mark when another is clicked', async () => {
    const { container } = render(<TeamView {...props()} />)
    await clickUnit('Two')
    expect(markedFlags(container)).toEqual([false, true, false])
    await clickUnit('Three')
    expect(markedFlags(container)).toEqual([false, false, true])
  })

  it('keeps the mark when the marked unit is clicked again', async () => {
    const { container } = render(<TeamView {...props()} />)
    await clickUnit('Two')
    await clickUnit('Two')
    expect(markedFlags(container)).toEqual([false, true, false])
  })

  it('clears the mark when the variant changes, and it stays gone on return', async () => {
    const { container, rerender } = render(<TeamView {...props()} />)
    await clickUnit('Two')
    expect(markedFlags(container)).toEqual([false, true, false])
    rerender(<TeamView {...props({ variant: practice })} />)
    expect(markedFlags(container)).toEqual([false, false])
    rerender(<TeamView {...props()} />)
    expect(markedFlags(container)).toEqual([false, false, false])
  })

  it('clears the mark when the team changes', async () => {
    const { container, rerender } = render(<TeamView {...props()} />)
    await clickUnit('Two')
    expect(markedFlags(container)).toEqual([false, true, false])
    rerender(<TeamView {...props({ team: { ...team, id: 'wuwa/other' } })} />)
    expect(markedFlags(container)).toEqual([false, false, false])
  })
})

describe('TeamView heading', () => {
  it('heads the view with the team label, in full and compact views', () => {
    for (const compact of [false, true]) {
      const { unmount } = render(<TeamView {...props({ compact })} />)
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Mornye')
      unmount()
    }
  })

  it('comes before the variant tabs and does not change with the variant', () => {
    const { rerender } = render(<TeamView {...props()} />)
    const h1 = screen.getByRole('heading', { level: 1 })
    expect(h1.compareDocumentPosition(screen.getByRole('button', { name: 'Standard' }))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    )
    rerender(<TeamView {...props({ variant: practice })} />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Mornye$/)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })
})

describe('TeamView edit button', () => {
  const edit = () => screen.queryByRole('button', { name: /Edit a copy|Show file/ })

  it('is absent without onEdit', () => {
    render(<TeamView {...props()} />)
    expect(edit()).not.toBeInTheDocument()
  })

  it('reads Edit a copy on a starter team and calls the handler once', async () => {
    const onEdit = vi.fn()
    render(<TeamView {...props({ onEdit })} />)
    expect(edit()).toHaveTextContent('✏️ Edit a copy')
    expect(edit()).toHaveAttribute('title', 'copy this rotation to your folder and show the file')
    await userEvent.click(edit()!)
    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  it('reads Show file on a user team', () => {
    render(<TeamView {...props({ onEdit: () => {}, team: { ...team, source: 'user' } })} />)
    expect(edit()).toHaveTextContent('📄 Show file')
    expect(edit()).toHaveAttribute('title', "show this rotation's file in your folder")
  })

  it('is absent in compact view', () => {
    render(<TeamView {...props({ onEdit: () => {}, compact: true })} />)
    expect(edit()).not.toBeInTheDocument()
  })
})

describe('TeamView compact', () => {
  it('hides the tips, keeps the variant tabs and the cards', () => {
    const { container } = render(<TeamView {...props({ compact: true })} />)
    expect(tipsEl(container)).toBeNull()
    expect(screen.getByRole('button', { name: 'Standard' })).toBeInTheDocument()
    expect(cards(container)).toHaveLength(3)
  })

  it('keeps the mark when density changes', async () => {
    const { container, rerender } = render(<TeamView {...props()} />)
    await clickUnit('Two')
    rerender(<TeamView {...props({ compact: true })} />)
    expect(markedFlags(container)).toEqual([false, true, false])
    rerender(<TeamView {...props()} />)
    expect(markedFlags(container)).toEqual([false, true, false])
  })
})
