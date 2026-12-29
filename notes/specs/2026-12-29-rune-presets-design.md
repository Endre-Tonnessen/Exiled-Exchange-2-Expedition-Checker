# Rune presets — design

Working paper for [ROADMAP §29](../../ROADMAP.md#29-set-your-own-rune-ratings-in-the-app).
Decisions marked **(owner)** were made on 2026-12-29 over clickable mockups; the rest is a
proposal. The last mockup is `.superpowers/rune-presets-kit/expedition-settings-share-2.html`
(local, gitignored). Where this text and the mockup differ, this text wins.

Built after the add-once widget and the Save fix
([ROADMAP §30](../../ROADMAP.md#30-widgets-you-add-once-which-keep-their-settings)), both done.
Audited on 2026-12-29; the findings are worked in below.

## Why

What makes a rune bad depends on the character. Tempest gives monsters 60% avoidance of shock
and chill, which ruins a storm sorcerer and does nothing to a bow build. The shipped ratings
are one fixed list that an installed build can't edit.

**Goals**

- Rate every rune per character, in named presets that are easy to switch.
- Show what each rune does, normally and with a Power rune, so the choice is informed.
- An app update never changes a preset. Whoever uses Default gets our new ratings.
- A game patch that adds, removes or changes runes needs new data and one shared list of rune ids
  (today `KNOWN_RUNES` in `update-rune-combinations.mjs`), no other code.
- Less text on the Expedition settings page.

**Not goals:** switching presets on the in-game box; choosing a preset from the character
playing; rating pairs of runes (Tempest next to Power); fetching data between releases;
translating rune names.

**It has failed if** a user loses a preset, a price or a detection result changes, or rune
tracking costs anything while it is off.

## The groups (owner)

One group per rune. The separate `dangerous` flag goes away.

| Id | Label | Meaning | Look in game (gilded runes only, as today) |
|---|---|---|---|
| `great` | Great | Worth taking a lower price for | filled green |
| `good` | Good | A plus | green text |
| `risky` | Risky ! | Pays well, but can kill you | green text, red outline, `!` |
| `poor` | Poor | A small minus | orange text |
| `avoid` | Avoid ! | Ruins the run for this character | filled red, `!` |
| `neutral` | Neutral | Makes no difference, or not rated yet | white text |

`neutral` replaces both `neutral` and `unrated`, which already looked the same in game.

**The shipped Default (owner):** great opulent, power; good bond, death, rebirth, soul, time;
risky oath; poor bloodletting, toxic; avoid none; everything else neutral. Against today: Oath
looks the same, Life and Wisdom lose their orange, Bloodletting and Toxic gain it.

## Data files

All in our own folders, so upstream merges don't touch them.

| File | Written by | Holds |
|---|---|---|
| `renderer/public/data/expedition/runes.json` | script | per rune: id, the game's own text (normal, with Power); plus source and fetch date |
| `renderer/public/data/expedition/rune-texts.json` | hand | per rune: our plain wording (normal, with Power), symbol colour, and `for`: the two game texts it was written from (normal, with Power) |
| `renderer/public/data/expedition/rune-ratings.json` | hand | the Default: group, why, source, confidence per rated rune; plus `renamed` (old id to new id), here because the widget loads this file |
| `renderer/public/images/expedition/runes/<id>.webp` | script | the symbol (owner agreed to publish them) |

- **Source:** <https://poe2db.tw/us/Verisium_Remnant>, section `MonsterRunes`. It has a Normal
  and a Power text for all 34 runes. The pages per rune lack the numbers. The page calls
  Volcanic "Gasp", and lists Bait with Power's text; both need an explicit exception, which also passes once poe2db corrects them.
- **Why two text files:** the generated file can be rewritten without losing hand work, and
  `for` makes a stale wording visible: when the game text changes, a test fails until someone
  has reread the wording.
- **Wording rules:** plain words, the game's numbers. Where the Power text equals the normal
  one: "No difference listed." Never a guess. Bait: "No known effect."
- **Symbol colour:** gold opulent; purple bond, death, life, oath, power, soul, time; none
  bait; blue the rest. Checked against the symbols on poe2db; opulent is blue there but gold on
  the reward panel (`EXPEDITION_LEAGUE_MECHANIC.md` §5.1).
- **The script** (`renderer/scripts/update-runes.mjs`) follows `update-rune-combinations.mjs`:
  `--dry-run`, `--from-file`, a printed list of added, removed and changed runes, and a refusal
  to write data that fails its checks. An unknown rune id fails on purpose.

## Where presets are saved

A new optional top-level field in the app's config, `runePresets`, not a field of the widget:
presets belong to the player's characters, not to one widget, and must survive even a widget
that is really deleted.

```ts
interface RunePresets {
  version: 1;
  active: string | null;          // a preset's name; null is Default
  presets: Array<{ name: string; ratings: Record<string, string> }>; // every rated rune; not listed = neutral
  knownRunes?: string[];          // for the "new" tag
}
```

- **Default is not stored.** It is the shipped file and read-only. Changing a rune while
  Default is selected makes a preset, "My preset", as a copy of Default with that change (owner).
- **A preset lists every rune it rates; a rune not listed is neutral** (owner, 2026-12-29). It never
  looks at Default, so a later change to Default can't alter it or an export of it. Made here or
  imported, presets work the same.
- **Moving a rune also removes the entries under its old ids.** Otherwise a rename followed by a
  drag to Neutral would bring the old choice back.
- **`configVersion` is left alone.** It is upstream's counter; using it would collide with
  their next migration. Our own `version` covers our shape.
- **Reading never throws and never deletes.** Unknown runes, unknown groups and unknown fields
  stay in the config untouched and are ignored when resolving. So going back to an older app
  version, and forward again, loses nothing. New: a copy keeps unknown entries. Reset:
  the preset becomes a copy of today's Default.
- **A higher `version`** shows Default and locks the tab, so an older app can't mix its shape in.
  A `runePresets` of the wrong type reads as empty and is replaced only by an edit and Save.
- **Names** are unique without regard to case. If a damaged file has two alike, the first is
  used. A number such as "(2)" counts towards the 40 characters; the name is cut to fit.
- **Nothing is written by reading.** Presets change only through Save in the settings window,
  as every other setting (owner: normal Save and Cancel, no autosave, no reminder).

## What happens when things change

| Change in an update | A user's preset | The tab |
|---|---|---|
| Default rates a rune differently | unchanged | the blue dot shows where it differs |
| a rune is added | neutral, also when Default rates it | "new" tag until clicked or moved |
| a rune is removed | the entry stays, unused | not shown |
| a removed rune returns | the old choice applies again | shown, no tag |
| a rune is renamed | read through `renamed`; the new id wins if both exist | shown under the new name |
| a group is renamed | mapped when read, like `migrateRuneDisplay` | |
| the active preset is missing | Default | Default selected |

**The "new" tag:** `knownRunes` is set to all current runes the first time the tab is opened
and saved. After that, a rune not in it is new. No list yet means no tags, so nobody starts
with 34 of them. It goes into the settings copy when the tab opens, so saving any page stores it.
Renamed runes are compared through `renamed`. An empty list is never stored, and editing is
blocked until the Default has loaded, so a failed load can't make every rune new.

## The code

New files in `renderer/src/web/expedition-check/`, each with one job:

| File | Job | Knows about |
|---|---|---|
| `rune-groups.ts` | group ids and their meaning | nothing |
| `rune-presets.ts` | read, resolve, and the edits: create, rename, delete, reset, move, select | groups |
| `rune-share.ts` | `#RateMyRunes` text to ratings and back | groups |
| `rune-info.ts` | loads `rune-texts.json` (`runes.json` would add nothing the tab shows) | groups |
| `settings-rune-ratings.vue` | the tab | all of the above |

The first three are pure: no Vue, no config, no network. That is what makes them easy to test.

Changed: `rune-value.ts` takes resolved ratings (id to group) instead of the file;
`rune-display.ts` derives the danger mark from the group; `settings-preview.ts` holds runes
without ratings, which come from the selected preset; `settings-expedition.vue` (below);
`WidgetExpedition.vue` resolves the active preset in one computed value.

The rune's tooltip shows our `why` only while the rune is in the group we gave it. Otherwise
our reasoning would contradict the user's choice.

**Upstream files:** `Config.ts` (the optional field and a type import), `SettingsWindow.vue`
(the tab's import, its entry in `menuByType`, and one attribute so a page can open another one),
and the `expedition_check` block in `app_i18n.json`. Nothing under `main/`.

**When rune tracking is off:** nothing is loaded for the widget and no work is done, as today.
The settings pages load the rune files when opened, tracking on or off: the example rows need them.

## The settings window

**Rune ratings tab (owner).** Always listed, second in the menu.

- Title "Drag runes to rate them #RateMyRunes". With rune tracking off, one line below it:
  "Rune tracking is off, so these ratings are not shown in game."
- Preset row: menu, New, Rename, Delete, Reset, and on the right Share and Import. **New**
  copies the selected preset. Names are typed in the row itself (Electron has no `prompt`),
  40 characters at most, unique; "Default" is taken. Save while a name is being typed keeps it if valid. Delete and Reset ask first, in the row.
  Rename, Delete and Reset are disabled for Default.
- Six rows, one per group, in the group's colour, all 34 runes visible without scrolling.
  A rune shows a dot in its symbol's colour, its name, `!` for risky and avoid, a small blue dot when it
  differs from Default, and the "new" tag. Runes are in alphabetical order.
- Runes move by dragging only (owner).
- A box of fixed height explains the rune under the pointer, or the clicked one: symbol
  (64 px, vertically centred, left of the text), name, Normal, With Power. Pointing at a
  group's name shows what the group means. Empty: "Point at a rune to see what it does."

**Expedition page (owner): less text.**

- Setup: "Scan hotkey", Reset region, "Fit the green box tightly around the rewards.", the OCR
  status, region tips.
- Prices: the two choices as example cards, without questions above them.
- Rune tracking: cards Off (no example), Gold-framed runes ("they last for the rest of the
  chain"), Every rune ("grey ones only affect this Remnant"), two example rows each. Then the
  preset menu with "Edit rune ratings", which opens the tab.
- Scanning and Troubleshooting stay, with a shorter warning: "Scans the screen all the time
  while the game runs."
- Gone: the section questions, the "Fiddly" line, the rule sentence, the colour legend. What
  "runes ?" means moves to the player guide.

## Sharing: the `#RateMyRunes` text, version 1 (owner)

```
#RateMyRunes v1: Storm sorcerer
Great: opulent, power
Good: bond, death, rebirth, soul, time
Risky: oath
Poor: bloodletting, toxic
Avoid: tempest, vision
// Made with https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
```

- **Header:** `#RateMyRunes v<number>:` and the name. Case doesn't matter.
- **Share writes the preset's own list.** For Default it writes the shipped ratings.
- **Finding the preset:** zero-width characters, backticks, bold marks and leading `>` (also as
  `&gt;`) are stripped, and the header may stand anywhere in a line. Reading stops at the `//` line,
  or at the first line that isn't a group line once groups have started, so chat after it is not
  read. A group line ending in a comma continues on the next line. Line breaks turned into spaces
  are read too.
- **Group lines:** label, colon, rune ids separated by commas; `-` is empty. All five are
  always written. The labels belong to the format: renaming a group in the app doesn't change v1.
- **Neutral** is not written. A rune not listed is neutral, even where the reader's Default
  rates it, so the result matches the sender's.
- **The `//` line** and any other text around the preset are ignored. (`//`, not
  `#`: Discord turns `# ` into a heading.)
- **Refused, changing nothing:** no header (`not-a-preset`), a higher version, `v1.1` included (`newer`), no
  known group line (`empty`), over 4000 characters (`too-long`).
- **Skipped and reported:** unknown runes and groups; a rune listed twice counts the first time.
  Old rune ids are read through `renamed`. A second preset in the same text is ignored.
- **Import always makes a new preset**, with a number added when the name is taken. The name
  loses control characters and is cut at 40.
- **Share** copies to the clipboard. If that fails, the text is shown, selected, to copy by hand.
  **Import** reads only what the user pastes into its box; the app never reads the clipboard.

A tested draft of this module is in `.superpowers/rune-presets-kit/` (`rune-share.mjs`,
`test.mjs`, 17 tests).

## Tests

No new packages: vitest and happy-dom are already here.
Tests that mount a page use the vitest config of our own from the add-once work: it needs
`vue({ template: { transformAssetUrls: { tags: {} } } })` for the example images, and the real
`Config.ts` instead of the mock in `specs/vitest.setup.ts`.

| What must not break | Test |
|---|---|
| shipped data | every rune in the recipe table is in `runes.json`, `rune-texts.json` and has an image (bait excepted), and the reverse; every `for` equals the game text; ratings use known runes and groups; the Default is exactly the owner's |
| the script | parses a saved copy of the page; refuses missing runes, unknown runes, a changed layout |
| presets | each row of "What happens when things change"; each edit; edits don't mutate their input |
| damaged config | a table of broken values (null, wrong types, duplicates, `__proto__`, newer version): never throws, never drops what it doesn't know |
| older and newer apps | a preset saved with unknown fields survives read, edit and save |
| renames | rename, edit, back to Default: the old choice stays gone; the widget itself, by its own loading path, sees a renamed rune |
| Save | Save in the real `SettingsWindow` sends one `save-config` holding the presets |
| sharing | the 17 draft tests; pastes with quotes, code fences, bold, chat after the preset, wrapped lines; share then import gives the same groups for generated random presets |
| looks | each group's classes and `!`; plain runes stay grey in every group |
| prices | the same rows get the same prices with every preset, and with tracking off |
| detection | the replay baseline is unchanged; no file under `main/` in the diff |
| off means off | with tracking off, no rune file is fetched and nothing is resolved |
| the tab | mounted in happy-dom: move, new, rename, delete, reset, import, locked Default, Cancel |
| texts | every `t(":key")` the two pages use exists; no unused key is left, counting keys used by the widget and its rows, and keys built at run time |

CI runs only on release PRs into `main`, so both suites are also run by hand before each merge
into the release branch. Dragging over the game can't be tested automatically: the owner
checks it.

## Skill and docs

- Skill `update-expedition-data`: after a patch, run both scripts, reread changed wordings,
  rate new runes with the owner, run the tests. The steps live in the data README; the skill
  gives the order.
- A separate ROADMAP item for a skill covering the other game data.
- Updated: the player guide, the data README, `EXPEDITION_RUNE_TRACKING.md`,
  `EXPEDITION_LEAGUE_MECHANIC.md` §5 (all 34 effects and colours), `EXTERNAL_RESOURCES.md`,
  `LOCAL_DIVERGENCE.md` rows 3 and 4, `ROADMAP.md` §8 and §29.

## Approaches considered

| Question | Picked | Not picked, and why |
|---|---|---|
| What a preset stores | every rated rune | differences from Default: changing Default would change presets and their exports (owner) |
| Where | top-level config field | the widget: lost when it is removed. A file of its own: needs new code in `main/` |
| Danger | a group | a separate mark: two settings per rune (owner) |
| How data reaches users | with each release (owner) | download from GitHub: possible later, the files are ready for it. Reading poe2db live: unchecked data, and every user loads their site |
| Shared text | readable lines | JSON or base64: nobody can read it in a chat |

## Build order

Seven tasks, each its own branch and PR, the app working after each.

1. Rune data: files, images, script, data tests
2. Groups and presets: the riskiest, as it holds the rules that keep a user's choices
3. The Rune ratings tab: try dragging in the real settings window first
4. The shorter Expedition page (after 3: both edit `app_i18n.json`)
5. Share and Import
6. The skill and the docs
7. A final audit by a fresh agent

The owner checks after 2, after 4 and after 7.

**Working material**, local and gitignored, in `.superpowers/rune-presets-kit/`: the saved poe2db
page and a parser for it, the 33 symbols, our draft wording for all 34 runes
(`draft-texts.json`, shown to the owner in the mockup), the last mockup, and the sharing draft
with its tests.

## Left to the builder

Native drag events or `vuedraggable` (already a dependency, used by the stash search editor):
try both in the real settings window first. How the listener between the pages is named. Exact
spacing, as long as all runes fit without scrolling at the window's 50 x 38 rem.
