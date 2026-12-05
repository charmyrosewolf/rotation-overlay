// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { RawFile, Source } from '../../../preload/api'
import { GAMES } from './games'
import { groupByGame, loadRotations, teamKey, type Loaded } from './loadRotations'
import { rotationSchemaFor } from './schema'

const chip = (type: string, label: string, key?: string) =>
  key ? { type, label, key } : { type, label }
const unit = (over: object = {}) => ({
  icon: '🌀',
  name: 'Chisa — opener',
  summary: 'cut, ult',
  steps: [
    [chip('basic', 'Basic', 'LMB×3'), { note: 'cancel' }],
    [chip('skill', 'Skill', 'hold E')]
  ],
  ...over
})
const variant = (id = 'std', over: object = {}) => ({
  id,
  label: 'Standard',
  units: [unit()],
  ...over
})
const rotation = (over: object = {}) => ({ label: 'Left', variants: [variant()], ...over })
const withUnit = (over: object) => rotation({ variants: [variant('std', { units: [unit(over)] })] })
const withSteps = (steps: unknown[]) => withUnit({ steps })
const FIRST_ITEM = 'variants.0.units.0.steps.0.0'
const raw = (file: string, body: unknown, source: Source = 'starter'): RawFile => ({
  file,
  text: JSON.stringify(body),
  source
})
const ids = (r: Loaded) => r.ok.map((t) => t.id)

// Genshin has its own chip set, so its fixtures carry their own chips.
const gSteps = [[chip('normal', 'Normal')], [chip('skill', 'Skill')]]
const gUnit = (over: object = {}) => unit({ icon: '❄', name: 'Skirk', steps: gSteps, ...over })
const gRotation = (over: object = {}) =>
  rotation({ variants: [variant('std', { units: [gUnit()] })], ...over })
const gWithUnit = (over: object) =>
  rotation({ variants: [variant('std', { units: [gUnit(over)] })] })
const gWithSteps = (steps: unknown[]) => gWithUnit({ steps })
const firstUnit = (r: Loaded) => r.ok[0]!.variants[0]!.units[0]!
const keys = (r: Loaded) =>
  firstUnit(r).steps.flat().map((item) => ('key' in item ? item.key : undefined))

describe('loadRotations', () => {
  it('returns valid files as teams, ordered by order then filename', () => {
    const r = loadRotations([
      raw('wuwa/b-team.json', rotation({ label: 'B', order: 2 })),
      raw('wuwa/a-team.json', rotation({ label: 'A', order: 1 }))
    ])
    expect(ids(r)).toEqual(['wuwa/a-team', 'wuwa/b-team'])
    expect(r.errors).toEqual([])
    expect(r.ok[0]).toEqual({
      id: 'wuwa/a-team',
      game: 'wuwa',
      source: 'starter',
      label: 'A',
      order: 1,
      variants: [variant()]
    })
  })

  it('sorts by game before order', () => {
    const r = loadRotations([
      raw('wuwa/x.json', rotation({ order: 1 })),
      raw('genshin/y.json', gRotation({ order: 9 }))
    ])
    expect(ids(r)).toEqual(['genshin/y', 'wuwa/x'])
  })

  it('puts files without order after numbered ones, ties on filename, order 0 first', () => {
    const r = loadRotations([
      raw('wuwa/m.json', rotation()),
      raw('wuwa/z.json', rotation({ order: 1 })),
      raw('wuwa/b.json', rotation()),
      raw('wuwa/c.json', rotation({ order: 1 })),
      raw('wuwa/y.json', rotation({ order: 0 }))
    ])
    expect(ids(r)).toEqual(['wuwa/y', 'wuwa/c', 'wuwa/z', 'wuwa/b', 'wuwa/m'])
  })

  it('keeps the good file when another has a chip type outside the list', () => {
    const bad = withSteps([[chip('ult', 'Ult')]])
    const r = loadRotations([raw('wuwa/bad.json', bad), raw('wuwa/good.json', rotation())])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.file).toBe('wuwa/bad.json')
    expect(r.errors[0]!.message).toMatch(/^variants\.0\.units\.0\.steps\.0\.0\.type: /)
    expect(r.errors[0]!.message).toMatch(
      /ult is not a wuwa chip \(allowed: basic, skill, echo, lib, heavy, forte, io, move\)/
    )
    expect(ids(r)).toEqual(['wuwa/good'])
  })

  it("rejects a chip from another game's set, naming the type and the allowed ones", () => {
    const bad = gWithSteps([[chip('lib', 'Burst')]])
    const r = loadRotations([raw('genshin/bad.json', bad), raw('genshin/good.json', gRotation())])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.file).toBe('genshin/bad.json')
    expect(r.errors[0]!.message).toMatch(
      /lib is not a genshin chip \(allowed: normal, charged, plunge, skill, burst, swap, move\)/
    )
    expect(ids(r)).toEqual(['genshin/good'])
  })

  it('accepts a forte chip in a wuwa file', () => {
    const r = loadRotations([raw('wuwa/forte.json', withSteps([[chip('forte', 'Forte Skill')]]))])
    expect(r.errors).toEqual([])
    expect(ids(r)).toEqual(['wuwa/forte'])
  })

  it('drops a forte key equal to its default', () => {
    const steps = [[chip('forte', 'Forte Skill', 'E')]]
    const r = loadRotations([raw('wuwa/forte.json', withSteps(steps))])
    expect(r.errors).toEqual([])
    expect(keys(r)).toEqual([undefined])
  })

  it('rejects forte in a genshin file', () => {
    const bad = gWithSteps([[chip('forte', 'Forte Skill')]])
    const r = loadRotations([raw('genshin/bad.json', bad), raw('genshin/good.json', gRotation())])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.message).toMatch(/forte is not a genshin chip/)
    expect(ids(r)).toEqual(['genshin/good'])
  })

  it('rejects an element on a WuWa unit', () => {
    const r = loadRotations([
      raw('wuwa/tinted.json', withUnit({ element: 'cryo' })),
      raw('wuwa/good.json', rotation())
    ])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.file).toBe('wuwa/tinted.json')
    expect(r.errors[0]!.message).toMatch(/^variants\.0\.units\.0\b.*element/)
    expect(ids(r)).toEqual(['wuwa/good'])
  })

  it('rejects a file in a folder the registry does not know', () => {
    const r = loadRotations([raw('hsr/x.json', rotation()), raw('wuwa/good.json', rotation())])
    expect(r.errors).toEqual([
      { file: 'hsr/x.json', message: 'unknown game folder hsr (known: genshin, wuwa)' }
    ])
    expect(ids(r)).toEqual(['wuwa/good'])
  })

  it('rejects a Genshin element outside the list, at its element path', () => {
    const r = loadRotations([
      raw('genshin/fire.json', gWithUnit({ element: 'fire' })),
      raw('genshin/good.json', gRotation())
    ])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.file).toBe('genshin/fire.json')
    expect(r.errors[0]!.message).toMatch(/^variants\.0\.units\.0\.element: /)
    expect(ids(r)).toEqual(['genshin/good'])
  })

  it("keeps a Genshin unit's element", () => {
    const r = loadRotations([raw('genshin/cryo.json', gWithUnit({ element: 'cryo' }))])
    expect(r.errors).toEqual([])
    expect(firstUnit(r).element).toBe('cryo')
  })

  it("keeps a Genshin chip's key only when it differs from its type's default", () => {
    const steps = [
      [chip('skill', 'Skill'), chip('burst', 'Burst', 'Q'), chip('normal', 'Normal', 'LMB')],
      [chip('skill', 'Skill', 'hold E'), chip('swap', 'Swap', '1 → E')]
    ]
    const r = loadRotations([raw('genshin/keys.json', gWithSteps(steps))])
    expect(r.errors).toEqual([])
    expect(keys(r)).toEqual([undefined, undefined, undefined, 'hold E', '1 → E'])
  })

  it("keeps a WuWa chip's key only when it differs from its type's default", () => {
    const steps = [
      [chip('skill', 'Skill', 'E'), chip('lib', 'Lib', 'hold R'), chip('io', 'Intro', 'auto')],
      [chip('basic', 'Basic', 'LMB×3'), chip('heavy', 'Heavy', 'hold LMB'), chip('echo', 'E', 'Q')],
      [chip('io', 'Outro', 'swap early')]
    ]
    const r = loadRotations([raw('wuwa/keys.json', withSteps(steps))])
    expect(r.errors).toEqual([])
    expect(keys(r)).toEqual([
      undefined, 'hold R', undefined, 'LMB×3', undefined, undefined, 'swap early'
    ])
  })

  it('leaves swap and move keyless', () => {
    const genshin = gWithSteps([[chip('swap', 'Swap'), chip('move', 'Drift')]])
    const g = loadRotations([raw('genshin/keyless.json', genshin)])
    expect(g.errors).toEqual([])
    expect(keys(g)).toEqual([undefined, undefined])
  })

  it('joins deeper zod paths with dots', () => {
    const units = [unit(), unit(), unit({ steps: [[chip('basic', 'Basic')], [chip('nope', 'X')]] })]
    const bad = rotation({ variants: [variant('a'), variant('b', { units })] })
    const r = loadRotations([raw('wuwa/bad.json', bad)])
    expect(r.errors[0]?.message).toMatch(/^variants\.1\.units\.2\.steps\.1\.0\.type: /)
  })

  it.each([
    ['empty', ''],
    ['truncated', '{"label": "Left", "vari']
  ])('reports %s text as a JSON error for that file only', (_name, text) => {
    const r = loadRotations([{ file: 'wuwa/saving.json', text, source: 'starter' }, raw('wuwa/good.json', rotation())])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.file).toBe('wuwa/saving.json')
    expect(r.errors[0]!.message).toMatch(/^JSON: .+/)
    expect(ids(r)).toEqual(['wuwa/good'])
  })

  it('rejects a file that is not an object', () => {
    const r = loadRotations([raw('wuwa/list.json', [])])
    expect(r.ok).toEqual([])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.file).toBe('wuwa/list.json')
  })

  it('rejects a file with no variants, at path variants', () => {
    const r = loadRotations([raw('wuwa/none.json', rotation({ variants: [] }))])
    expect(r.ok).toEqual([])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.message).toMatch(/^variants: /)
  })

  it('rejects duplicate variant ids in one file, at path variants', () => {
    const dup = rotation({ variants: [variant('same'), variant('same')] })
    const r = loadRotations([raw('wuwa/dup.json', dup), raw('wuwa/good.json', rotation())])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.file).toBe('wuwa/dup.json')
    expect(r.errors[0]!.message).toMatch(/^variants: /)
    expect(ids(r)).toEqual(['wuwa/good'])
  })

  // Two variants alone, or a shared label alone, must not trip the uniqueness check.
  it('accepts two variants with different ids that share a label', () => {
    const two = rotation({
      variants: [variant('a', { label: 'Same' }), variant('b', { label: 'Same' })]
    })
    const r = loadRotations([raw('wuwa/two.json', two)])
    expect(r.errors).toEqual([])
    expect(r.ok[0]?.variants.map((v) => v.id)).toEqual(['a', 'b'])
  })

  it('rejects a file with no game folder, as a problem rather than a team', () => {
    const r = loadRotations([raw('loose.json', rotation()), raw('wuwa/good.json', rotation())])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.file).toBe('loose.json')
    expect(r.errors[0]!.message).toMatch(/game folder/)
    expect(ids(r)).toEqual(['wuwa/good'])
  })

  it('reports one problem per file, for the first issue, when a file has several', () => {
    // wrong-typed label, then a chip type outside the list
    const bad = { ...withSteps([[chip('ult', 'U')]]), label: 5 }
    // precondition: the fixture really has more than one issue
    const schema = rotationSchemaFor('wuwa', GAMES['wuwa']!)
    expect(schema.safeParse(bad).error?.issues.length).toBeGreaterThan(1)
    const r = loadRotations([raw('wuwa/many.json', bad), raw('wuwa/good.json', rotation())])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.file).toBe('wuwa/many.json')
    expect(r.errors[0]!.message).toMatch(/^label: /)
    expect(r.errors[0]!.message).not.toContain('variants') // the second issue's path
    expect(ids(r)).toEqual(['wuwa/good'])
  })

  it.each([
    ['file', rotation({ colour: 'red' }), ''],
    ['variant', rotation({ variants: [variant('std', { colour: 'red' })] }), 'variants.0: '],
    ['unit', withUnit({ colour: 'red' }), 'variants.0.units.0: '],
    ['chip', withSteps([[{ ...chip('basic', 'B'), colour: 'red' }]]), FIRST_ITEM],
    ['note', withSteps([[{ note: 'x', colour: 'red' }]]), FIRST_ITEM]
  ])('rejects an unknown key on a %s and names it', (_where, body, prefix) => {
    const r = loadRotations([raw('wuwa/extra.json', body), raw('wuwa/good.json', rotation())])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.file).toBe('wuwa/extra.json')
    expect(r.errors[0]!.message.startsWith(prefix)).toBe(true)
    expect(r.errors[0]!.message).toContain('colour')
    expect(ids(r)).toEqual(['wuwa/good'])
  })
})

describe('teamKey', () => {
  it('ignores the order and case of the members', () => {
    expect(teamKey('genshin/flins-sucrose-aino.json')).toBe('genshin/aino+flins+sucrose')
    expect(teamKey('genshin/Flins-Aino-Sucrose.json')).toBe('genshin/aino+flins+sucrose')
  })

  it('gives one key to a two-word name in any position', () => {
    expect(teamKey('genshin/hu-tao-xingqiu.json')).toBe(teamKey('genshin/xingqiu-hu-tao.json'))
  })

  it('differs between games', () => {
    expect(teamKey('genshin/a-b.json')).not.toBe(teamKey('wuwa/a-b.json'))
  })

  it('has none for a file with no game folder', () => {
    expect(teamKey('loose.json')).toBeUndefined()
  })
})

describe('sources', () => {
  const starterTeam = raw('genshin/flins-sucrose-aino.json', gRotation({ label: 'Starter' }))
  const userTeam = (file: string, over: object = {}) =>
    raw(file, gRotation({ label: 'Mine', ...over }), 'user')

  it('a user file replaces a starter team whose members are in another order', () => {
    const r = loadRotations([starterTeam, userTeam('genshin/Aino-Flins-Sucrose.json')])
    expect(r.errors).toEqual([])
    expect(r.ok).toHaveLength(1)
    expect(r.ok[0]).toMatchObject({ id: 'genshin/Aino-Flins-Sucrose', label: 'Mine', source: 'user' })
  })

  it('a broken user file still hides the starter team, with its own problem only', () => {
    const broken: RawFile = { file: 'genshin/sucrose-aino-flins.json', text: '{', source: 'user' }
    const r = loadRotations([starterTeam, broken])
    expect(r.ok).toEqual([])
    expect(r.errors).toHaveLength(1)
    expect(r.errors[0]!.file).toBe('genshin/sucrose-aino-flins.json')
    expect(r.errors[0]!.message).toMatch(/^JSON: /)
  })

  it('two files for one team in a source give one team and a problem', () => {
    const r = loadRotations([
      raw('genshin/b-a.json', gRotation()),
      raw('genshin/a-b.json', gRotation())
    ])
    expect(ids(r)).toEqual(['genshin/a-b'])
    expect(r.errors).toEqual([{ file: 'genshin/b-a.json', message: 'same team as genshin/a-b.json' }])
  })

  it('reports the later same-team file even when it does not parse', () => {
    const r = loadRotations([
      raw('genshin/a-b.json', gRotation(), 'user'),
      { file: 'genshin/b-a.json', text: '{', source: 'user' }
    ])
    expect(ids(r)).toEqual(['genshin/a-b'])
    expect(r.errors.map((e) => e.message)).toEqual(['same team as genshin/a-b.json'])
  })

  it('leaves an unrelated starter team alone', () => {
    const r = loadRotations([starterTeam, userTeam('genshin/x-y-z.json')])
    expect(r.errors).toEqual([])
    expect(r.ok.map((t) => [t.id, t.source]).sort()).toEqual([
      ['genshin/flins-sucrose-aino', 'starter'],
      ['genshin/x-y-z', 'user']
    ])
  })
})

describe('groupByGame', () => {
  const name = (id: string) => GAMES[id]!.name
  const loaded = loadRotations([
    raw('wuwa/w.json', rotation()),
    raw('loose.json', rotation()),
    raw('genshin/g2.json', gRotation({ order: 2 })),
    raw('wuwa/bad.json', withSteps([[chip('ult', 'U')]])),
    raw('hsr/x.json', rotation()),
    raw('genshin/g1.json', gRotation({ order: 1 })),
    raw('genshin/bad.json', gWithSteps([[chip('lib', 'L')]]))
  ])

  it('files teams and problems under their game, games ordered by folder', () => {
    const { games } = groupByGame(loaded)
    expect(games.map((g) => [g.id, g.name])).toEqual([
      ['genshin', name('genshin')],
      ['wuwa', name('wuwa')]
    ])
    expect(games.map((g) => g.teams.map((t) => t.id))).toEqual([
      ['genshin/g1', 'genshin/g2'],
      ['wuwa/w']
    ])
    expect(games.map((g) => g.errors.map((e) => e.file))).toEqual([
      ['genshin/bad.json'],
      ['wuwa/bad.json']
    ])
  })

  it('puts loose files, unknown folders and list failures in other', () => {
    const listFailed = { file: 'rotations/', message: 'EACCES' }
    const { other } = groupByGame({ ...loaded, errors: [...loaded.errors, listFailed] })
    expect(other.map((e) => e.file)).toEqual(['loose.json', 'hsr/x.json', 'rotations/'])
  })

  it('keeps a game whose only file fails, with no teams and its one error', () => {
    const bad = raw('genshin/bad.json', gWithSteps([[chip('lib', 'L')]]))
    const { games } = groupByGame(loadRotations([bad, raw('wuwa/w.json', rotation())]))
    expect(games[0]).toMatchObject({ id: 'genshin', name: name('genshin'), teams: [] })
    expect(games[0]!.errors.map((e) => e.file)).toEqual(['genshin/bad.json'])
  })

  it('leaves out a game with no files', () => {
    const { games } = groupByGame(loadRotations([raw('wuwa/w.json', rotation())]))
    expect(games.map((g) => g.id)).toEqual(['wuwa'])
  })
})
