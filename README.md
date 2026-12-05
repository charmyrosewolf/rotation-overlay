# rotation-overlay

A small always-on-top window that shows combat rotations next to the game: a picker (games, then
teams), coloured chips per action, a legend with each action's key, a collapse-to-bar button and
two opacity sliders. Rotations are plain JSON files under `rotations/`, read at runtime, so
editing one updates the open window without a rebuild. A compact toggle (☰) on a rotation cuts
each unit to its number, name and summary for mid-fight glances; a unit with no `summary` keeps its
steps, and the legend and tips are hidden. The choice is remembered. The window is as tall as
what it shows, up to 760px (taller content scrolls), and its width is yours to resize. Electron + electron-vite + React, styled
with Vanilla Extract and one theme, `src/renderer/src/styles/theme.css.ts`.

![The overlay over Wuthering Waves, showing the Augusta · Iuno team's rotation](assets/screenshot.webp)

## Dev

```bash
npm install
npm run dev
```

- Dev server runs on port **5175**.
- UI edits and rotation JSON both hot-reload. Main/preload edits restart the app.
- `npm test` runs the Vitest suites, `npm run typecheck` checks both tsconfigs.

Day-to-day: `npm run build` once, then `npm start`. Rotation edits still apply live in the built
copy; only code changes need a rebuild.

Opening the dev URL in a plain browser works too: no app bar, an opaque page and a pop-out
button, with the rotations bundled by Vite instead of read by Electron.

## Smoke tests

`npm run test:e2e` launches the real built app with Playwright and clicks through it: the picker,
opening and remembering a rotation, window sizing, the legend and compact view, the user folder,
"Edit a copy" and live reload of files written to your folder. It is separate from `npm test`.

- It builds into its own folder, `e2e/.app`, never `out/`, so a running dev session is left alone.
  The starter rotations are the small fixtures in `e2e/fixtures/rotations`, not `rotations/`.
- Each test gets a fresh app with a throwaway user-data folder in the temp directory, deleted
  afterwards, so your own settings and rotations are never touched. Opening Explorer is replaced
  by a recorder.
- The real always-on-top window flashes up on screen for a moment while each test runs.
- No browsers to install: Playwright drives the Electron that `npm install` already fetched.

## Adding a rotation

One team per file: `rotations/<game>/<members-in-field-order>.json`, kebab-case, in slot order
1-2-3 (e.g. `rotations/wuwa/chisa-rebecca-cantarella.json`). The folder is the game, the
filename is the members; neither is repeated inside the file.

Rotations are read from two places: the starter pack in `rotations/`, and your own folder under
the app's user-data folder (`%APPDATA%\rotation-overlay\rotations` on Windows), which the app
creates on start with the same game folders. Put your own files there, laid out the same way. A
file there for the same team as a starter one (same members, in any order) replaces the starter
team, even if your file has an error. Two files for one team in the same folder are reported as
an error, and only the first is used. In the app, the "📂 My rotations" button at the bottom of
the picker opens your folder. On a rotation, "✏️ Edit a copy" copies a starter team into your
folder (never over a file already there) and shows it in Explorer; for your own teams the button
reads "📄 Show file". Your teams are marked "yours" in the picker.

```json
{
  "label": "🌀 Left · Cantarella",
  "order": 1,
  "variants": [
    {
      "id": "standard",
      "label": "Standard",
      "units": [
        {
          "icon": "✂️",
          "name": "Chisa — opener",
          "summary": "cut, ult",
          "steps": [
            [{ "type": "skill", "label": "Cut", "key": "hold E" }, { "note": "wait for the mark" }],
            [{ "type": "lib", "label": "Ult" }]
          ],
          "note": "repeat from Rebecca"
        }
      ],
      "tips": ["**Swap** after the second cut"]
    }
  ]
}
```

- The picker lists games by folder, then a game's teams by `order`, then filename. The first
  variant is the default; a team with one variant shows no variant tabs.
  Give a carry's teams neighbouring `order`s so they sit together; the team last opened in a game
  is outlined in its list.
- Chip `type` must be one of the file's game's types (the game is the folder):

  | game | type | legend label | default key |
  |---|---|---|---|
  | `wuwa` | `basic` | Basic | LMB |
  | `wuwa` | `skill` | Skill | E |
  | `wuwa` | `echo` | Echo | Q |
  | `wuwa` | `lib` | Lib | R |
  | `wuwa` | `heavy` | Heavy | hold LMB |
  | `wuwa` | `forte` | Forte | E |
  | `wuwa` | `io` | Intro/Outro | auto |
  | `wuwa` | `move` | Move | Shift · Space |
  | `genshin` | `normal` | Normal | LMB |
  | `genshin` | `charged` | Charged | hold LMB |
  | `genshin` | `plunge` | Plunge | LMB (airborne) |
  | `genshin` | `skill` | Skill | E |
  | `genshin` | `burst` | Burst | Q |
  | `genshin` | `swap` | Swap | none |
  | `genshin` | `move` | Move | none |

- The legend shows each type's default key beside its label; its "Keys" button folds it away and
  the choice is remembered. A step chip shows a `key` only when
  it differs from that default and adds something the label and colour don't already say
  (`"hold E"`); writing the default is allowed and shows nothing. Genshin `swap` and `move` have
  no default: the rotation's order already says who is next.
- Genshin units may carry an `element` (`anemo`, `geo`, `electro`, `dendro`, `hydro`, `pyro` or
  `cryo`), which tints the unit's card. It is an error in any other game's file.
- A card shows the unit's place in the rotation. A step is one row of chips and
  `{ "note": … }` items, numbered only when a unit has more than one.
- Each tip is its own line; `**bold**` is their only markup.
- Every object is strict: an unknown key is an error. A bad file is listed on the picker under its
  game as a card naming the file and the failing field (an unknown folder or a loose file goes
  under "Other"), and the other teams keep working. An open team whose file goes bad shows its
  error card in place, and the back control carries a ⚠ count while any other file fails.

The schema itself is `src/renderer/src/data/schema.ts` (zod, built per game); the hand-written
types beside it must accept the schema's output (checked one way).

## Future TODOs

- HSR rotations.
- Share a rotation file (export / import).
- Revisit the styling approach.
