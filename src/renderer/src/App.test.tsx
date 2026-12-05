import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RawFile } from '../../preload/api'
import { App } from './App'
import { collapsed } from './App.css'
import { marked } from './components/rotation/UnitCard.css'
import { installOverlay } from './test/overlay'
import { resetRootVars } from './test/rootVars'

// `skill` is a chip in both games, so one builder serves genshin/ and wuwa/
const unit = (name: string) => ({
  icon: '🌀',
  name,
  steps: [[{ type: 'skill', label: 'Skill', key: 'E' }]]
})
const variant = (id: string, label: string, unitName: string) => ({
  id,
  label,
  units: [unit(unitName)]
})
const rotation = (game: string, name: string, body: object): RawFile => ({
  file: `${game}/${name}.json`,
  text: JSON.stringify(body),
  source: 'starter'
})
const broken = (file: string): RawFile => ({ file, text: '{', source: 'starter' })

const standard = (u: string) => variant('standard', 'Standard', u)
const practice = variant('practice', 'Practice', 'B2')
const alpha = rotation('wuwa', 'alpha', { label: 'Alpha', order: 1, variants: [standard('A1')] })
const beta = rotation('wuwa', 'beta', {
  label: 'Beta',
  order: 2,
  variants: [standard('B1'), practice]
})
const gamma = rotation('wuwa', 'gamma', { label: 'Gamma', order: 3, variants: [standard('G1')] })
// shares beta's variant ids, so a variant remembered for one team and read for another shows
const delta = rotation('wuwa', 'delta', {
  label: 'Delta',
  order: 4,
  variants: [standard('D1'), variant('practice', 'Practice', 'D2')]
})
// a second game, so the game list shows and "its game's teams" can be told from the only ones
const skirk = rotation('genshin', 'skirk', { label: 'Skirk', order: 1, variants: [standard('S1')] })

// no overlay means the bundled rotations/ load, so a browser test opens one of its real files
const [bundled = ''] = Object.keys(import.meta.glob('../../../rotations/wuwa/*.json'))
const bundledTeam = bundled.replace(/^(\.\.\/)*rotations\//, '').replace(/\.json$/, '')

const stubOverlay = (files: RawFile[]) => installOverlay(() => Promise.resolve(files))

async function mountApp() {
  const { container } = render(<App />)
  await act(async () => {}) // lets list() resolve
  return container
}

const store = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value))
const variantTab = (name: string) => screen.getByRole('button', { name })
// a card is a section headed by its unit; the picker's headings are not in one
const unitNames = () => Array.from(document.querySelectorAll('section h2'), (h) => h.textContent)
const pick = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const back = () => screen.getByTitle('back to the picker')
const clickBack = () => userEvent.click(back())
const wuwaTeams = () => screen.queryByRole('heading', { name: 'Wuthering Waves' })
const gameButtons = () =>
  screen.queryAllByRole('button', { name: /Genshin Impact|Wuthering Waves/ })
const appBar = () => screen.queryByTitle('close')
const popOut = () => screen.queryByTitle('open in a small popup window')

beforeEach(() => localStorage.clear())
afterEach(() => {
  delete window.overlay
  resetRootVars()
  vi.restoreAllMocks()
})

describe('App launch', () => {
  it('opens on the stored team and variant when both still exist', async () => {
    store('lastTeam', 'wuwa/beta')
    store('variantByTeam', { 'wuwa/beta': 'practice' })
    stubOverlay([alpha, beta])
    await mountApp()
    expect(variantTab('Practice')).toHaveAttribute('aria-pressed', 'true')
    expect(unitNames()).toEqual(['1🌀 B2'])
  })

  it("opens the stored team's game's teams when the team is gone", async () => {
    store('lastTeam', 'wuwa/gone')
    stubOverlay([alpha, beta, skirk])
    await mountApp()
    expect(wuwaTeams()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Beta' })).toBeInTheDocument()
    expect(unitNames()).toEqual([])
  })

  it('falls back to the first variant when the stored one is gone', async () => {
    store('lastTeam', 'wuwa/beta')
    store('variantByTeam', { 'wuwa/beta': 'gone' })
    stubOverlay([alpha, beta])
    await mountApp()
    expect(variantTab('Standard')).toHaveAttribute('aria-pressed', 'true')
    expect(unitNames()).toEqual(['1🌀 B1'])
  })

  // the picker lists the same error, so the back button tells the two screens apart
  it("opens a stored team whose file is broken on that file's error, with no legend", async () => {
    store('lastTeam', 'wuwa/beta')
    stubOverlay([alpha, broken('wuwa/beta.json')])
    await mountApp()
    expect(screen.getByText('wuwa/beta.json')).toBeInTheDocument()
    expect(back()).toBeInTheDocument()
    expect(screen.queryByTitle('Basic Attack')).not.toBeInTheDocument()
  })

  it('ignores the old team and variant keys', async () => {
    store('team', 'wuwa/beta')
    store('variant', 'practice')
    stubOverlay([alpha, beta, skirk])
    await mountApp()
    expect(gameButtons()).toHaveLength(2)
    expect(unitNames()).toEqual([])
  })
})

describe('App navigation', () => {
  it('picking a team opens its remembered variant, else the first', async () => {
    stubOverlay([alpha, beta, delta])
    await mountApp()
    await pick('Beta')
    await userEvent.click(variantTab('Practice'))
    await clickBack()
    await pick('Delta')
    expect(variantTab('Standard')).toHaveAttribute('aria-pressed', 'true')
    expect(unitNames()).toEqual(['1🌀 D1'])
    await clickBack()
    await pick('Beta')
    expect(variantTab('Practice')).toHaveAttribute('aria-pressed', 'true')
    expect(unitNames()).toEqual(['1🌀 B2'])
  })

  it('picking Genshin then a team shows the Genshin legend', async () => {
    stubOverlay([alpha, skirk])
    await mountApp()
    await pick(/Genshin Impact/)
    await pick('Skirk')
    expect(unitNames()).toEqual(['1🌀 S1'])
    expect(screen.getByText('Burst')).toBeInTheDocument()
    expect(screen.queryByText('Lib')).not.toBeInTheDocument()
  })

  // the games step is skipped with one game, so there is nothing to go back to
  it('one game: opens on its teams, with no back', async () => {
    stubOverlay([alpha, beta])
    await mountApp()
    expect(wuwaTeams()).toBeInTheDocument()
    expect(screen.queryByTitle('back to the picker')).not.toBeInTheDocument()
  })

  it("goes back to the game's teams, and from there to the games", async () => {
    store('lastTeam', 'wuwa/beta')
    stubOverlay([alpha, beta, skirk])
    await mountApp()
    await clickBack()
    expect(wuwaTeams()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Alpha' })).toBeInTheDocument()
    await clickBack()
    expect(gameButtons()).toHaveLength(2)
  })
})

describe('App pushes', () => {
  it('shows the teams when a push removes the open team', async () => {
    const { push } = stubOverlay([alpha, beta])
    await mountApp()
    await pick('Beta')
    push([alpha, gamma])
    expect(wuwaTeams()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gamma' })).toBeInTheDocument()
    expect(unitNames()).toEqual([])
  })

  // the fall back is never stored, so one bad save does not lose the pick
  it('returns to the open team when a later push brings it back', async () => {
    const { push } = stubOverlay([alpha, beta])
    await mountApp()
    await pick('Beta')
    push([alpha, gamma])
    push([alpha, beta, gamma])
    expect(unitNames()).toEqual(['1🌀 B1'])
  })

  // gamma moves in front and practice moves down a slot, so a pick held by position drifts;
  // standard stays first, so a reset to the first variant shows too
  it('keeps the team and variant when a push keeps them', async () => {
    const { push } = stubOverlay([alpha, beta])
    await mountApp()
    await pick('Beta')
    await userEvent.click(variantTab('Practice'))
    const gammaFirst = rotation('wuwa', 'gamma', {
      label: 'Gamma',
      order: 0,
      variants: [standard('G1')]
    })
    const betaEdited = rotation('wuwa', 'beta', {
      label: 'Beta v2',
      order: 2,
      variants: [standard('B1'), variant('extra', 'Extra', 'BX'), practice]
    })
    push([gammaFirst, alpha, betaEdited])
    expect(variantTab('Extra')).toBeInTheDocument() // the edited file is the one shown
    expect(variantTab('Practice')).toHaveAttribute('aria-pressed', 'true')
    expect(unitNames()).toEqual(['1🌀 B2'])
  })
})

describe('App keys', () => {
  const card = (unit: string) =>
    screen.getByRole('heading', { name: new RegExp(`🌀 ${unit}$`) }).closest('section') as HTMLElement
  const keyed = rotation('wuwa', 'keyed', {
    label: 'Keyed',
    variants: [
      {
        id: 'standard',
        label: 'Standard',
        units: [
          {
            icon: '🌀',
            name: 'K1',
            steps: [[{ type: 'skill', label: 'Skill', key: 'E' }], [{ type: 'lib', label: 'Lib' }]]
          },
          { icon: '🌀', name: 'K2', steps: [[{ type: 'skill', label: 'Skill', key: 'hold E' }]] }
        ]
      }
    ]
  })

  it("shows the game's default keys in the legend", async () => {
    store('lastTeam', 'wuwa/keyed')
    stubOverlay([keyed])
    await mountApp()
    expect(within(screen.getByTitle('Resonance Skill')).getByText('E')).toBeInTheDocument()
    expect(within(screen.getByTitle('Resonance Liberation')).getByText('R')).toBeInTheDocument()
  })

  // the legend's E is the only one: the step that wrote E shows none
  it('shows a step key only when it differs from the default', async () => {
    store('lastTeam', 'wuwa/keyed')
    stubOverlay([keyed])
    await mountApp()
    expect(within(card('K2')).getByText('hold E')).toBeInTheDocument()
    expect(within(card('K1')).queryByText('E')).not.toBeInTheDocument()
    expect(within(card('K1')).queryByText('R')).not.toBeInTheDocument()
  })

  it('has no keys checkbox', async () => {
    store('lastTeam', 'wuwa/keyed')
    stubOverlay([keyed])
    await mountApp()
    expect(screen.queryByRole('checkbox', { name: 'keys' })).not.toBeInTheDocument()
  })
})

describe('App rotation screen', () => {
  it('shows no row of the other teams', async () => {
    store('lastTeam', 'wuwa/alpha')
    stubOverlay([alpha, beta, gamma])
    await mountApp()
    expect(unitNames()).toEqual(['1🌀 A1'])
    expect(screen.queryByRole('button', { name: 'Beta' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Gamma' })).not.toBeInTheDocument()
  })

  it("lists no other file's error", async () => {
    store('lastTeam', 'wuwa/alpha')
    stubOverlay([alpha, broken('wuwa/broken.json')])
    await mountApp()
    expect(unitNames()).toEqual(['1🌀 A1'])
    expect(screen.queryByText('wuwa/broken.json')).not.toBeInTheDocument()
  })

  it("counts a bad file on the back control and lists it in its game's teams", async () => {
    store('lastTeam', 'wuwa/alpha')
    stubOverlay([alpha, broken('wuwa/broken.json'), skirk])
    await mountApp()
    expect(back()).toHaveTextContent('⚠ 1')
    await clickBack()
    expect(wuwaTeams()).toBeInTheDocument()
    expect(screen.getByText('wuwa/broken.json')).toBeInTheDocument()
  })
})

describe('App modes', () => {
  it('in a browser: no app bar, back first in the top row, and a pop-out', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    store('lastTeam', bundledTeam)
    await mountApp()
    expect(unitNames().length).toBeGreaterThan(0)
    expect(appBar()).not.toBeInTheDocument()
    expect(popOut()?.parentElement?.firstElementChild).toBe(back())
    expect(popOut()).toHaveTextContent('⧉ pop out')
    await userEvent.click(popOut()!)
    expect(open).toHaveBeenCalledExactlyOnceWith(
      location.href,
      'toa-rot',
      'popup,width=300,height=760'
    )
  })

  it('in a browser: the picker has the pop-out above the list', async () => {
    await mountApp()
    const [firstGame] = gameButtons()
    expect(firstGame).toBeDefined()
    expect(popOut()!.compareDocumentPosition(firstGame!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('in the app: back in the app bar and only there, and no pop-out', async () => {
    store('lastTeam', 'wuwa/alpha')
    stubOverlay([alpha])
    await mountApp()
    expect(screen.getAllByTitle('back to the picker')).toHaveLength(1)
    expect(appBar()?.parentElement).toContainElement(back())
    expect(popOut()).not.toBeInTheDocument()
  })

  it('in the app: the teams screen has back in the app bar, with no count, and it goes back', async () => {
    store('lastTeam', 'wuwa/gone')
    stubOverlay([alpha, broken('wuwa/broken.json'), skirk])
    await mountApp()
    expect(wuwaTeams()).toBeInTheDocument()
    expect(screen.getAllByTitle('back to the picker')).toHaveLength(1)
    expect(appBar()?.parentElement).toContainElement(back())
    expect(back()).not.toHaveTextContent('⚠')
    await clickBack()
    expect(gameButtons()).toHaveLength(2)
  })

  it('in a browser: the teams screen has back first in the top row, pop-out after it', async () => {
    store('lastTeam', 'wuwa/gone')
    await mountApp()
    expect(wuwaTeams()).toBeInTheDocument()
    expect(appBar()).not.toBeInTheDocument()
    expect(popOut()?.parentElement?.firstElementChild).toBe(back())
    expect(back().nextElementSibling).toBe(popOut())
    await clickBack()
    expect(gameButtons().length).toBeGreaterThan(1)
  })

  it('has no back button on the teams screen when there is no games screen to go back to', async () => {
    stubOverlay([alpha, beta])
    await mountApp()
    expect(wuwaTeams()).toBeInTheDocument()
    expect(screen.queryByTitle('back to the picker')).not.toBeInTheDocument()
  })

  it('in the app: no pop-out on the games or the teams screen either', async () => {
    stubOverlay([alpha, skirk])
    await mountApp()
    expect(gameButtons()).toHaveLength(2)
    expect(popOut()).not.toBeInTheDocument()
    await pick(/Wuthering Waves/)
    expect(wuwaTeams()).toBeInTheDocument()
    expect(popOut()).not.toBeInTheDocument()
  })
})

describe('App open folder', () => {
  const folderButton = () => screen.queryByRole('button', { name: '📂 My rotations' })

  it('in a browser: no button', async () => {
    await mountApp()
    expect(folderButton()).not.toBeInTheDocument()
  })

  it('in the app: on the games and the teams screen, and a click opens the folder', async () => {
    const { overlay } = stubOverlay([alpha, skirk])
    await mountApp()
    await userEvent.click(folderButton()!)
    expect(overlay.rotations.openFolder).toHaveBeenCalledTimes(1)
    await pick(/Wuthering Waves/)
    expect(folderButton()).toBeInTheDocument()
  })
})

describe('App edit button', () => {
  const editButton = () => screen.queryByRole('button', { name: /Edit a copy|Show file/ })

  it('in a browser: no button', async () => {
    store('lastTeam', bundledTeam)
    await mountApp()
    expect(editButton()).not.toBeInTheDocument()
  })

  it('in the app: asks to edit the open team', async () => {
    store('lastTeam', 'wuwa/alpha')
    const { overlay } = stubOverlay([alpha])
    await mountApp()
    await userEvent.click(editButton()!)
    expect(overlay.rotations.edit).toHaveBeenCalledExactlyOnceWith('wuwa/alpha')
  })
})

describe('App collapse', () => {
  const bar = () => screen.getByTitle('expand').parentElement!
  const collapse = () => userEvent.click(screen.getByTitle('collapse to a bar'))

  it('hides the page, and the window then fits the body height, rounded up', async () => {
    store('lastTeam', 'wuwa/alpha')
    const { overlay, resize } = stubOverlay([alpha, beta])
    const body = vi
      .spyOn(document.body, 'getBoundingClientRect')
      .mockReturnValue({ height: 400.5 } as DOMRect)
    await mountApp()
    expect(overlay.fit).toHaveBeenLastCalledWith(401)
    body.mockReturnValue({ height: 33.2 } as DOMRect)
    await collapse()
    resize()
    expect(overlay.fit).toHaveBeenLastCalledWith(34)
    expect(screen.getByRole('heading', { name: /🌀 A1$/u, hidden: true })).not.toBeVisible()
    body.mockReturnValue({ height: 400.5 } as DOMRect)
    await userEvent.click(screen.getByTitle('expand'))
    resize()
    expect(overlay.fit).toHaveBeenLastCalledWith(401)
  })

  it('starts expanded and stores nothing, so a re-mount is expanded too', async () => {
    store('lastTeam', 'wuwa/alpha')
    stubOverlay([alpha])
    const first = render(<App />)
    await act(async () => {})
    await collapse()
    expect(screen.getByTitle('expand')).toBeInTheDocument()
    first.unmount()

    expect(localStorage.getItem('collapsed')).toBeNull()
    await mountApp()
    expect(screen.getByTitle('collapse to a bar')).toBeInTheDocument()
  })

  // the page's body background keys off this class
  it('marks its root collapsed while collapsed, and only then', async () => {
    store('lastTeam', 'wuwa/alpha')
    stubOverlay([alpha])
    const container = await mountApp()
    const root = () => container.firstElementChild
    expect(root()).not.toHaveClass(collapsed)
    await collapse()
    expect(root()).toHaveClass(collapsed)
    await userEvent.click(screen.getByTitle('expand'))
    expect(root()).not.toHaveClass(collapsed)
  })

  it('keeps the marked card through a collapse and an expand', async () => {
    const duo = rotation('wuwa', 'duo', {
      label: 'Duo',
      order: 0,
      variants: [{ id: 'standard', label: 'Standard', units: [unit('D1'), unit('D2')] }]
    })
    store('lastTeam', 'wuwa/duo')
    stubOverlay([duo])
    await mountApp()
    const markedFlags = () =>
      Array.from(document.querySelectorAll('section')).map((s) => s.classList.contains(marked))
    await userEvent.click(screen.getByRole('heading', { name: /🌀 D2$/u }))
    expect(markedFlags()).toEqual([false, true])
    await collapse()
    await userEvent.click(screen.getByTitle('expand'))
    expect(markedFlags()).toEqual([false, true])
  })

  it('titles the bar with the team alone on its first variant', async () => {
    store('lastTeam', 'wuwa/alpha')
    stubOverlay([alpha, beta])
    await mountApp()
    await collapse()
    // exact match: 'Alpha · Standard' would not be found
    expect(within(bar()).getByText('Alpha')).toBeVisible()
  })

  it('titles the bar with team and variant on any other variant', async () => {
    stubOverlay([alpha, beta])
    await mountApp()
    await pick('Beta')
    await userEvent.click(variantTab('Practice'))
    await collapse()
    expect(within(bar()).getByText('Beta · Practice')).toBeVisible()
  })

  it('titles the bar with the file on a broken team', async () => {
    store('lastTeam', 'wuwa/beta')
    stubOverlay([alpha, broken('wuwa/beta.json')])
    await mountApp()
    await collapse()
    expect(within(bar()).getByText('wuwa/beta.json')).toBeVisible()
  })

  it('titles the bar pick a rotation on the picker', async () => {
    stubOverlay([alpha, beta])
    await mountApp()
    await collapse()
    expect(within(bar()).getByText('pick a rotation')).toBeVisible()
  })
})

describe('App compact mode', () => {
  const skirkRich = rotation('genshin', 'rich', {
    label: 'Rich',
    order: 1,
    variants: [
      {
        id: 'standard',
        label: 'Standard',
        tips: ['a tip'],
        units: [
          {
            icon: '🌀',
            name: 'R1',
            summary: 'sum one',
            steps: [[{ type: 'skill', label: 'Skill' }]]
          },
          {
            icon: '🌀',
            name: 'R2',
            steps: [[{ type: 'burst', label: 'Burst' }]]
          }
        ]
      }
    ]
  })
  const toggle = () => screen.queryByTitle(/^(compact|full) view$/)
  const open = async () => {
    store('lastTeam', 'genshin/rich')
    stubOverlay([skirkRich, alpha])
    await mountApp()
  }

  it('starts full: legend, tips and chips shown, toggle titled compact view', async () => {
    await open()
    // the legend's Burst chip and R2's own
    expect(screen.getAllByText('Burst')).toHaveLength(2)
    expect(screen.getByText('a tip')).toBeInTheDocument()
    expect(screen.getAllByText('Skill')).toHaveLength(2)
    expect(toggle()).toHaveAttribute('title', 'compact view')
    expect(toggle()).toHaveAttribute('aria-pressed', 'false')
  })

  it('compact hides the legend, tips and chips of a unit with a summary, and persists', async () => {
    await open()
    await userEvent.click(toggle()!)
    expect(toggle()).toHaveAttribute('title', 'full view')
    expect(toggle()).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('sum one')).toBeInTheDocument()
    expect(screen.queryByText('Skill')).not.toBeInTheDocument()
    expect(screen.queryByText('a tip')).not.toBeInTheDocument()
    // R2 has no summary, so its chips stay; the legend's Burst chip is gone
    expect(screen.getAllByText('Burst')).toHaveLength(1)
    expect(localStorage.getItem('compact')).toBe('true')
  })

  it('reads the stored choice at launch', async () => {
    store('compact', true)
    await open()
    expect(screen.queryByText('a tip')).not.toBeInTheDocument()
    expect(toggle()).toHaveAttribute('title', 'full view')
  })

  it('keeps the marked card through a density change', async () => {
    await open()
    await userEvent.click(screen.getByRole('heading', { name: /R2$/ }))
    await userEvent.click(toggle()!)
    const flags = () =>
      Array.from(document.querySelectorAll('section')).map((s) => s.classList.contains(marked))
    expect(flags()).toEqual([false, true])
  })

  it('has no toggle on the games or teams screens', async () => {
    stubOverlay([alpha, skirk])
    await mountApp()
    expect(toggle()).not.toBeInTheDocument()
    await pick(/Wuthering Waves/)
    expect(toggle()).not.toBeInTheDocument()
  })

  describe('legend toggle', () => {
    const legendToggle = () => screen.queryByTitle(/^(hide|show) the key legend$/)

    it('starts open, and a click hides the chips and stores the choice', async () => {
      await open()
      expect(legendToggle()).toHaveAttribute('aria-expanded', 'true')
      // the legend's Burst chip and R2's own
      expect(screen.getAllByText('Burst')).toHaveLength(2)
      await userEvent.click(legendToggle()!)
      expect(legendToggle()).toHaveAttribute('aria-expanded', 'false')
      expect(screen.getAllByText('Burst')).toHaveLength(1)
      expect(localStorage.getItem('legend')).toBe('false')
    })

    it('reads the stored choice at launch and survives a remount', async () => {
      store('legend', false)
      await open()
      expect(legendToggle()).toHaveAttribute('aria-expanded', 'false')
      expect(screen.getAllByText('Burst')).toHaveLength(1)
      await userEvent.click(legendToggle()!)
      expect(localStorage.getItem('legend')).toBe('true')
      cleanup()
      await open()
      expect(legendToggle()).toHaveAttribute('aria-expanded', 'true')
    })

    it('compact hides the toggle too and leaves the stored choice alone', async () => {
      store('legend', false)
      store('compact', true)
      await open()
      expect(legendToggle()).not.toBeInTheDocument()
      expect(localStorage.getItem('legend')).toBe('false')
      await userEvent.click(toggle()!)
      expect(legendToggle()).toHaveAttribute('aria-expanded', 'false')
    })

    it('works in a browser too', async () => {
      store('lastTeam', bundledTeam)
      await mountApp()
      expect(appBar()).not.toBeInTheDocument()
      await userEvent.click(legendToggle()!)
      expect(localStorage.getItem('legend')).toBe('false')
    })
  })

  it('puts the toggle in the top row in a browser', async () => {
    store('lastTeam', bundledTeam)
    await mountApp()
    expect(appBar()).not.toBeInTheDocument()
    expect(toggle()?.nextElementSibling).toBe(popOut())
  })
})
