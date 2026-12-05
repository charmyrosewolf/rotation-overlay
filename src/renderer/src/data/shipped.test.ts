// @vitest-environment node
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { listRotations } from '../../../main/rotations';
import { GAMES } from './games';
import { groupByGame, loadRotations } from './loadRotations';
import type { Chip } from './schema';

// Reads the real rotations/ folder through the same list + parse path the app uses.
// Those files are edited live, so content is not pinned beyond validity, the game folders
// and Genshin's elements.
const dir = resolve(import.meta.dirname, '../../../../rotations');
const loaded = loadRotations(await listRotations(dir));

describe('shipped rotations', () => {
  it('every file passes the schema', () => {
    expect(loaded.errors).toEqual([]);
  });

  it('at least one team loads, so the check above is not vacuous', () => {
    expect(loaded.ok.length).toBeGreaterThan(0);
  });

  // the emoji Windows 10 draws as empty boxes (added from Emoji 13 on)
  const MISSING =
    /[\u{1F6D6}-\u{1F6DF}\u{1F6FB}-\u{1F6FF}\u{1F7EC}-\u{1F7FF}\u{1F90C}\u{1F972}\u{1F977}-\u{1F979}\u{1F9A3}\u{1F9A4}\u{1F9AB}-\u{1F9AD}\u{1F9CB}\u{1F9CC}\u{1FA74}-\u{1FA77}\u{1FA7B}-\u{1FA7F}\u{1FA83}-\u{1FA8F}\u{1FA96}-\u{1FAFF}]/u;
  it('no team label or unit icon uses an emoji Windows 10 cannot draw', () => {
    const texts = loaded.ok.flatMap((t) => [
      t.label,
      ...t.variants.flatMap((v) => v.units.map((u) => u.icon))
    ]);
    expect(texts.filter((s) => MISSING.test(s))).toEqual([]);
    expect(texts.length).toBeGreaterThan(0);
  });
});

describe('shipped rotations by game', () => {
  const { games } = groupByGame(loaded);
  const genshinUnits = games
    .filter((g) => g.id === 'genshin')
    .flatMap((g) => g.teams.flatMap((t) => t.variants.flatMap((v) => v.units)));

  it('lists genshin and wuwa, by folder', () => {
    expect(games.map((g) => g.id)).toEqual(['genshin', 'wuwa']);
  });

  // The Loop card is not a character, so it is the one unit without an element.
  it('every genshin unit except Loop has an element', () => {
    expect(genshinUnits.map((u) => u.name)).toContain('Loop');
    expect(
      genshinUnits
        .filter((u) => u.name !== 'Loop' && !u.element)
        .map((u) => u.name)
    ).toEqual([]);
    expect(
      genshinUnits.filter((u) => u.name !== 'Loop').length
    ).toBeGreaterThan(0);
  });

  // A rose forte chip and an orange heavy chip must never both read "Forte Skill".
  it('no wuwa chip but forte is labelled Forte Skill', () => {
    const title = GAMES.wuwa?.chips.forte?.title;
    expect(title).toBe('Forte Skill');
    const wuwaChips = games
      .filter((g) => g.id === 'wuwa')
      .flatMap((g) =>
        g.teams.flatMap((t) => t.variants.flatMap((v) => v.units))
      )
      .flatMap((u) => u.steps.flat())
      .filter((item): item is Chip => 'type' in item);
    expect(
      wuwaChips.filter((c) => c.label === title && c.type !== 'forte')
    ).toEqual([]);
    expect(wuwaChips.length).toBeGreaterThan(0);
  });

  it('the Loop card has no element', () => {
    const loop = genshinUnits.find((u) => u.name === 'Loop');
    expect(loop).toBeDefined();
    expect(loop?.element).toBeUndefined();
  });
});

describe('picker order', () => {
  // the carry is the label text between the leading emoji and " · "
  const carryOf = (label: string) =>
    label.replace(/^\S+\s/, '').split(' · ')[1] === undefined
      ? undefined
      : label.replace(/^\S+\s/, '').split(' · ')[0];

  it('teams sharing a carry sit next to each other', () => {
    for (const game of groupByGame(loaded).games) {
      const carries = game.teams.map((t) => carryOf(t.label));
      carries.forEach((c, i) => {
        if (c === undefined) return;
        const last = carries.lastIndexOf(c);
        expect(
          carries.slice(i, last + 1).every((x) => x === c),
          `${game.id}: ${c}`
        ).toBe(true);
      });
    }
  });
});
