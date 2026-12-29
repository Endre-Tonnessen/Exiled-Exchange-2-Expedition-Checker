# Rune Presets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the player rates every Expedition rune per character, in named presets that no app
update can overwrite, and can share them as text.

**Architecture:** the shipped data says what each rune does and holds the Default ratings. The
config holds the player's presets, each a full list of its rated runes. Pure modules turn the two into one verdict per rune,
which the widget and the settings pages show.

**Tech Stack:** Vue 3.2, TypeScript, vitest (projects `unit` and `mounted`), Node scripts. All installed.

**Spec:** [2026-12-29-rune-presets-design.md](../specs/2026-12-29-rune-presets-design.md). It holds the
rules, texts and layout; this plan holds names, order and tests. Read both.

## Global Constraints

- No new packages. No file under `main/` changes. `configVersion` is not bumped.
- Upstream files touched: `Config.ts`, `SettingsWindow.vue`, `app_i18n.json` (our block), nothing
  else. `LOCAL_DIVERGENCE.md` changes in the same commit.
- Prices and rune detection behave as before. With rune tracking off, the widget fetches no rune
  file and resolves nothing.
- Reading presets never throws, never writes, never drops what it doesn't know.
- One branch per task off `release/1.0.104-tonna.3`, PR, squash-merged into it. `main` is untouched.
  No release before task 4 is merged.
- Commits: the owner is the sole author, no agent lines, nothing personal in the diff.
- New source files start with the header of `expedition-check/rune-value.ts`. Comments say why.
- Paths below are under `renderer/`; `ec/` is `src/web/expedition-check/`, `data/` is
  `public/data/expedition/`.

**Full check**, before every merge. In `renderer/`: `npx --no -- vitest run`,
`npx --no -- vue-tsc --noEmit`, `npm run lint`. In `main/`: `npx --no -- vitest run`,
`npx --no -- tsc --noEmit`. Then `git diff --stat origin/release/1.0.104-tonna.3 -- ../main` prints nothing.

## Review Focus

1. **The ratings file fails to load, the player has a preset:** its colours still show in game; the
   tab says it can't load and blocks editing (tasks 2, 3).
2. **A drag that ends outside every row, or with Escape:** nothing changes, no "My preset" appears (task 3).
3. **Save pressed while an empty or taken name is being typed:** everything else is saved, the name
   is not (task 3).
4. **The active preset is deleted or renamed, then Cancel:** nothing changed in game (task 3).
5. **A preset pasted from Discord with the reader's own rune in `renamed`:** listed under the new id
   once, also when the text has both ids (task 5).

## Order

| Task | Branch | Who | Owner checks |
|---|---|---|---|
| 1 Rune data | `feat/rune-data` | session, then an audit agent | |
| 2 Groups and presets | `feat/rune-groups-presets` | session, then an Opus review of the diff | test build `runes1` |
| 3 Rune ratings tab | `feat/rune-ratings-tab` | session, then an audit agent | |
| 4 Shorter Expedition page | `feat/expedition-page-shorter` | session, then an audit agent | test build `runes2` |
| 5 Share and Import | `feat/rune-share` | a Sonnet agent (pure module), session (the row in the tab), then an audit agent | |
| 6 Skill and docs | `docs/rune-presets` | a Sonnet agent, session checks | |
| 7 Final audit | `fix/rune-presets-audit` | a fresh Opus agent, session fixes | test build `runes3` |

The tasks run one after another: 2 to 5 share files. After each merge the session updates the
status in the memory note. Portable builds are made as `RELEASING.md` describes, version
`1.0.104-tonna.3-runes<N>`, and copied to `W:\outbox`.

---

### Task 1: Rune data

Nothing in the app reads these files yet, and `rune-ratings.json` stays as it is until task 2.

**Files:**
- Create: `scripts/rune-ids.mjs`, `scripts/update-runes.mjs`, `data/runes.json`, `data/rune-texts.json`,
  `public/images/expedition/runes/<id>.webp` (33)
- Create: `specs/expedition-check/runes-data.test.ts`, `specs/expedition-check/update-runes.test.ts`,
  `specs/fixtures/expedition/monster-runes.html`
- Modify: `scripts/update-rune-combinations.mjs` (imports the ids), `data/README.md`,
  `notes/EXTERNAL_RESOURCES.md`

**Interfaces (produces):**

```ts
// scripts/rune-ids.mjs
export const KNOWN_RUNES: Set<string>;            // the 34 ids, moved here
// scripts/update-runes.mjs
export interface RuneFact { id: string; symbol: string | null; normal: string[] | null; power: string[] | null }
export function parseMonsterRunes(html: string): RuneFact[];     // symbol: the image's URL
export function checkRunes(runes: RuneFact[]): string[];         // problems; empty = fit to ship
// data/runes.json      { source, fetchedUtc, runes: [{ id, normal, power }] }   sorted by id
// data/rune-texts.json { runes: { [id]: { normal, power, colour, for: { normal, power } } } }
//                      colour: "gold" | "purple" | "blue" | null
```

- Texts are the page's own lines, tags and `{}` removed, spaces collapsed, unnamed game stats
  included: Ward's numbers stand only there.
- **The id** is the title in the text (`{Volcanic Rune}`), unless the card's heading is a known rune
  itself. That covers both faults on the page without naming them: "Gasp" becomes Volcanic, and
  Bait stays Bait. When heading and title are two known runes, the text and the symbol belong to
  the other one, so Bait gets `null`. A corrected page passes unchanged.
- The last card ends at its own closing tag; after it comes the page's footer.

- [ ] **Step 1: The fixture.** The `MonsterRunes` section of the saved page
  (`.superpowers/rune-presets-kit/page/`), without `data-hover` attributes and footer.
- [ ] **Step 2: Failing tests**, `update-runes.test.ts`:

```ts
it("finds all 34 runes", () => expect(new Set(runes.map((r) => r.id))).toEqual(KNOWN_RUNES));
it("reads both texts", () => {
  expect(byId.fire.normal).toEqual(["Fire Rune", "Monsters gain:", "Extra Fire Damage", "Gain 10% of Damage as Extra Fire Damage"]);
  expect(byId.fire.power).toContain("Gain 20% of Damage as Extra Fire Damage");
  expect(byId.ward.power).toContain("maximum life % to gain as total ward [70]");
});
it("Gasp is Volcanic", () => expect(byId.volcanic.normal).toContain("Gain 15% of Damage as Extra Fire Damage"));
it("Bait does not get Power's text or symbol", () => expect(byId.bait).toEqual({ id: "bait", symbol: null, normal: null, power: null }));
it("a corrected page passes: heading Volcanic; Bait with a text of its own", ...); // checkRunes is []
it("the last rune's text ends before the page footer", ...);                      // no line of any rune matches /Copyright|Wikis/
it.each(["a missing rune", "an unknown rune", "a rune listed twice", "no Power text", "no symbol"])("refuses %s", ...); // one problem, naming the rune
it("refuses a page without the section", () => expect(() => parseMonsterRunes("<html>")).toThrow(/MonsterRunes/));
```

- [ ] **Step 3: Run** `npx --no -- vitest run --project unit specs/expedition-check/update-runes.test.ts`.
  Expected: FAIL, module missing.
- [ ] **Step 4: Implement both scripts.** Flags and output as in `update-rune-combinations.mjs`. Every
  download is checked before anything is written: symbols only from `https://cdn.poe2db.tw/`, and
  each must start with `RIFF....WEBP`. `--from-file` skips the symbols and says so. A rune that is
  gone loses its image. No changes: files left as they are.
- [ ] **Step 5: Run** the same tests. Expected: PASS. Then run the script live, with `--dry-run` first.
  Compare its symbols with the kit's 33 and report any difference.
- [ ] **Step 6: Failing data tests**, `runes-data.test.ts`, on the shipped files:
  - `KNOWN_RUNES`, the recipe table's runes, `runes.json` and `rune-texts.json` hold the same ids
  - every id except bait has a WebP image, and no image is left over
  - `for` equals the game text in `runes.json`, rune by rune; the failure names the rune and says
    "reread the wording"
  - no wording is empty; "No difference listed." is used exactly where the two game texts are equal,
    except power and bait
  - colours: gold is opulent; purple is bond, death, life, oath, power, soul, time; null is bait; the rest blue
- [ ] **Step 7: Write `rune-texts.json`** from the kit's `draft-texts.json`, with the changes the owner
  agreed to ([below](#wordings-for-the-owner)). Run. Expected: PASS.
- [ ] **Step 8: Docs.** `data/README.md`: both files, how to refresh them. `EXTERNAL_RESOURCES.md`: a row
  for the page and one for the symbols.
- [ ] **Step 9:** full check, commit "Rune data: what each rune does, and its symbol", PR, merge.

---

### Task 2: Groups and presets

The riskiest task: these rules keep the player's choices.

**Files:**
- Create: `ec/rune-groups.ts`, `ec/rune-presets.ts`; tests `specs/expedition-check/rune-presets.test.ts`,
  `rune-presets-updates.test.ts`, `specs/mounted/rune-presets.test.ts`
- Modify: `ec/rune-value.ts`, `ec/rune-display.ts`, `ec/settings-preview.ts`, `ec/settings-expedition.vue`
  (legend and samples only), `ec/WidgetExpedition.vue`, `data/rune-ratings.json`, `data/README.md`,
  `src/web/Config.ts`, `specs/mounted/boot.ts` and the existing tests of these files

**Interfaces (produces):**

```ts
// rune-groups.ts
export const RUNE_GROUPS = ["great", "good", "risky", "poor", "avoid", "neutral"] as const;
export type RuneGroup = (typeof RUNE_GROUPS)[number];
export function toGroup(value: unknown): RuneGroup | null;  // also maps renamed groups; null = unknown
export function isDanger(group: RuneGroup): boolean;        // risky, avoid

// rune-value.ts
export interface RuneRatingsFile {
  runes: Array<{ id: string; group: RuneGroup; why?: string; source?: string; confidence?: string }>;
  renamed?: Record<string, string>;                         // every old id straight to a current id
}
export interface ResolvedRune { index; runeId; group: RuneGroup; why: string | null; carriesForward; tier }
// resolveRowRunes and runesForRewardRow take `verdicts: RuneVerdicts | null` in place of the file

// rune-presets.ts
export type RuneVerdicts = ReadonlyMap<string, { group: RuneGroup; why: string | null }>; // absent = neutral
export interface RunePresets { version: 1; active: string | null; presets: StoredPreset[]; knownRunes?: string[] }
export interface StoredPreset { name: string; ratings: Record<string, string> }           // a rune not listed is neutral
export function resolvePreset(raw: unknown, file: RuneRatingsFile): RuneVerdicts;     // of the active preset
export function readPresets(raw: unknown): { locked: boolean; active: string | null; names: string[] };
export function differsFromDefault(raw: unknown, runeId: string, file: RuneRatingsFile): boolean;
export function nameProblem(raw: unknown, name: string, renaming?: string): "empty" | "taken" | "too-long" | null;
export function freeName(raw: unknown, wanted: string): string;                       // "X", "X (2)", at most 40
export function newRunes(raw: unknown, current: string[], file: RuneRatingsFile): string[];
// Edits: pure, return the new value; a locked or impossible edit returns `raw` itself.
export function selectPreset(raw, name: string | null): RunePresets;
export function createPreset(raw, name: string, file: RuneRatingsFile): RunePresets;  // a copy of the active one
export function renamePreset(raw, name: string): RunePresets;                         // these three: the active one
export function deletePreset(raw): RunePresets;
export function resetPreset(raw, file: RuneRatingsFile): RunePresets;                 // a copy of today's Default
export function moveRune(raw, runeId: string, group: RuneGroup, file: RuneRatingsFile): RunePresets;
export function addImported(raw, name: string, groups: ReadonlyMap<string, RuneGroup>): RunePresets;
export function markKnown(raw, current: string[], seen?: string): RunePresets;        // seen: one tag clicked away
```

`Config` gets `runePresets?: RunePresets` (type import only). Ratings from the config are never read or
written with `obj[key]` on a plain object: use `Object.entries` and `Object.fromEntries`, so
`__proto__` is only a name.

**In detail**

*What counts as usable.* `raw` is an object, not an array; `version` above 1 means locked. A preset is
usable when it is an object with a name that isn't blank; of two alike without regard to case, the
first. A rating is usable when `toGroup` knows it. The rest is skipped when reading and kept when
editing: edits copy the list and replace one element.

*Resolving.* No usable active preset: the file's own list, first entry per rune. Else only the preset's
entries, in two passes: those under an old id, then those under a current one, so the current id
wins. The file is asked only for `renamed` and `why`, never for a group.

*Moving.* Drop every entry whose id, after `renamed`, is this rune; add the new one unless it is
Neutral. While Default is active, first create "My preset" from it.

*Known runes.* A list that is missing, empty or not a list of strings counts as none: no tags, and the
next `markKnown` stores all current runes. `seen` is added to a list that exists.

*Looks.* `RuneName.vue` draws the frame, `rune-display.ts` says which: `runeFrame(rune)` gives the classes
of the box around name and `!` (risky: red outline; avoid: red fill, white `!`).

*Types.* `RuneVerdicts` and `RuneRatingsFile` stay in `rune-value.ts`; `rune-presets.ts` imports only their
types, and `rune-value.ts` imports nothing from it.

**What each test file catches**

| Test file | Breaks when |
|---|---|
| `rune-presets.test.ts` | an edit does the wrong thing, changes its input, or drops something unknown |
| `rune-presets-updates.test.ts` | an update of ours, or of the game's runes, changes a preset |
| `rune-ratings-data.test.ts` | the shipped Default isn't the owner's, or has a typo |
| `rune-display.test.ts` | two groups look alike, or a rune that doesn't stay raises an alarm |
| `settings-preview.test.ts` | the example rows stop following the ratings |
| `mounted/rune-presets.test.ts` | the real widget ignores a preset, changes a price, loads files while off, or Save loses presets |
| not testable here | how it looks over the game: the owner's check |

- [ ] **Step 1: Failing tests of the edits**, `rune-presets.test.ts`. Every edit test also freezes its
  input deeply, and runs once with unknown fields at each level, which must survive.
  - moving a rune stores it, also when that is its Default group; to Neutral removes the entry and those
    under its old ids; to the group it is in: `raw` itself
  - a move while Default is active creates and selects "My preset", holding all of Default plus the move, or "My preset (2)" when taken
  - New copies the active preset, unknown entries included, and selects it; from Default it lists every
    rune Default rates
  - Rename keeps the preset selected; Delete selects Default; Reset gives Default's ratings
  - names: trimmed, 40 characters at most counted as code points, unique without regard to case,
    "default" taken; `freeName` cuts the name so the number fits
  - `addImported` stores exactly the groups given, without the neutral ones, and selects it
- [ ] **Step 2: Failing tests of updates**, `rune-presets-updates.test.ts`: one per row of the spec's
  "What happens when things change", each as old file, saved config, new file, expected verdicts.
  For presets made by a move, by New and by import alike: with every group in Default changed, and with
  Default emptied, the verdicts' groups and `formatShare`'s input are the same as before.
  And: rename, move, then to Neutral: the old id's entry is gone. An older app's shape with
  `version: 2` gives Default, locked, every edit returns `raw`. `newRunes` is empty without a list,
  and for a renamed rune; `markKnown` with no current runes returns `raw`.
- [ ] **Step 3: Failing table of damaged values:** `undefined`, `null`, `5`, `"x"`, `[]`, `{}`, `presets: null`,
  a preset without a name, without ratings, two of the same name (first wins), ratings of `null`,
  numbers and arrays, a `__proto__` rune and preset, an `active` that isn't there. For each:
  nothing throws and `raw` is unchanged. Without a usable active preset the verdicts are Default's; what
  is unusable inside one is neutral. An edit works afterwards.
- [ ] **Step 4: Run** `npx --no -- vitest run --project unit specs/expedition-check/rune-presets`. Expected: FAIL.
  **Implement** the two modules. Expected: PASS.
- [ ] **Step 5: The shipped Default.** `rune-ratings.json`: `rating` becomes `group`, `dangerous` goes, the
  groups are the owner's (spec, "The groups"). Bloodletting and toxic get an honest `why` with
  source "owner's judgement, 2026-12-29". `_suggestedLadder` and `_unrated` go; the notes and
  the data README are brought in line. `rune-ratings-data.test.ts`: exactly the owner's groups, valid
  groups, no rune twice, every rated rune known, `renamed` leads from an unknown id to a known one.
- [ ] **Step 6: Looks.** `rune-display.ts`: classes per group from the spec's table; `!` from `isDanger`;
  `poor` stays orange, `avoid` is filled red. The tooltip shows `why` only while the rune is in our
  group: `resolvePreset` returns `why: null` otherwise. Tests: classes and `!` of all six groups when
  gilded; all six look the same when plain or unread.
- [ ] **Step 7: Settings samples.** `settings-preview.ts` rows hold rune ids and slots only;
  `previewRow(row: PreviewRow, verdicts: RuneVerdicts | null): PreviewRow` fills in the groups. The legend
  uses the new groups until task 4 removes it.
- [ ] **Step 8: The widget.** `WidgetExpedition.vue`: one computed, null while tracking is off or the file
  is loading, else `resolvePreset(AppConfig().runePresets, file)`. A file that failed to load is
  `{ runes: [] }`, so a preset still applies.
- [ ] **Step 9: Failing mounted tests.** `boot()` gets `files?: Record<string, unknown>` (served by the fake
  `fetch` by file name), `prices?` for the mocked feed, and `runePresets?`. Tests, on the widget's DOM:
  - a preset's Avoid shows filled red with `!`; without the ratings file too
  - the config broadcast after a Save changes the colours without a new scan
  - a rune saved under its old id shows its choice, through `renamed` in the file the widget fetched
  - the same scan gives the same price texts and price colours with Default, a preset, damaged
    presets, and tracking off
  - tracking off: no fetch of `rune-ratings.json`, `runes.json` or `rune-texts.json`
  - Save sends one `save-config` with `runePresets` intact, unknown fields included
- [ ] **Step 10:** run, full check, ledger row for `Config.ts`. `rune-replay.test.ts` and `main`'s detection
  scores are unchanged.
- [ ] **Step 11: Opus review** of the diff against the spec: can any update, rename, damaged file or older
  app lose a choice? Findings handled, commit "Rune groups, and presets that updates can't overwrite",
  PR, merge.
- [ ] **Step 12: Test build `runes1`.** Owner, in game: the new Default (Oath as before; Bloodletting and
  Toxic orange; Life and Wisdom white), prices as before. The tab doesn't exist yet, so to try a
  preset: quit the app, add this to `config.json` beside `"widgets"`, start:
  `"runePresets":{"version":1,"active":"Storm sorcerer","presets":[{"name":"Storm sorcerer","ratings":{"opulent":"great","power":"great","bond":"good","death":"good","rebirth":"good","time":"good","oath":"risky","bloodletting":"poor","toxic":"poor","tempest":"avoid","vision":"avoid"}}]},`

---

### Task 3: The Rune ratings tab

**Files:**
- Create: `ec/rune-info.ts`, `ec/rune-drag.ts`, `ec/settings-rune-ratings.vue` (the tab), `ec/RuneChip.vue`,
  `ec/PresetMenu.vue`, `ec/PresetBar.vue`; tests `specs/mounted/rune-ratings-tab.test.ts`,
  `specs/mounted/rune-drag.test.ts`, `specs/expedition-check/i18n-keys.test.ts`
- Modify: `src/web/settings/SettingsWindow.vue` (two lines), `ec/rune-value.ts` (export `fetchJson`),
  `app_i18n.json`, `LOCAL_DIVERGENCE.md`

**Interfaces:** consumes `rune-texts.json` and all of task 2's `rune-presets.ts`. Produces:

```ts
// rune-info.ts
export interface RuneInfo { id: string; normal: string; power: string; colour: "gold" | "purple" | "blue" | null; image: string | null }
export function loadRuneInfo(): Promise<RuneInfo[]>;   // alphabetical, fetched once; [] when the file failed

// rune-drag.ts; call it in setup
export function useRuneDrag(onDrop: (runeId: string, group: RuneGroup) => void): {
  dragged: Ref<string | null>;                         // null until the mouse has moved 4 px
  over: Ref<RuneGroup | null>;                         // the row under the pointer
  position: Ref<{ x: number; y: number }>;             // for the name that follows the pointer
  start(runeId: string, e: MouseEvent): void;          // on mousedown
};

// settings-rune-ratings.vue: defineProps(configProp<ExpeditionWidget>())
// RuneChip.vue:   props { rune: RuneInfo; group: RuneGroup; differs: boolean; isNew: boolean; selected: boolean }
// PresetMenu.vue: props { config: Config }             only the <select>; task 4 uses it too
// PresetBar.vue:  props { config: Config; file: RuneRatingsFile }
```

No component declares emits. `RuneChip`'s root is one element, so the tab puts `@mousedown`, `@click`,
`@keydown` and `@mouseenter` straight on it. Task 5 adds a `runes: string[]` prop to `PresetBar`
for Import, and passes it from the tab.

**In detail**

*The menu entry.* One import, and `[[SettingsExpedition, SettingsRuneRatings]]` in `menuByType`. The entry
follows the widget's type, not its settings, so it shows with tracking on and off. The window opens
on the first page, as now. The menu text is `t(component.name)`, so the tab needs a plain `<script>`
with `name: "expedition_check.ratings_name"`, as `settings-expedition.vue` has.

*Dragging: plain mouse events*, not native drag and not `vuedraggable`. The green region box already drags
this way over the game (`startDrag` in `settings-expedition.vue`), and mouse events can be tested here.
Nothing in the app uses native drag: both `vuedraggable` lists set `force-fallback`, which turns it off;
the history doesn't say why. No code was found that blocks native drag, but nothing proves that it
works in the see-through overlay window. `vuedraggable` moves elements itself, while our rows are
computed from the preset.

*How a drag runs.* `start` takes the left button only and listens on `document` for `mousemove` and
`mouseup`. The row is `target.closest("[data-group]")` of the event. It ends without a drop on: mouseup
outside a row, `keydown` Escape, window `blur`, a `mousemove` with `buttons === 0`, unmount. Blur is
the one that counts in the overlay: Escape there closes the overlay, and the page never sees the
key (`handleExtraCommands` in `main/src/windowing/OverlayWindow.ts`).
- Don't call `preventDefault` on mousedown: it would stop the name field from losing focus. Use
  `select-none` against text selection.
- Use `removeEventListener`: `boot.ts` drops the options of `addEventListener`, so `{ once }` does nothing in tests.
- The name that follows the pointer is `fixed` and `pointer-events-none`, inside the tab and not
  teleported, so it is hidden together with the window.

*Click.* Dragging is the only way to move a rune (spec, owner). A click, Enter or Space only keeps the
rune's explanation in the box and removes its "new" tag.

*Who owns what.* The tab loads the files and holds the drag, the clicked and the pointed-at rune.
`PresetBar` holds the typed name and the open question. The presets are only in `config.runePresets`,
the settings window's copy: nobody keeps a second copy or watches it.

*Writing.* Always `props.config.runePresets = edit(props.config.runePresets, ...)`, without a check. A refused
edit gives back the same value, which Vue ignores. `undefined` only comes back when nothing was stored;
Save goes through JSON, which drops it.

*Loading.* The tab waits for `loadRuneInfo()` and `loadRuneRatings()` together. Then one of:

| State | When | Shows |
|---|---|---|
| loading | not both answered | the title |
| failed | no rune infos, or `file.runes` is empty | the title and the message; no preset row, no groups. Both loaders keep a failure until the app restarts, so the text says that |
| locked | `readPresets(raw).locked` | the message; Default's ratings; no drag; the whole preset row disabled |
| ready | otherwise | everything |

*Known runes.* `markKnown(raw, ids)` runs once, when both files have loaded, not in failed or locked. It writes
to the copy, so nothing is saved until the player presses Save, on any page; Cancel drops it. After a
click or a move: `markKnown(raw, ids, id)`.

*Rune data.* `loadRuneInfo` reads `rune-texts.json` only. **Differs from the spec**, which also loads
`runes.json`: that file would add nothing the tab shows, and a data test already keeps the ids of the
two equal. `image` is null when `colour` is null; only Bait has neither.

*The preset menu.* The options' values are positions: 0 is Default, then `readPresets().names`. **Not
`null`** as planned before: Vue 3.2 compares option values as text, so a preset called "null" would
show as Default. A hand-made preset called "Default" works too.

*Typing a name.* New opens an empty field, Rename one with the current name.
- Enter or OK: a good name is used; a taken or too long one shows why and stays open; an empty
  one closes the field.
- Leaving the field and its two buttons (`focusout` on their wrapper, `relatedTarget` not inside it): a good
  name is used, any other is dropped. The browser does this before the click on Save arrives, so
  Save needs no change. It also covers starting a drag, or opening another page.
- Escape and the row's Cancel drop it. In the overlay Escape closes the overlay instead, so there a
  good name is used, in the copy only. Dropping it would also lose names on Alt+Tab.
- Closing sets the state first, so a `focusout` from the field's removal does nothing.

*A move while Default is active* shows `preset_made` with the new preset's name under the preset row, for as
long as that preset is the active one.

*Looks* as in the mockup: rows, chips, colour dot, blue dot, "new", and the 7 rem box at the bottom
(sticky). Sizes in rem, since the window grows with the font size setting. The chip is a
`<span role="button" tabindex="0">`. The box shows the pointed-at rune or group, else the clicked rune, else the
hint; it doesn't change during a drag. Leave room at the right of the preset row for Share and Import.

*Texts*, all at the end of the `expedition_check` block, English only as today:

| Keys | Texts |
|---|---|
| `ratings_name`, `ratings_title`, `rune_normal`, `rune_power` | Rune ratings · Drag runes to rate them #RateMyRunes · Normal · With Power |
| `ratings_off` | Rune tracking is off, so these ratings are not shown in game. |
| `ratings_failed` | The rune data could not be loaded. Restart the app to try again. |
| `ratings_locked` | Your presets were saved by a newer version of the app. Update the app to use them. |
| `ratings_hint`, `ratings_new`, `ratings_differs` | Point at a rune to see what it does. · new · Changed from Default |
| `group_<id>` | Great · Good · Risky · Poor · Avoid · Neutral (the `!` comes from `isDanger`) |
| `meaning_<id>` | the "Meaning" column of the spec's "The groups", with a full stop |
| `preset`, `preset_default`, `preset_name` | Preset · Default · Name |
| `preset_` + `new`, `rename`, `delete`, `reset`, `ok`, `cancel`, `yes`, `no` | New · Rename · Delete · Reset · OK · Cancel · Yes · No |
| `preset_taken`, `preset_too_long` | There is already a preset called "{0}". · At most 40 characters. |
| `preset_ask_delete`, `preset_ask_reset` | Delete "{0}"? · Make "{0}" a copy of Default again? |
| `preset_made` | Default stays as it is. Your change is in a new preset, "{0}". |

**What each test file catches**

| Test file | Breaks when |
|---|---|
| `rune-drag.test.ts` | an aborted drag still drops, a click counts as a drag, or listeners stay behind |
| `rune-ratings-tab.test.ts` | an edit doesn't reach Save, something is saved without the player, or a failed load or newer version can be edited |
| `i18n-keys.test.ts` | a text is missing, or left over |
| only by looking | dragging in a real window, the real order of focus and click, fit without scrolling, colours |

happy-dom, checked: mouse and focus events work, and `focus()` on another element gives `focusout` with
`relatedTarget`. But `click()` doesn't move the focus, so tests call `button.focus()` and then `button.click()`.
Its `DragEvent` ignores `dataTransfer`, and it has no layout.

- [ ] **Step 1: Failing tests of the drag**, `rune-drag.test.ts`: a small component with two `[data-group]` rows
  and one rune. A move of 3 px then mouseup: no drop, `dragged` stays null. A drag to the other row:
  `onDrop` once, with rune and group; `over` follows the pointer. Each way of ending listed above: no drop,
  `dragged` and `over` null, and a later mouseup on a row does nothing. Right button: nothing.
- [ ] **Step 2: Run** `npx --no -- vitest run --project mounted specs/mounted/rune-drag.test.ts`: FAIL. **Implement**: PASS.
- [ ] **Step 3: Try it, at most half an hour.** Add the menu entry and a bare tab: six rows, a few names.
  Start the app with the `run-app` skill. In browser mode: drag, release outside the rows, outside
  the browser window, press Escape. Then the overlay window, if it opens without the game; it
  attaches by window title, so `windowTitle` set to another open window may do (not tried). If it doesn't
  open, write that down and go on. If mouse dragging fails: `vuedraggable` with `force-fallback`,
  `:sort="false"`, one shared `group` and `revertOnSpill` (without it, a release outside the rows still moves
  the rune). Then stop and tell the session, as steps 1 and 4 change. The result goes in a comment.
- [ ] **Step 4: Failing tests of the tab**, `rune-ratings-tab.test.ts`. Boot with the shipped `rune-ratings.json` and
  `rune-texts.json` in `files`, `openWidgetSettings`, click the menu entry. Texts show as their keys. Runes are
  found by `data-rune`, rows by `data-group`.
  - "is second in the menu, tracking on or off"; `ratings_off` shows only when off
  - "shows all 34 runes in Default's groups, alphabetical"
  - "a drag on Default makes My preset": the rune is in its new row with the blue dot, `preset_made` shows,
    `saves()` is empty. Save: one save; `runePresets` holds Default's ratings and the move
  - "Cancel leaves the presets as they were", after a move and after Delete
  - "a drop on its own row or outside changes nothing": `configClone.runePresets.presets` is empty
  - "opening the tab saves nothing": Cancel: no save, no `runePresets` in `config()`. Save: `knownRunes` has
    34 ids, `active` is null, `presets` is empty
  - New, Rename, Delete, Reset through their buttons; No on a question changes nothing; Rename,
    Delete and Reset are disabled on Default
  - "Save keeps a name being typed": focus and click Save: saved under that name. Empty or taken: the
    other changes are saved, no preset is added
  - Enter on a taken name: `preset_taken`, still open. Escape and Cancel: closed, nothing added
  - "a preset called null, or Default, can be selected and is shown as selected"
  - "new" tag: none at the first visit; with `knownRunes` lacking `fire`, only Fire has it; gone after
    a click, and after a move; still there after Cancel and opening again
  - "a failed file", each of the two in turn: `ratings_failed`, no runes, no preset row; Save stores no
    `runePresets`
  - "a newer version": `ratings_locked`, a drag does nothing, buttons and menu disabled, Save leaves the
    value as it was
  - the box: the hint; a pointed-at rune's name, both texts and image; a clicked one stays; Bait without
    image; a group's meaning
- [ ] **Step 5: Run**: FAIL. **Implement** `rune-info.ts`, the three parts, the tab and the texts: PASS.
- [ ] **Step 6: `i18n-keys.test.ts`** (project `unit`) reads `ec/*.vue` and `ec/*.ts` as text. A key counts as used when it
  stands there as a whole string, `":key"` with any quote, or as `expedition_check.key`. Keys built at run time
  are listed in the test, each with its file: `fit_good` and `fit_bad` (`RegionGuide.vue`), `ocr_status_*`
  (`scan-status.ts`), `legend_*` (`settings-preview.ts`), `group_*` and `meaning_*` (from `RUNE_GROUPS`). Tests: every used
  or listed key exists; every key is used or listed. Today's keys pass. See it fail once each way.
- [ ] **Step 7: Look at it** in browser mode at 1920x1080: all 34 runes and the box without scrolling, with
  Default, with a preset with a 40-character name, and with 25 runes in one row (the box
  must stay in view). Type a name and click
  Save with the real mouse: it is kept. Screenshot to the owner.
- [ ] **Step 8:** full check. Ledger: row 3 (the `expedition-check` case lists two pages), row 4 (the new texts).
  Commit "Rate runes by dragging them", audit, PR, merge.

**Not verified until the owner plays:** dragging over the running game (test build `runes2`), and leaving the overlay
in the middle of a drag or a name.

---

### Task 4: The shorter Expedition page

**Files:**
- Modify: `ec/settings-expedition.vue`, `ec/settings-preview.ts`, `SettingsWindow.vue` (one attribute), `app_i18n.json`,
  `scripts/doc-images/images.mjs`, `guides/expedition-price-check.md`, `LOCAL_DIVERGENCE.md` (row 3),
  `docs/reference-images/Expedition{Settings,RuneDisplay,SetupStep3}.png`
- Test: `specs/mounted/expedition-page.test.ts`, `specs/expedition-check/settings-preview.test.ts`,
  `specs/expedition-check/i18n-keys.test.ts`
- Also `SettingsSection.vue` (the title's size). Unchanged: `PresetMenu.vue`, `PreviewPicker.vue`

**Interfaces:**

```ts
// settings-expedition.vue; imports SettingsRuneRatings from "./settings-rune-ratings.vue"
defineEmits<{ (e: "openPage", page: Component): void }>();
// SettingsWindow.vue, on <component>:  @open-page="selectedComponent = $event"

// settings-preview.ts (PREVIEW_ROWS and previewRow() stay as they are)
export const RUNE_CARD_ROWS: PreviewRow[];   // PREVIEW_ROWS[0], [1]
export const PRICE_CARD_ROWS: PreviewRow[];  // PREVIEW_ROWS[1], [2], [0]: green, yellow, red, as in the mockup
export const NAME_PREVIEW_ROW: PreviewRow;   // today's "2x regal orb"; replaces NAME_PREVIEW_ROWS
// deleted: RUNE_LEGEND
```

**In detail**

*Opening the tab.* The template assignment sets the window's `shallowRef`, and the menu entry lights up because it is
the same component object. `configClone` is only replaced when the window is shown or hidden, so unsaved changes
stay. No circular import: the ratings page imports nothing of this one. Every page gets the listener. All 17 pages
were parsed: all but this one have a single `div` root, so Vue 3.2.37 attaches it as an unused DOM listener, without
a warning. This page has two roots (`div`, `Teleport`), so it must declare the emit, or Vue warns.

*The preset row* is under the rune cards: the label "Rune preset", `<PresetMenu :config="props.config" />`, and a
green button (the classes of Reset region) "Edit rune ratings". **Hidden while Off, as in the mockup.** The cards
show the preset's colours whether tracking is on or off. `PresetMenu` needs only `config.runePresets`, not the
ratings file: it works before the file has loaded and when it failed. When locked it is disabled and shows Default.

*Example rows.* Name cards: one row each, `NAME_PREVIEW_ROW`. Its name is short, so "With name" isn't cut off (the
mockup's long name would be). Colour cards: `PRICE_CARD_ROWS`, price only. Off: none. The other two rune cards:
`RUNE_CARD_ROWS` through `previewRow()`, following the name and colour settings. **The mockup shows other rows**
(wisdom and "2x orb of chance"). Under Default those have only one coloured gold-framed rune, Oath. Ours show
Great (opulent), Risky (oath) and Neutral (wisdom), and plain grey runes in both rows. `runeRows` keeps its
computed, so a preset change shows at once.

*Layout.* The two price pickers sit directly in the "Prices" section, without wrapper `div`s or questions. Each
gets `:aria-label`, which lands on its `radiogroup`; so does the rune picker (`section_runes`). The rune section's
title gets the size of the others (owner, 2026-12-29) and keeps its "experimental" mark: `SettingsSection.vue`
drops the larger size.

**Inventory of today's page.** It has no links.

| Today | Then |
|---|---|
| "Setup"; hotkey field | stays; label "Scan Runeshape panel" → "Scan hotkey" |
| Reset region | stays |
| "Fit the green box tightly around the reward rows, then Save." | "Fit the green box tightly around the rewards." |
| OCR status (three texts) | stays |
| "Region tips and exact values", `RegionGuide`, x, y, width, height | stays |
| Green box, its label, the guide while dragging | stays |
| "What each row tells you" | "Prices" |
| "Did it read the row correctly?", "What is it worth?" | gone |
| "Price only"; "With name" + "to double-check" | stays; the sub text goes |
| "Coloured" + "best is green"; "Plain" | "Coloured by value", no sub text; "Plain" stays |
| "Rune tracking" + "experimental" | stays |
| Yellow "Fiddly: ..." line | gone |
| "Which runes do I get?", the rule sentence | gone |
| "No runes", with one example | "Off", without |
| "Only the runes that stay" | "Gold-framed runes", sub "they last for the rest of the chain" |
| "Every rune" + "in the order the game shows them" | "Every rune", sub "grey ones only affect this Remnant" |
| Legend, six lines, with its "runes ?" | gone; the guide's table explains them. The widget still shows "runes ?" |
| "These ratings are opinions, not game data." | gone. **Not in the spec's "Gone" list**; the mockup lacks it, the guide says it |
| (new) | "Rune preset" menu, "Edit rune ratings" |
| "Scanning", checkbox, "experimental", "Scan every ... seconds" | stays |
| "No hotkey needed, but scans the screen all the time while the game runs." | "Scans the screen all the time while the game runs." |
| "Troubleshooting", "Show the text OCR read" | stays |

*Texts* (`expedition_check`, English only; put new keys beside the ones they replace, not at the block's end):

| Change | Keys |
|---|---|
| new value | `scan_key`, `region_hint`, `section_display` ("Prices"), `colors_rank`, `runes_off`, `runes_gilded`, `runes_all_sub`, `continuous_scan_notice` |
| new | `names_label` "Reward name", `price_label` "Price colour", `runes_gilded_sub`, `rune_preset` "Rune preset", `edit_ratings` "Edit rune ratings" |
| deleted | `ask_names`, `ask_price`, `ask_runes`, `names_shown_sub`, `colors_rank_sub`, `runes_fit`, `runes_rule`, `rune_ratings_notice`, `legend_great`, `legend_dangerous`, `legend_rated`, `legend_unrated`, `legend_plain`, `legend_unread` |

`runes_unread` stays: `ExpeditionRow.vue` shows it.

**What each test file catches**

| Test file | Breaks when |
|---|---|
| `expedition-page.test.ts` | the tab doesn't open or loses changes, a setting writes another field, examples ignore the preset, or Vue warns |
| `settings-preview.test.ts` | the two card rows no longer tell the modes and groups apart |
| `i18n-keys.test.ts` | a text is missing, or a dead one is left |
| only by looking | layout, names cut off, the scroll position after "Edit rune ratings", the doc images |

- [ ] **Step 1: Failing tests of the rows**, `settings-preview.test.ts`. Delete the legend test. "the rune cards show a
  great and a dangerous gold-framed rune": the gilded groups of `RUNE_CARD_ROWS` under Default contain `great`,
  `risky` and `neutral`. "each rune card row has a plain and a gilded rune". "the colour cards show three prices,
  best first": classes green, yellow, red. The short-name test checks `NAME_PREVIEW_ROW`. The other tests stay.
- [ ] **Step 2: Failing mounted tests**, `expedition-page.test.ts`. The real page is already unmocked there; the existing
  test stays. Pass `rune-ratings.json` and `rune-texts.json`. Buttons and texts are found by their keys.
  - "Edit rune ratings opens the tab and keeps unsaved changes" (`trackRunes: true`): click "Price only", click the
    button: `ratings_title` shows, `saves()` is empty. Click the menu's `name` entry: the card is still checked.
    Save: `rewardNames` is `hidden`.
  - "no Vue warning about the page event": spy on `console.warn`, open both pages and use the button: no call
    mentions `openPage`.
  - "the preset menu recolours the examples at once; only Save changes the widget" (`trackRunes: true`, preset
    "Storm"): choose Default (`selectedIndex` + `change`): opulent loses `bg-red-800`; `config().runePresets.active`
    is still "Storm". Save: the saved `active` is null.
  - "with tracking off, the examples follow the preset and there is no menu or button"; clicking the gilded card
    brings both.
  - "Off has no example": rows per rune card are 0, 2, 2.
  - "the menu works when the ratings file failed"; "is disabled for a newer version".
  - "every setting still writes its field", then Save and check `lastSaved()`: hotkey (`keyup` with code F9 on
    `input.font-poe`), Reset region, one of x/y/width/height, names, price colour, off / gilded / all (`trackRunes` and
    `runeDisplay`), continuous scan, interval (seconds to `pollIntervalMs`), raw OCR.
- [ ] **Step 3: Run** both files: the new tests FAIL, except those on settings that already work. **Implement**
  `settings-preview.ts`, the page, the attribute and the texts: PASS. Delete the `settings-preview.ts` entry of
  `BUILT` in `i18n-keys.test.ts`; that test passes, so no dead text is left.
- [ ] **Step 4:** look at it in browser mode (`run-app`), at the top and scrolled down; the tab opens at its top; no Vue
  warning on any settings page. Screenshot to the owner.
- [ ] **Step 5: Images and guide.** In `images.mjs`: `section("What each row tells you")` → `section("Prices")` (the
  `children[1]`, `[2]` indexes still fit), and in `ExpeditionRuneDisplay.png` wait for the "Edit rune ratings" button
  instead of `/no opinion recorded/i` (already stale today). Fix both comments that mention the legend. Render
  `--only ExpeditionSettings.png` and `--only ExpeditionRuneDisplay.png`; `ExpeditionSetupStep3.png` needs a game
  screenshot from the owner (`--background`). In the guide: "Each question is answered by a picture" goes; "No runes"
  → "Off"; "Only the runes that stay" → "Gold-framed runes"; new alt text "Rune tracking choices and the preset menu";
  one bullet on the preset menu and "Edit rune ratings". Keep the table's `runes ?` row ("The frames could not be
  read, so check the game.") and the sentence that ratings are opinion: they replace the legend.
- [ ] **Step 6:** full check. Ledger row 3: `SettingsWindow.vue`'s `<component>` also has the `@open-page` listener.
  Commit "Expedition settings: less text, a preset menu", audit, PR, merge.
- [ ] **Step 7: Test build `runes2`.** Owner, in game: drag runes with the game behind the window, Save,
  scan; switch preset, scan; quit and start, all still there; Oath, Avoid and Great told apart at a glance.

**Owner, 2026-12-29:** yes to this plan: no preset menu or button while tracking is Off, our two example rows,
the "Rune tracking" title in the normal size. The screenshot for `ExpeditionSetupStep3.png` comes later.

**Not verified until the owner plays:** how the page looks over the running game.

---

### Task 5: Share and Import

**Files:**
- Create: `ec/rune-share.ts`, `specs/expedition-check/rune-share.test.ts`, `specs/mounted/rune-share.test.ts`
- Modify: `ec/PresetBar.vue`, `ec/settings-rune-ratings.vue` (passes `:runes="ids()"`), `app_i18n.json`
- Ledger row 4 stays true if the new keys go at the end of the `expedition_check` block.

**Interfaces (produces):**

```ts
// rune-share.ts. Pure. Imports toGroup/RuneGroup, cleanName and MAX_NAME, and the RuneVerdicts type.
export const SHARE_MAX_TEXT = 4000;
export function formatShare(name: string, verdicts: RuneVerdicts): string;
export function parseShare(text: string, current: string[], renamed: Record<string, string>):
  | { ok: true; name: string; groups: Map<string, RuneGroup>; skipped: string[] }
  | { ok: false; error: "not-a-preset" | "newer" | "empty" | "too-long" };

// PresetBar.vue: props { config: Config; file: RuneRatingsFile; runes: string[] }
```

**The draft** (`.superpowers/rune-presets-kit/rune-share.mjs`): its 17 tests pass. Keep the output lines, the link line,
the refusal order, `skipped`, "Imported preset" for an empty name, and first preset only. Run against it, these fail:
a header inside a line; `**`, backticks, `>`, `&gt;`, zero-width characters (all `not-a-preset`); line breaks turned into
spaces (`empty`); a comma continuing a line (the next line is lost); chat after the groups (`Good: bond` is imported);
`v1.1` (`not-a-preset`, must be `newer`). Its `formatShare` also writes any id, so an id holding a line break adds a line.

**Decisions**

*Writing.* The five groups always, ids sorted, `-` when empty, Neutral never. Only ids matching
`^[a-z][a-z0-9_-]{0,29}$` (a test holds every shipped id to it). The name goes through `cleanName`, then 40 code points.
Default is shared under the name "Default", from `resolvePreset`, so the reader gets "Default (2)".

*Reading, in this order.*
1. Over 4000 characters (`text.length`): `too-long`, before any other work.
2. Remove `\p{Cf}`, backticks and `**` everywhere. Split into lines, trim, remove leading `>` and `&gt;` marks.
3. Header: `#RateMyRunes\s+v([\d.]{1,12})\s*:` anywhere in a line, any case. `1` is read. A number starting with 0, or
   no number: `not-a-preset`. Any other (`1.1`, `2`): `newer`.
4. Lost line breaks: split the lines after the header before ` Great:` (and the other four labels) and before ` //`.
   Split the header line too, but only when the next non-blank line is no group line, so a name keeps "Great:".
5. A line ending in a comma takes the next non-blank line, unless that one is a header, starts `//` or has a known label.
6. A group line is one word, a colon, the rest. A known label not yet seen always counts. An unknown label counts when
   each comma item is a single word: its label is reported. Everything else is no group line.
7. Stop at `//`, at a second header, and, once a known group line was read, at a line that is no group line or repeats a
   label. Blank lines never stop. A repeated label is what catches chat like `Good: luck`.
8. No known group line: `empty`. A line with `-` counts, so an empty preset imports.

*Ids.* Lowercased. Old ids are looked up with `Object.entries(renamed)`, never `renamed[id]`. Then `current`, then "first
time counts". `skipped` holds what was typed, each once, cut to 30 code points. Groups are a `Map`, never a plain object.
No pattern nests a repeat, and the length is checked first.

*Copying.* `await navigator.clipboard.writeText(text)` inside `try`, which also covers a missing `navigator.clipboard`.
The page is `http://localhost` (secure context), main sets no permission handler, and the click has focused the window.
The renderer has never used this API, so **it is unproven in the overlay**. On failure the text shows in a read-only
box, focused and selected. No `execCommand`. Main's `editMenu` gives Ctrl+C, Ctrl+V and Ctrl+A in the overlay.

*The box* replaces the preset row, as in the mockup: a label, a `textarea` (9 rows, `w-full select-text font-mono
text-xs`, `spellcheck="false"`, **no `maxlength`**, which would cut silently), then the buttons and the message.
- Import view: Import, Cancel. Share view: Close; the text is a computed value, so it can't go stale after a drag.
- Paste is the browser's own. No paste handler, no clipboard read. Enter makes a new line; only the button imports.
- Escape: closes it in browser mode (`@keydown.esc.stop.prevent`). In the overlay Escape closes the overlay, and the box
  and its text are still there on return (the window is hidden with `v-show`).
- **Leaving it keeps it**, unlike the name field: the player goes to Discord to copy. No `focusout` here.
- Cancel drops the text. Save drops text that was not imported (Import is the action). Opening another page drops it.
- While it is open the menu and the other buttons are gone, so no typing or asking state can overlap. Drags still work.
- An error keeps the box and the text, and goes away on the next input.
- The tab may scroll while the box is open. Without it, the runes must still fit: Share and Import go at the right of the
  preset row (`ml-auto`). Update the style comment that reserves that room.

*Buttons.* Share works for Default. Both are disabled when locked. A failed load shows no preset row, as today.

*Importing.* `props.config.runePresets = addImported(raw, result.name, result.groups)`. Nothing else. `addImported`
already picks a free name ("(2)", "default" taken, cut to 40) and selects it. The message shows the name from
`readPresets(...)` afterwards, not `result.name`. `knownRunes` is untouched.

*Messages* sit under the preset row, yellow, `break-words`. Each is kept with the preset it was said about and shows
only while that preset is active. A click on any button of the row clears it. At most five skipped items are listed.
Map the four errors to keys with a literal object of `":share_..."` strings, so `i18n-keys.test.ts` sees them.

*Texts* (`expedition_check`, English only):

| Key | Text |
|---|---|
| `preset_share`, `preset_import`, `preset_close` | Share · Import · Close |
| `share_paste_label`, `share_yours` | Paste a shared preset · Your preset |
| `share_copied` | Copied. Paste it anywhere to share it. |
| `share_copy_hint` | Press Ctrl+C to copy. |
| `share_not_a_preset` | This isn't a shared preset. It should start with #RateMyRunes. |
| `share_newer` | This preset was made with a newer version. Update the app to import it. |
| `share_empty` | This preset has no ratings in it. |
| `share_too_long` | This text is too long to be a preset. |
| `share_imported` | Imported "{0}". |
| `share_skipped`, `share_skipped_more` | Skipped: {0}. · Skipped: {0} and {1} more. |

*Round trip.* Share then Import gives the same groups for Default, a full preset and an empty one. Old ids come out as
current ones. **A rune this version doesn't know is written by Share, then skipped and named by Import** (spec: unknown
runes are skipped). The original preset keeps it. A rating in an unknown group is not written: it shows as Neutral here.

**Build steps**

- [ ] **Step 1: Failing tests**, `specs/expedition-check/rune-share.test.ts`. Port the 17 draft tests (`ratings` object
  becomes the `groups` map; `formatShare` takes verdicts). Then `it.each` over this table.
  `H` = `#RateMyRunes v1: X\n`; current = all shipped ids; renamed = `{ gale: "tempest" }`.

| Test name | Input | Expected |
|---|---|---|
| a header inside a line | `look: #RateMyRunes v1: X\nGreat: fire` | name X, fire great |
| bold and backticks | `**#RateMyRunes v1: X**\n` then `` `Great: fire` `` | name X, fire great |
| quoted | `> #RateMyRunes v1: X\n> Great: fire`, and the same with `&gt; ` | fire great |
| zero-width | `\u200b#RateMy\u200bRunes v1: X\nGreat\u200b: fi\u200bre` | fire great |
| a comma continues | `H Avoid: tempest,\nvision` | both avoid |
| a comma before the link | `H Avoid: tempest,\n// Made with x` | tempest avoid, skipped [] |
| lines lost | `#RateMyRunes v1: Storm Great: opulent Good: - Avoid: tempest // Made with https://x y` | name Storm, two runes, skipped [] |
| a name with a label | `#RateMyRunes v1: Great: build\nGreat: fire` | name "Great: build" |
| chat repeats a label | `H Great: fire\nGood: -\nGood: oath` | oath absent |
| chat ends it | `H Great: fire\nnice one\nAvoid: oath` | oath absent |
| chat with a colon | `H Great: fire\nme: thank you all\nAvoid: oath` | oath absent, skipped [] |
| after the link | `H Great: fire\n// x\nAvoid: oath` | oath absent |
| blank lines, fences | a `formatShare` text, blank lines between, in ``` fences | same groups |
| unknown group | `H Great: fire\nMythic: power\nAvoid: oath` | two runes, skipped ["Mythic"] |
| `v1.1`, `v2`, `v10` | header and `Great: fire` | `newer` |
| `v0`, `v.`, no number | the same | `not-a-preset` |
| 4000 and 4001 characters | `H Great: fire` padded with a chat line | ok, `too-long` |
| an old id | `H Avoid: gale` | tempest avoid, skipped [] |
| old and new id | `H Great: tempest\nAvoid: gale`, and swapped | tempest once, first line wins, other id skipped |
| object keys | `H Great: constructor, __proto__, toString` | groups empty, three skipped |
| renamed is no prototype | renamed `{}`, `H Great: constructor` | skipped, no throw |
| hostile long input | 3900 spaces, commas, `>` or `#RateMyRunes ` repeated | returns, never throws |

  Also: "an id that could break a line is not written" (`"a\nAvoid: oath"`, `"a, b"`: the text has 7 lines and reads back
  without them); "the name is one line, 40 code points"; "every shipped id can be written".
- [ ] **Step 2: Failing round trip**, same file: "500 seeded presets keep their groups, also after a paste" (a small seeded
  generator in the test; all runes and groups; names with emoji, `:`, `<b>`, `{0}`, `__proto__`, 90 characters).
  Damage: CRLF, `> `, `&gt; `, fences, `**` per line, zero-width characters, breaks turned into spaces, chat before and
  after. "Default, a full and an empty preset round trip" through `resolvePreset`, the two functions and `addImported`.
  "a preset with an unknown rune: the rest arrives, the rune is named".
- [ ] **Step 3:** run `npx --no -- vitest run --project unit specs/expedition-check/rune-share.test.ts`: FAIL.
  **Implement**: PASS.
- [ ] **Step 4: Failing mounted tests**, `specs/mounted/rune-share.test.ts`, set up as `rune-ratings-tab.test.ts` is.
  Put a fake `navigator.clipboard` with `writeText`, `readText` and `read` spies by `Object.defineProperty`
  (`configurable: true`); remove it in `afterEach`.

| Test name | Asserts |
|---|---|
| Share copies Default | `writeText` once; the text parses to the shipped groups; `share_copied` shows; no save |
| Share copies the active preset | its groups and its name |
| a refused clipboard shows the text | `writeText` rejects: textarea value is the text, `selectionStart` 0, `selectionEnd` its length, `share_copy_hint`; Close removes it |
| no clipboard at all | `navigator.clipboard` undefined: the same view |
| Import adds and selects | menu shows the name; rows match; `app.config()` unchanged; Save sends it |
| a second time is "(2)" | two presets, the first unchanged |
| "Default" becomes "Default (2)" | menu text |
| each error | the four texts' keys; `inWindow(app).presets` unchanged; box and text stay; typing clears the message |
| skipped are named | with real texts: five items, `and 2 more` |
| markup is only text | name `<img src=x>`, item `<b>x</b>`: no `img` outside the info box, no `b`; `{1}` in a name stays `{1}` |
| leaving keeps the box | window `blur`, focus on a chip: the textarea and its text are still there, no save |
| Escape and Cancel close it | box gone, nothing added |
| Cancel in the window drops the import | `app.config().runePresets` as before, no save |
| Save with text not imported | the preset is not added |
| locked | both buttons disabled |
| the message follows its preset | choose another preset: the message is gone |
| never reads the clipboard | after all of Share and Import, `readText` and `read` not called |

- [ ] **Step 5:** run: FAIL. **Implement** `PresetBar.vue`, the prop and the texts: PASS.
- [ ] **Step 6:** full check. In browser mode (`run-app`): Share, paste into a text editor, paste back, Import; the row and
  the box at font sizes 16 and 24. Commit "Share rune presets as #RateMyRunes text", audit, PR, merge.

**What each test file catches**

| Test file | Breaks when |
|---|---|
| `expedition-check/rune-share.test.ts` | a paste is misread, chat gets in, a round trip changes a group, or hostile text throws |
| `mounted/rune-share.test.ts` | an import is saved unasked, changes a preset, loses the box on leaving, renders markup, or reads the clipboard |
| `i18n-keys.test.ts` | a text is missing, or left over |
| only by looking | the real copy, Ctrl+V, C and A over the game, layout and names that wrap |

happy-dom, checked: `textarea.select()` sets the selection, and `navigator.clipboard` can be replaced. It can't show a
real paste, so tests set the value and send `input`.

**Not verified until the owner plays:** Share and Ctrl+V in the overlay; going to Discord and back with the box open;
what Discord really does to the text (checked in task 7).

**Owner, 2026-12-29:** yes to this plan: Save drops pasted text that was not imported, and a shared Default arrives as "Default (2)".

---

### Task 6: The skill and the docs

**Files:** create `.claude/skills/update-expedition-data/SKILL.md`; modify the documents in the spec's "Skill and
docs", `notes/README.md`, `CLAUDE.md` where it is no longer true.

- [ ] **Step 1: The skill,** under 60 lines: run both scripts with `--dry-run`, add new ids to `rune-ids.mjs`
  once understood, write, reread the wordings the test names, rate new runes with the owner, a rename
  goes in `renamed`, run the tests. Steps link to the data README.
- [ ] **Step 2: The docs** the spec lists. `EXPEDITION_LEAGUE_MECHANIC.md` §5 gets all 34 effects from
  `runes.json`, and its "Tier not confirmed" part goes. New ROADMAP item: a skill for the other game data.
- [ ] **Step 3:** follow the skill once with `--dry-run` and correct what doesn't work. Check every link in the
  changed files. Commit "Expedition data skill, and docs for rune presets", PR, merge.

---

### Task 7: Final audit

- [ ] **Step 1: A fresh Opus agent** gets the spec, this plan's Global Constraints and the range from before
  task 1 to now, not our conclusions. It looks for: a way to lose a preset; a changed price or
  detection; work done with tracking off; a wrong or missing test; upstream edits that could be
  smaller; docs that don't match.
- [ ] **Step 2:** findings to the owner, the agreed ones fixed with a test each, full check, merge.
- [ ] **Step 3: Test build `runes3`** and the owner's last check: task 4's list, plus Share into Discord and
  Import back.
- [ ] **Step 4: Research** the effects poe2db doesn't give, listed in ROADMAP §29. New wordings go to the
  owner with their sources first.
- [ ] **Step 5:** when the owner says it works: ROADMAP §29 done, lasting parts of the spec into
  `EXPEDITION_RUNE_TRACKING.md`, spec and plan deleted. The release waits for the owner's word.

---

## Wordings for the owner

Agreed 2026-12-29, checked against the live poe2db page the same day.

Comparing the draft with the game text line by line gave four cases where Power does more than we say.

| Rune | With Power, draft | The game data also says | Proposed |
|---|---|---|---|
| opulent | No difference listed. | a separate "with power" effect, without a number | Stronger, but by how much isn't listed. |
| tempest | Can't be shocked or chilled at all. | 100% more chill strength and shock chance | Can't be shocked or chilled at all. Shocks and chills you much more easily. |
| electrocuting | 20% extra lightning damage. | electrocution penalty 50% down to 15% | 20% extra lightning damage. Electrocutes you faster. |
| stone | 200% more stun threshold. | extra armour from 50 to 100 | 200% more stun threshold, and twice the extra armour. |
