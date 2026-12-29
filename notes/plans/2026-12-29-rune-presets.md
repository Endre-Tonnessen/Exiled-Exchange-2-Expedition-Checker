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
- Create: `ec/rune-info.ts`, `ec/settings-rune-ratings.vue`; `ec/RuneChip.vue` and `ec/PresetBar.vue`, its two parts;
  tests `specs/mounted/rune-ratings-tab.test.ts`, `specs/expedition-check/i18n-keys.test.ts`
- Modify: `src/web/settings/SettingsWindow.vue` (import, menu entry), `app_i18n.json`, `LOCAL_DIVERGENCE.md`

**Interfaces:**
- Consumes: task 1's files, all of task 2's `rune-presets.ts`.
- Produces: `loadRuneInfo(): Promise<RuneInfo[]>`, `RuneInfo = { id; normal; power; colour; image: string | null }`,
  alphabetical, `[]` when a file failed. `PresetBar.vue` props `config: Config`, `file: RuneRatingsFile`,
  `runes: string[]`; it writes `config.runePresets`.

- [ ] **Step 1: Try dragging first**, in the real settings window in dev mode, overlay window included:
  native drag events. If they fail in the overlay, `vuedraggable` with `forceFallback`. The
  result goes in a comment. Without the game this shows the window, not the game underneath.
- [ ] **Step 2: Failing mounted tests:**
  - the menu lists Expedition, then Rune ratings, tracking on or off; off shows the one line
  - all 34 runes, each in its group's row, alphabetical
  - drag a rune: "My preset" is there, the blue dot shows, `saves()` is empty; Save: one save, holding
    Default's runes and that move; Cancel: `config().runePresets` as before
  - a drop outside a row, on its own row, and an aborted drag change nothing
  - New, Rename, Delete, Reset, each through its button; Delete and Reset ask first; Rename, Delete
    and Reset disabled on Default
  - a name being typed is kept by Save when valid, dropped when empty or taken, dropped by Escape
  - Delete, then Cancel: the preset is still there
  - the "new" tag: none at the first visit; a rune missing from the stored list has it until clicked
    or moved
  - a failed `rune-ratings.json` or `runes.json`: a message, nothing can be dragged, Save stores no
    `knownRunes`; a newer `version`: locked, Save leaves it untouched
  - the box: "Point at a rune to see what it does.", then name, both texts and image; Bait without image
- [ ] **Step 3: Run** `npx --no -- vitest run --project mounted`. Expected: FAIL.
- [ ] **Step 4: Implement** from the mockup and the spec's "Rune ratings tab". The preset menu gives
  Default the value `null`, never its name: a hand-edited file may hold a preset called "Default".
  Edits return `undefined` when nothing is stored and nothing changed. The name field commits on
  blur, which comes before the click on Save; the row's own Cancel uses `mousedown.prevent`.
- [ ] **Step 5: `i18n-keys.test.ts`:** every `t(":key")` in `ec/*.vue` and `ec/*.ts` exists in `expedition_check`,
  and every key there is used. Keys built at run time are listed in the test, each with its file.
- [ ] **Step 6: Look at it** in browser mode at 1920x1080: all 34 runes and the box without scrolling, also
  with six presets' worth of long names. Screenshot to the owner.
- [ ] **Step 7:** full check, ledger row for `SettingsWindow.vue`, commit "Rate runes by dragging them", PR, merge.

---

### Task 4: The shorter Expedition page

**Files:**
- Modify: `ec/settings-expedition.vue`, `ec/settings-preview.ts`, `SettingsWindow.vue`, `app_i18n.json`,
  `scripts/doc-images/images.mjs`, `LOCAL_DIVERGENCE.md`
- Test: `specs/mounted/expedition-page.test.ts`, `settings-preview.test.ts`

**Interfaces:** `settings-expedition.vue` emits `openPage` with a component; in `SettingsWindow.vue` one attribute
on `<component>` handles it: `@open-page="selectedComponent = $event"`.

- [ ] **Step 1: Failing mounted tests** (the real page: `vi.doUnmock` before `boot()`):
  - "Edit rune ratings" opens the tab, with unsaved changes on the first page kept
  - the preset menu changes the example rows' colours at once, and only Save changes the widget
  - the example rows show the active preset with tracking off as well
  - every setting of today's page still writes the same field: hotkey, region, names, price colours,
    off / gilded / all, continuous scan, interval, raw OCR
- [ ] **Step 2: Run**, expected FAIL. **Implement** the spec's "Expedition page". Off has no example; the
  other two have two rows. The legend, `RUNE_LEGEND` and their texts are deleted.
- [ ] **Step 3:** `i18n-keys.test.ts` passes, so no dead text is left.
- [ ] **Step 4:** look at it in browser mode; check that no other settings page logs a Vue warning about
  `openPage`. Screenshot to the owner.
- [ ] **Step 5:** render the images again with `npm run doc-images`; the player guide's text on this page
  follows, "runes ?" included. Full check, commit "Expedition settings: less text, a preset menu", PR, merge.
- [ ] **Step 6: Test build `runes2`.** Owner, in game: drag runes with the game behind the window, Save,
  scan; switch preset, scan; quit and start, all still there; Oath, Avoid and Great told apart at a glance.

---

### Task 5: Share and Import

**Files:**
- Create: `ec/rune-share.ts`, `specs/expedition-check/rune-share.test.ts`
- Modify: `ec/PresetBar.vue`, `app_i18n.json`, `specs/mounted/rune-ratings-tab.test.ts`

**Interfaces (produces):**

```ts
export function formatShare(name: string, verdicts: RuneVerdicts): string;
export function parseShare(text: string, current: string[], renamed: Record<string, string>):
  | { ok: true; name: string; groups: Map<string, RuneGroup>; skipped: string[] }
  | { ok: false; error: "not-a-preset" | "newer" | "empty" | "too-long" };
```

- [ ] **Step 1: Port the kit's 17 tests** to vitest, then add failing ones for what the spec has and the
  draft lacks: a header inside a line; `**`, backticks, `>`, `&gt;`, zero-width characters; a comma
  that continues a line; line breaks turned into spaces; chat after the groups that looks like a
  group line; `v1.1` is `newer`; old ids through `renamed`, and old and new id in one text.
- [ ] **Step 2: Failing round trip:** 500 presets from a seeded generator, all runes and groups, odd names:
  `parseShare(formatShare(...))` gives the same groups, also after each paste damage above.
- [ ] **Step 3: Run**, expected FAIL. **Implement**, expected PASS.
- [ ] **Step 4: The tab**, failing mounted tests first: Share copies the active preset, Default included;
  a refused clipboard shows the text, selected; Import adds and selects a new preset, a second time
  as "(2)"; each error has its message and changes nothing; skipped runes are named; pasted
  markup is shown as text; Cancel in the settings window drops the import. The app never reads the
  clipboard.
- [ ] **Step 5:** full check, look at it in browser mode, commit "Share rune presets as #RateMyRunes text", PR, merge.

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
