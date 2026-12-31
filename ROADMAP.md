# Roadmap — what's next, and what's already known about it

Where planned work lives. One entry per idea, with its status, the owner's decisions
and a link to where the detail lives, so this file stays a plan you can scan. Long
research, measurements and history sit beside the code or doc they belong to
(`notes/expedition/`, `notes/platform/`, `notes/upstream/`). **Nothing here is
committed to.** Items get deleted when they're done, or when they stop being a good
idea — either is a normal outcome.

**Section numbers are stable.** Code comments and docs cite `ROADMAP §N`, so an item
keeps its number even when its body moves out or it is finished.

Every fork-owned doc, and which ones must stay true, is indexed in
[notes/README.md](notes/README.md).

The project goal (see `CLAUDE.md`): **combine the best of many community PoE2 tools
into one private tool for the owner.** New features come from `notes/prior-art/`.

Within that, **each feature, its tests, and its tooling should all live in this
repo.** `own/ocr-playground/` was the prototyping sandbox; every reason
to open it should eventually become a reason to open this app instead.

---

## Where things stand today

All tests pass (`CLAUDE.md` "Test baseline"). Rune-detection accuracy is measured, not
gated: the current numbers and how to re-record them are in
[main/specs/fixtures/README.md](main/specs/fixtures/README.md).

---

## 1. Debug / visualisation view inside the app

**What:** a view in the settings window that loads a capture and draws the detected
rows and cells on it, with the per-cell hue profile, so it replaces the reason to open
`own/ocr-playground/`. Cheap because the detector already computes the diagnostics and
discards them.

**Status:** not started. The first useful version loads a fixture BMP plus its ground
truth and draws expected against detected.

**Detail:** [notes/expedition/DEBUG_VIEW.md](notes/expedition/DEBUG_VIEW.md).

---

## 2. More rune-detection fixtures

**What:** add captures to the fixture suite. The highest-value, lowest-risk item here;
it costs an hour and sharpens every measured number. Recipe:
`main/specs/fixtures/README.md`.

**Status:** open. The 5 undictated cells are done (2026-09-17). Still missing: the 3
unported playground fixtures (the hard cases), and captures with no cage, a hovered row,
a blue frame on an unusual rune, and a 4K/non-1080p panel.

**Detail:** [notes/expedition/DETECTOR_BACKLOG.md](notes/expedition/DETECTOR_BACKLOG.md) §2.

---

## 3. More tests around what already exists

**What:** four untested spots: `digitFold`, `stripTrailingStackCount`'s OCR-confusion
arm, a renderer-side join test from recorded detector output plus recorded OCR lines,
and `ocrExpeditionPanel` itself (opt-in, Windows only).

**Status:** open, none started.

**Detail:** [notes/expedition/DETECTOR_BACKLOG.md](notes/expedition/DETECTOR_BACKLOG.md) §3.

---

## 4. OCR performance

**Read `notes/expedition/EXPEDITION_OCR_PERFORMANCE.md` before touching any of this.** It has the
measured breakdown, five ranked options, a "do not redo" list, and one option
(D — capturing a sub-region) that is *blocked and closed*: `electron-overlay-window`'s
`screenshot()` takes no arguments, so there is no sub-region capture to be had.

**The cost is felt in play, not only measured.** Running OCR often is noticeable,
so the owner turns the widget on for Expedition content and off otherwise. Any
option here should be judged by whether it makes leaving the widget on acceptable.
Prior art adds two candidates: a cheap pixel gate before OCR
(`notes/prior-art/CANDIDATES.md` C7) and turning the widget on by zone from the
client log (C8).

**Detail:** the open options (A, B, C, E), the rune detector's cost and one easy win are in
[notes/expedition/OCR_PERFORMANCE_OPTIONS.md](notes/expedition/OCR_PERFORMANCE_OPTIONS.md).

**A working example of option B:** [Kalandra](https://github.com/davidcristian/Kalandra)
keeps one PowerShell OCR process running and reports 5-17 ms per read after a 500 ms start,
for about 100 MB of memory (their figures, not measured here). Where to look:
[notes/prior-art/kalandra.md](notes/prior-art/kalandra.md#ocr-and-capture-question-e).
AGPL-3.0: take the idea, write our own code.

**Other tools that avoid starting a process per scan** (all MIT). They call Windows OCR inside
their own process; ours would need a long-lived helper or a native module for that:

- [ExilePact2](notes/prior-art/exilepact2.md#expedition-helper-ocr) (Rust): about 190 ms for a
  7-row list (their figure), and it blanks everything but the reward names first.
- [poe2pricer](notes/prior-art/poe2pricer.md#ideas-worth-stealing-not-features) (C#): one read
  at a time, behind a lock.
- [MrW Overlay](notes/prior-art/mrw-overlay-poe2.md#expedition-prices) (Go).
- [RuneshapePriceChecker](notes/prior-art/runeshape-price-checker.md#capture-and-ocr-engine) (C#).

**Speed up the OCR press (owner, 2026-12-11)** — later; measure first.

---

## 5. Island Rumours — a second mechanic, same pipeline shape

**What:** read the rumour list and mark each line with its value tier in place, as a
separate widget on the existing pipeline (capture, OCR, fuzzy-match a closed catalog,
overlay the verdict). The mechanic: `notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md` §6.

**Status:** not started. **Spike first (half an hour):** does Windows OCR read the
handwritten italic rumour font? If yes it is a cheap, renderer-only feature; if no it
needs a Tesseract path and the cost changes category. The panel is on the atlas, over an
unopened ocean biome (2026-12-27). The list is not fixed
(corrected 2026-12-08): at most three show at a time, so an overlay collects lines
across draws.

**Detail:** [notes/expedition/ISLAND_RUMOURS.md](notes/expedition/ISLAND_RUMOURS.md)
(staged data, sketch, sizing). **Which rumours are worth it:** the
["Expedition Cheatsheet"](https://docs.google.com/spreadsheets/d/16YU8mSS7TdLPdmOunVjiPn_NrKVGfcnMkuMQDy8jgZA/edit?gid=0#gid=0)
(owner, 2026-12-27); its known mistakes are listed in the detail note.

---

## 6. Game-data staleness — where a PoE2 patch breaks this fork

**What:** most game facts here fail silently when a patch moves them (a stale recipe
table names the wrong rune with full confidence). The detail maps what is exposed, how
each file refreshes and which sources are reliable.

**Status:** the recipe table refreshes from poe2db (done 2026-12-10,
`renderer/public/data/expedition/README.md`). Open, in value order: a standing test
that cross-checks `rune-combinations.json` against upstream's unused `remnants.json`;
settle `volcanic` vs `Gasp` in game; stamp every owned data file with source, date and
game version; re-check ratings after balance patches.

**Decision:** do not "fix" either data file from the other without checking in game
first (45 recipes conflict, and the key format of upstream's file is inferred).

**Detail:** [notes/expedition/GAME_DATA_STALENESS.md](notes/expedition/GAME_DATA_STALENESS.md).

---

## 7. Known defects

**What:** three detector defects: `Basic_test_1`'s single-row crop detects zero rows; the
accuracy ratchet stores numerators only, so a fixture edit can mask a regression; and the
two `oath` tier misses (a blue frame nested inside a cage).

**Status:** open. §1's debug view would likely explain the first in seconds.

**Detail:** [notes/expedition/DETECTOR_BACKLOG.md](notes/expedition/DETECTOR_BACKLOG.md) §7.

---

## 8. Stop reading the tier from pixels

**What:** a rune's tier is the colour of its glyph and fixed per rune shape (measured
2026-09-17, 23 identities over 78 cells, zero conflicts), so it can come from identity
through a static table instead of detection. Only the cage needs pixels. Nothing reads
`tier` today, so deleting it is close to free.

**Status:** do not start here. The table now exists (`colour` in `rune-texts.json`, §29). First settle what the blue frame means: one in-game
observation (open the panel, note which rune is blue-framed, move the mouse, look again).

**Detail:** [notes/expedition/TIER_FROM_IDENTITY.md](notes/expedition/TIER_FROM_IDENTITY.md).

---

## 9. Retiring the playground

Not a single task — the end state of the items above. `own/ocr-playground/` stops
being needed once: the debug view (1) covers visual troubleshooting, the fixture
suite (2) covers regression measurement, and any remaining detector work happens
against `main/specs/fixtures/`. The playground's `rune-sightings/` (46 labelled
single-cell crops) and `rune-icons/` (33 reference sprites) have **not** been
ported and currently have no use here — `notes/expedition/EXPEDITION_RUNE_TRACKING.md` explains
why the image-matching path they exist for was dropped in favour of resolving
identity from the reward text. Revisit only if generic currency rows ever need
naming.

`rumours/data.json` is the other thing still living there (see 5). Unlike the
sprite sets it has a clear future use, so the playground cannot be fully retired
until Island Rumours is either built here or written off.

---

## 10. Candidates from prior art

Every owner "take" and every idea worth trying from analysed tools lives in
`notes/prior-art/CANDIDATES.md`, with pros and cons gathered across tools. **None is
planned yet.** The owner is still adding tools to compare; an entry moves here as its
own section only once it has been analysed and planned.

**Rune vision first needs failing fixtures.** The owner reports gilding works only
sometimes in game. The gilding rule was rebuilt on 2026-12-26 (FINDINGS R55-R57), so check
that in game first; C3 and C4 still need §2's failing frames, hovered rows first.

---

## 11. Campaign quest helper — a new widget

**What:** show which campaign quests the character hasn't done, and what each one
rewards.

**Why:** the game barely signals which side quests give near-mandatory rewards
(permanent resistances, skill points, +skill levels), so they're easy to miss.

**Detail:** prior art, what was built and the 2026-12-14 status are in
[notes/quest-tracker/STATUS.md](notes/quest-tracker/STATUS.md).

**Status (2026-12-15): one-screen UI built** ([DESIGN_UI.md](notes/quest-tracker/DESIGN_UI.md)):
Missed and Next on top, every buff by act below with done rows faded green; a click
corrects a buff. The Compact and Full guide views, the quest list, route ticks, both
hotkeys and `quests.json` are gone (restorable from tag `archive/quest-guide`). Not yet
checked in game.

**Ruled out: an always-on view over the game** (owner, 2026-12-15: "we don't need to see
it while playing"). It replaced the 2026-12-09 "Later" idea of a separate always-on
"what's next" view; "Always show" was removed with it.

---

## 12. Release pipeline — a downloadable .exe with checksums

**What:** a release made by hand that produces a Windows `.exe` the owner downloads
and runs on their own PC, which has no Node, with a `SHA256SUMS` file beside it.

**Built (PR #24).** How it works, how to release and its known limits:
`RELEASING.md`. A checksum proves the download matches what was built, not that the
build is clean.

---

## 13. Ritual price check — the favour window

**What:** price every item in the Ritual favour window at once, like the Expedition
check does for the reward column.

**Why:** the window holds many items, and checking them one by one is slow.

**The one question that decides the cost:** does the window show item *names*, or only
icons whose names appear on hover?
- With names, it reuses the Expedition pipeline: screenshot, Windows OCR, then the
  existing price lookup.
- With icons only, it needs image matching or a hover loop, which is far more work.

Answer it from a screenshot of the window before designing anything. Not checked yet.
Look for prior art too (`analyze-prior-art`).

---

## 14. A PoE2 knowledge base, starting with Expedition

**What:** a game-knowledge base in this repo, in our own words and with sources cited.
Expedition comes first.

**Status:** Expedition is done for patch 1.0 (2026-12-27): the mechanic, strategy and audit docs
in `notes/expedition/` were checked against Palsteron's 1.0 video, poe2db, the patch notes and
the Gnejs site. The video's transcript stays out of the repo (`own/expedition-sources/`), as it
is the author's text.

**Decisions (owner):** <https://poe.gnejs.app/poe2/expedition> is the reference for how
Expedition works (2026-12-08) and its data is free to use (2026-12-10); keep a source note with
anything taken. In practice it is a short player guide, so game text outranks it.

**Rule:** where a source and something seen in play disagree, record both and ask the owner.

**Next:** the in-game checks in [notes/expedition/AUDIT.md](notes/expedition/AUDIT.md#in-game-checks),
then the next mechanic. The staged rumour data in `own/ocr-playground` still has its two swapped
name pairs; it is the owner's separate repo, so ask first.

---

## 15. README and release text revamp — done

Built for `0.16.3-tonna.1` (`LOCAL_DIVERGENCE.md` row 5). New features get their own
README section as they land. Screenshots must show no account or character names and
no machine paths; use invented names (dev mode's scenarios use them).

---

## 16. Move every screen like a normal window — dragging done, the rest open

**Done (#40):** a widget drags by its empty top area (`Widget.vue`,
`LOCAL_DIVERGENCE.md` row 12). Item check and Delve grid keep `move-handles="none"`.

**Work item: no window is fixed in place** (owner, 2026-12-15, repeated 2026-12-29).
Every window in the app can be moved, settings menus included.

Fixed today (from reading the code; not checked in the running app):

| Window | How it is placed |
| --- | --- |
| Settings, all its pages | Centred at a fixed size (`.window` in `SettingsWindow.vue`) |
| Price check | Docked beside the stash or inventory (`PriceCheckWindow.vue`) |
| Item check, map check included | `move-handles="none"` (`WidgetItemCheck.vue`) |
| Delve grid | `move-handles="none"` (`WidgetDelveGrid.vue`) |

Plan:

1. List every window on screen, popups included, to complete the table.
2. Settings first: reuse the widget drag (`background-drag.ts`), keep the spot in the
   config, and start centred as today.
3. Price check: it starts docked as today, and a dragged spot is kept. Decide whether
   stash and inventory checks each keep their own.
4. Item check and Delve grid: find out why dragging is off, then turn it on. Delve grid
   is lined up over the game, so it may need a handle instead of a background drag.
5. Give a way back to the default spot, and never let a window end up off screen.

**Also open:** the Move button. It stays for choosing the anchor corner (which way a
widget grows), still in the old four-step flow (owner, 2026-12-09: "that is dumb").

**How the widget drag is built:** [notes/platform/WIDGET_DRAG.md](notes/platform/WIDGET_DRAG.md).

**Manual checks** (happy-dom can't reach them; redo them when this changes):
1. Mouse released over a different element than pressed: no click fires, and the
   click-swallowing listener doesn't linger to eat the next real click.
2. Pressing a scrollbar (Notepad, Quest tracker, Stash search, Library) scrolls, not drags.
3. In Move mode the mover handles' mousedown bubbles to the widget box: background drag
   must be off there.
4. Button released outside the window (browser mode): the next `mousemove` with
   `buttons === 0` ends the drag.
5. Notepad textarea and Stash search inputs: typing, caret and text selection still work.

**Watch:** each widget's position is an `anchor` in the config
(`renderer/src/web/overlay/widgets.ts`), so keep that format; upstream code, so keep it
in one place and record it in `LOCAL_DIVERGENCE.md`.

---

## 17. Setup instructions inside each widget — to consider

**What:** show each widget's setup steps in the widget itself (for example in its
settings, or as a first-run hint), instead of only in its guide.

**Why:** setup currently lives in `guides/` (moved out of the README, owner 2026-12-09),
which the player has to look up outside the game. The Expedition widget needs a one-time
region calibration that is easy to get wrong (see its guide's step 3).

**Where:** each widget's settings component (`settings-*.vue`); the guides in `guides/`
hold today's text.

**Open:** where it shows (settings panel, first open, a help button), and whether the
guide then shrinks to a link.

**Decision (2026-12-11):** Expedition gets static tips and a last-OCR-result line in its
settings panel (this release's setup-tips change). A walkthrough or help button is
deferred until the static tips prove too little.

---

## 18. Expedition OCR and row recognition: refactor, improve, test

**What:** refactor and improve the Expedition OCR pipeline and what surrounds it
(capture, row recognition, text repair, price matching, rune vision), with far more
unit tests.

**Why:** be sure of the implementation without much manual testing in game (owner,
2026-12-10). The owner also believes our approach is dated next to other tools.

**Done 2026-12-10 (#62-#71, #84):** honest scoring, name-first runes, slots from the
recipe count, a panel locator inside the user region; reference-height scaling was built
and removed (rows found 270 -> 195). Measured numbers: `main/specs/fixtures/README.md`;
fixed rows: `notes/expedition/FINDINGS.md`.

**Follow-ups and the after-this-plan list:** [notes/expedition/OCR_REFACTOR_FOLLOWUPS.md](notes/expedition/OCR_REFACTOR_FOLLOWUPS.md).

**Watch:** the price check must keep working identically while this happens
(CLAUDE.md). Test against fixtures, so that in-game checks become confirmations, not
discovery.

**From the 2026-12-10 docs audit** (owner decision): numbers and claims no repo file
records. Re-measure each, or turn it into a test.

- I-7: a single scan costs about 300 ms wall, about 18 ms of it the OCR engine (five runs).
  Measured once, not recorded; re-time with the `elapsedMs` the bridge prints and keep the log.
- I-24: Windows OCR misreads only 1 and 0, only in the leading quantity token. Back
  "every capture" with a list of captures, or a test over the fixtures.
- I-38: poe2scout API facts (no CORS headers, `/api/leagues` 400, 24 h averages) have no
  captured output. Re-check and date-stamp before building on them.
- I-59: gilding detection under HDR and f.lux is untested. Capture under each and add a
  fixture or drop the warning.
- R-25: "identity from the recipe table beats pixel matching, 37/52 vs 3/52" lives only in
  `own/ocr-playground/` (gitignored). Rerun as a test over the committed fixtures, or soften.

**Later: owner confirms the 17 `Skill: X` truth rows (FINDINGS B3).** The text carries no
level, so the truth can't pick the level-0 or level-20 recipe; the rune count on the image
does (e.g. Detonate Living: 3 runes at L0, 5 at L20). Same method as B11/B12 on 2026-12-11:
list each row with its image link, both candidate recipes and their rune counts; the owner
counts the icons; fill the truth with a source note and re-run the rune replay. Rows: RH
1920 `test04` (6), RH 1280 `test04` (7), EA `runeshape-gems-en-06` (4). About 10 minutes of
the owner's time; no code needed beyond the fills.

---

## 19. Trim the dependencies — less code is safer code

**What:** owner's request (2026-12-10): check whether every package is needed and drop
what isn't. The per-package record is `notes/DEPENDENCIES.md`.

**Status:** audited 2026-12-11. Done: eslint no longer ships (`app.asar` 59.4 → 37.4 MB),
two unused packages removed. **Next: bump Electron** (40 → 45; 40 most likely gets no
security fixes since 2026-06-30), the weightiest security item and the riskiest change,
as its own plan and branch.

**Decisions (owner):** replacing single-use packages (`dot-prop`, `object-hash`, ...)
not now, since it edits upstream files; Chromium-translation and source-map trimming
tried and reverted; swapping Vue, Tailwind, Electron or the native hook modules is not
worth it.

**Detail:** [notes/platform/TRIM_DEPENDENCIES.md](notes/platform/TRIM_DEPENDENCIES.md).

---

## 20. Leaving Electron — or not: a native sidecar first

**What:** Electron makes OS-level work slow (OCR through PowerShell, ~300 ms a scan,
no region capture). Weighs alternatives; the cheapest first step is a native OCR
sidecar, not a rewrite.

**Status:** not started, nothing decided. Step 1 (measure the Electron-side half of the
scan) needs no decision; step 2 (the sidecar) needs the owner's language choice (Rust
or C#). Hard limit on any stack: an external transparent window only, no injection.

**Detail:** [notes/platform/LEAVING_ELECTRON.md](notes/platform/LEAVING_ELECTRON.md).

---

## 21. Understand upstream's build, and shrink the fork's divergence

**What:** raised after the v0.16.5 sync (2026-12-11): a walkthrough of the index files
and the sync procedure for the owner, then work that makes each sync cheaper.

**Aim (owner, 2026-12-15): stay in line with what upstream does**, keeping the fork's
own changes. Where upstream changed how something works (the index files, its build,
its tooling), find out what it chose and why, then follow it unless a fork feature needs
otherwise; record any reason to differ in `LOCAL_DIVERGENCE.md`. The index files were the
first case (FINDINGS R42).

**Status:** index files aligned 2026-12-15 (the manual step and npm script are gone, as
upstream did). The walkthrough (Part 1) needs nothing; Part 2 starts with the
owner's pick of ledger rows. An upstream PR is public and carries the owner's name: the
owner decides on each one and opens it.

**Detail:** [notes/upstream/UPSTREAM_ALIGNMENT.md](notes/upstream/UPSTREAM_ALIGNMENT.md).

---

## 22. Where the game data comes from — investigate and teach

**What:** a walkthrough for the owner of how the item and mod data in
`renderer/public/data/<lang>/` (`items.ndjson`, `stats.ndjson`, `client_strings.js`)
is found, fetched and built from the base game, and whether the fork could regenerate it
itself (e.g. after a patch, before upstream's data update lands).

**Known so far (2026-12-15, read-only look, nothing run):**
- Upstream builds it with `dataParser/` (Python). `main.py --pull` runs
  `pathofexile-dat` (npm, SnosMe's poe-dat-viewer) in `dataParser/data/vendor/`, which
  exports the tables and `.csd` stat descriptions listed in `config.json` from a Steam
  install; then it pulls `/api/trade2/data/*` from the 9 language sites. `NdBuilderService`
  joins the two; `--push` copies the output into the repo. The `.index.bin` files are
  built from the ndjson by the Vite plugin (§21).
- Kvan develops `dataParser` in a private repo and syncs it here now and then
  (`dataParser/README.md`, `copymain.sh`), so the public copy may lag what Kvan runs.
  The data itself arrives as Kvan's "data update" commits, through our upstream merges.
- `pathofexile-dat` can also take `"patch": "<version>"` and download from GGG's patch
  servers instead of reading a Steam install. Its README only shows PoE1; **not verified
  for PoE2.** That route would let it run in the DevVM.
- **Trade ids** (`tradeTag`, sent as `want` in a bulk search) come only from the trade
  site's `/api/trade2/data/static`, joined to the game's items by English name
  (`nd_builder_service.py`). They are frozen into `items.ndjson` until the next data
  update. At runtime the app already fetches `/data/items` and `/data/stats`
  (`TradeData.ts`), but not `/data/static`.
- The pull uses `cloudscraper` to get past the trade site's bot check. A plain request
  from the DevVM gets a 403, and we don't work around that. The app's own requests go
  through Electron (`main/src/proxy.ts`).
- Python deps are not declared anywhere; from the imports: pandas, numpy, requests,
  cloudscraper, murmurhash, tqdm.

**The case that raised it (2026-12-25, 1.0.104 test build):** bulk search on Sanguar
Thread and Sanguar Resin fails with "No valid exchange `want` tags were found". Divine
Orb and Auric Gold work.
- We send `crimson-leather` and `crimson-copper`. Sanguar Oil (`crimson-silver`) is
  untested and probably fails too. poe.ninja lists the same three ids.
- Upstream's data had these items as "Crimson ..." on 2026-12-13 (`9554b51e`) and as
  "Sanguar ..." with the same ids on 2026-12-16 (`10711b22`). So upstream did refresh
  after the rename, and `upstream/dev` still has these ids (checked 2026-12-25).
- **Not known:** whether the site changed the ids after that, or its exchange rejects ids
  its own list still gives. Opening `https://www.pathofexile.com/api/trade2/data/static`
  in a browser and searching for `Sanguar` settles it.
- **Likely answer (2026-12-26):** the site changed them later. Kalandra's data, pulled
  2026-12-23, has `sanguar-thread`, `sanguar-resin` and `sanguar-oil`; no other shared id
  differs from ours ([note](notes/prior-art/kalandra.md)). Not checked on the site itself.
  Take the ids from the site's list, not from their file (AGPL).
- **Upstream's data has the new ids since v1.0.105** (merged 2026-12-30): `sanguar-thread`,
  `sanguar-resin`, `sanguar-oil`. Not tried live. That release also turns bulk search off by
  default (it needs a login), so this error only shows with "Use bulk exchange API" on.
- Rune of Liberation has the same pattern (`rune-of-acrobatics`, its old name). Untested.

**Should the fork have its own way?** Proposal, to decide when this is picked up:

| Option | For | Against |
|---|---|---|
| Wait for upstream's data updates | no work, no divergence | broken until they update and we sync |
| Run the whole `dataParser` ourselves | independent of upstream | needs game files, Python packages and the bot-check workaround; conflicts at every sync |
| Small override file: item name to trade id | tiny, works at once | kept by hand, goes stale |
| **App reads `/data/static` at runtime** and prefers its ids over the bundled ones | corrects itself after a rename; same pattern as `TradeData.ts` | one more request; small change in upstream files; useless if the site's list is itself wrong |

Recommended: keep upstream's data as the base and add the runtime read, **if** the browser
check shows the list has different ids. If it has the same ids, no data change helps:
show "not available on bulk exchange" instead of the raw error and keep the trend price.
Report it upstream either way. Bundled ids stay the fallback when the request fails.

**Open questions to answer and teach:** how `pathofexile-dat` locates and decodes the
game's bundles and `.datc64` tables (and where its table schema comes from); what each
`config.json` table feeds; how the trade API data is joined to the game tables; how the
images are found.

**Status:** not started; the browser check above comes first. A trial run (patch route, tools installed outside the repo,
nothing committed, output diffed against Kvan's latest data commit) needs the owner's
yes on the packages. **Don't replace upstream's data files:** regenerating them would
conflict at every sync and cut against §21.

## 23. Price check: stat-group presets

**What:** for mods where buyers accept alternatives, add a switched-off search row that
matches them: spell levels on wands and staves (the item's element or all Spell), flat
attack damage on gloves, rings and quivers, and "extra damage as" on wands and staves (any
mix, as a sum). Only mods magic and rare items can roll count. Presets are a data file, not
code. Owner's request, 2026-12-15; preset list approved 2026-12-16.

**Key findings:** logged out, trade accepts `count` groups but refuses weighted sums; a
*switched-off* weighted group is accepted, and the owner's signed-in browser shows it ready
to tick. So sums travel in the Trade link only, and no login in the app is needed. Skill
levels are one mod family per item, so "any one of" is an exact `count` search that also
works in the app.

**Status:** designed, not built. Not released before the owner has played with it.

**Detail:** [notes/specs/2026-12-16-stat-group-presets-design.md](notes/specs/2026-12-16-stat-group-presets-design.md).

## 24. Price check: a "Rarity: Magic" switch on every magic item

**What:** on the Pseudo tab a magic item searches `rarity: nonunique`, so rares dilute the
result. The "Rarity: Magic" switch exists only when the item level is at least 4 below the
category's max useful level, and then sits under **Hidden** ("Item has too low an item level
to roll all mods"); above that there is no switch at all. Show it in the main row for every
modifiable magic item, **off by default** (owner, 2026-12-15).

**Why it's hidden:** upstream (`create-stat-filters.ts`, `finalFilterTweaks`), with no
recorded reason: removed 2025-09-13 (`9b7d89fa`), restored the next day (`f18150c1`), cut
off moved by 3 (`0cfe20a4`). Presumably a high-ilvl magic item is valued as a crafting
base, where rares compete. That doesn't hold for items priced on their mods, like a +3
fire spell skills wand.

**Where:** the same function; the magic-tablet chip just above it (`LOCAL_DIVERGENCE.md`
row 2) becomes a special case of the general rule, so fold it in and update that row.

**Waystones too (found 2026-12-19):** since upstream v1.0.102 a waystone (Map) gets only
the exact preset, like a tablet, and both are in `CONSUMABLE_CRAFTABLE_ITEM`, which
upstream's new exact-preset Magic chip skips. So a magic waystone may have the gap the
tablet switch (`49c9a080`) closed. Check whether it matters for waystone prices before
extending the switch.

**Not the same as** braseidon's clickable rarity badge (`notes/prior-art/CANDIDATES.md`,
C16): that only covers the Base Item tab's badge.

**Status:** ready to build.

## 25. Harden the local server before anyone signs in through the builtin browser

**What:** upstream's "Enable builtin browser" setting lets the owner sign in to
pathofexile.com inside the app; the session cookie then rides on every request through the
local proxy. A read-only audit (2026-12-15) found the password itself safe (real
`https://` page, no preload or node integration in the `<webview>`), but the proxy unsafe
to leave signed in:
- `main/src/proxy.ts` and `main/src/server.ts` check neither Host nor Origin, and the
  proxy strips Origin. Any local process, and in principle a web page via DNS rebinding
  against `127.0.0.1:<port>`, can act on the trade site as the owner. Dev mode's fixed port
  8584 makes that easier.
- `/uploads` and static serving join the URL onto a folder without blocking `..`; matters
  only with `--listen` on a LAN address.
- The cookie sits in Electron's default session on disk, probably unencrypted.

**Fix (small, local):** accept `/proxy` and `/events` only with Host `127.0.0.1` or
`localhost:<port>` and no foreign Origin; block `..`; optionally a separate session
partition for the webview and proxy.

**Status:** not needed for §23 (sums go out in the Trade link, opened in the owner's own
browser). Do this first if the builtin browser is ever used signed in. All findings are in
upstream's code; none are fork changes. The audit read code only.

## 26. Expedition in other game languages, German and French first

**What:** the Expedition price check works only with an English client. Make it read other
languages by translating each row to its English form right after the OCR
("3x Größere Chaossphäre" to "3x Greater Chaos Orb"). Prices, recipes and ratings then
work unchanged, and an English client skips the step.

**Reading is not the problem, our name lists are.** Measured 2026-12-25 with a throwaway
prototype: our own OCR script with the *English* Windows recognizer, on RuneHelper's
captures and truth (`external/RuneHelper/tests/data/<lang>/`, MIT), against the names on
poe2db's translated recipe page:

| Language | Panels | Name found | Wrong | Name and amount |
|---|---|---|---|---|
| German | 14 | 136/137 | 0 | 134/137 |
| French | 14 | 129/132 | 0 | 129/132 |
| Spanish | 14 | 127/132 | 2 | 125/132 |
| Portuguese | 14 | 126/131 | 0 | 126/131 |

Not measured: levels on gems and Flux (they decide the price), prices end to end, 1280
and 4K captures, and any language without Latin letters.

**What it takes:**
1. **Name lists.** poe2db has the page per language (`poe2db.tw/de/Runeshape_Combinations`);
   its 324 recipes came in the same order as the English page, so names pair up by
   position. `parseRuneshapePage` looks for an English tab id and needs a small change.
   Our `items.ndjson` alone covers 225 of 260 names; the generic "Unique ..." rewards are
   the main gap.
2. **Encoding.** `windows-ocr-recognize.ps1` writes its output in the console code page, so
   ü, ä and ß arrive as `U+FFFD`. Setting the output to UTF-8 fixed it in the prototype.
   Every OCR snapshot records the script's hash, so all of them must be re-recorded.
3. **English-only rules:** level and gem words (`parsing.ts`, `rune-identity.ts`), the panel
   title (`PANEL_TITLE` in `WidgetExpedition.vue`), and keys that drop every letter outside
   a-z (`normalize`, `normalizeComboRowText`).
4. **Amounts:** German and French write `3x` first; Spanish writes `x3` last; Portuguese
   writes a bare `3` first.
5. **Fixtures:** import RuneHelper's captures per language, with its notice.

**Order:** German and French; then Spanish and Portuguese; Russian, Korean, Japanese and
Thai last. Those probably need the matching Windows OCR language pack (untested).

**Also: find more open-source tools that do this in other languages,** and learn from them
before building. For each: how it gets the names, how it picks the language, what OCR it
uses for non-Latin text, how it handles amounts and levels, and whether it has captures
with truth we may import.
- **Already in `external/`, not yet read for this:** RuneHelper (9 languages, own OCR
  model), PoeAncientsPriceHelper (`locales/`, same Windows OCR as ours; frozen clone),
  poe2pricer (`data/names/`), poe2-ritual-checker (Korean Windows OCR), exile-appraiser
  (Traditional Chinese).
- **Then search GitHub** for others, including tools made by non-English communities and
  other projects built on this fork's Expedition code. Clone and analyse them with the
  `analyze-prior-art` skill; its read-only and licence rules apply.

**Worth it?** The owner plays in English, so this helps only other people who use the
code, and each language adds a list to refresh every league. Decide before building.

**Status:** measured, not started. After FINDINGS R55.

## 27. Ideas from Kalandra

**What:** the ideas worth taking from [Kalandra](https://github.com/davidcristian/Kalandra),
a price checker on the same base as ours that also reuses our Expedition work. Reviewed
2026-12-26 at `32381f70`: [notes/prior-art/kalandra.md](notes/prior-art/kalandra.md) says how
each works and in which file. AGPL-3.0: ideas only, never their code, data or pictures.

In the suggested order:

| # | Idea | Gain | Watch out for | Belongs to |
|---|---|---|---|---|
| 1 | Read the trade ids from the site's own list | Likely fixes the Sanguar searches; survives later renames | The site's bot check; Kalandra only has this as an open idea too | §22 |
| 2 | Keep the OCR process running | Most of our ~300 ms per scan is starting it | Memory; restarting it after a crash; must idle at zero when the widget is off | §4, option B |
| 3 | Refuse a near match when the text contains another real game word | Fewer wrong names, mostly in other languages | Must not lose rows we read correctly today | §26 |
| 4 | Estimated price for rares, from the listings already fetched | A quick "worth about X", no extra request | They report 20-35% typical error, tuned on a simulated market | new |
| 5 | Find the Expedition panel automatically, by paper brightness and window height | No region to calibrate | Large; could read rows worse than now, so test on every fixture | §18 |

**Smaller ones, to pick up with the item they belong to:** the amount format from the game's
own template text (§26), only the name text given to the OCR, on white (§18), and a custom
header on the local proxy (§25).

**Not now:** stash prices. Large, and its background searches use up the trade site's
search limit.

**Status:** ideas only, nothing started or measured here.

---

## 28. Place the Expedition box without fiddling

**What:** make the green box right without the player having to be careful: **trim a box that is
too wide**, for rune reading only. The price check keeps getting the box exactly as drawn, so
it can't change. (The other part, a default box that fits every screen shape, is done:
FINDINGS R65.)

**Why:** rune reading needs a tight fit. The app now shows how while the box is dragged
(owner, 2026-12-26: that explains it well), but the player still has to do it by hand.

**Known so far:** `notes/expedition/FINDINGS.md` R64. On two 4K panels, 220 box
placements each, 212 and 198 read right; the misses are boxes running well past the right
edge of the rows, about 40 px at 4K, which this is meant to catch.

**Where:** `main/src/vision/expedition-runes/panel-detector.ts` (`locatePanelColumns`).

**First step:** repeat the placement sweep; no placement that reads right today may be lost.

**Related:** §27 idea 5 finds the panel by itself, which would make this unnecessary.

**Examples of placing the box automatically**, each with a different method:

| Tool | How it finds the list | Licence |
|---|---|---|
| [ExilePact2](notes/prior-art/exilepact2.md#expedition-helper-layout) | Fixed proportions of the window's height, from the left edge. Simplest; 16:9 or wider only | MIT |
| [Kalandra](notes/prior-art/kalandra.md#expedition-prices) | Rows by paper brightness, sizes as shares of the window's height | AGPL-3.0: idea only |
| [poe2pricer](notes/prior-art/poe2pricer.md#expedition-price-check-remnant-list) | A corner of the parchment page, matched as a picture | MIT code; its pictures are game art |
| [MrW Overlay](notes/prior-art/mrw-overlay-poe2.md#expedition-prices) | OCR of the left 70% of the window, then text lines sharing a right edge | MIT |

[RuneHelper](notes/prior-art/runehelper.md#finding-the-panel-and-rows) (MIT) still needs a drawn
region but finds the panel's right edge inside it, which is close to the trimming planned here.
A cheap first test: do ExilePact2's proportions match the list in our full-screen captures?

**Status:** open, nothing started.

---

## 29. Set your own rune ratings in the app

**What:** every rune rated per character, in named presets that no update changes, shared as
`#RateMyRunes` text.

**Why:** what makes a rune bad depends on the build (owner, 2026-12-29). A caster that lives off
ailments is badly hurt by runes that protect monsters from shock, chill or ignite; another
character has other problems. One fixed list can't say that.

**Where:** [EXPEDITION_RUNE_TRACKING.md](notes/expedition/EXPEDITION_RUNE_TRACKING.md#ratings-and-presets);
the data and its refresh in [the data README](renderer/public/data/expedition/README.md).

**Must stay true:** prices and rune detection don't change; with rune tracking off, the widget
loads no ratings and detects no runes; rows stay one line.

**What poe2db's rune texts don't say, looked up 2026-12-29:**

- **Found:** Soul, from poe2db's [Union of Souls](https://poe2db.tw/us/Union_of_Souls); what
  Protective's shield does, from [Proximity Shield](https://poe2db.tw/us/Proximity_Shield)
  (the rune's "Verisium" variant is assumed to work the same); Oath's
  monsters spend their ward, from the
  [0.5.5 notes](https://www.pathofexile.com/forum/view-thread/4000864).
- **Still unknown:** Bait's effect; how much Power adds to Opulent; the chances of Death, Time,
  Rebirth, Celestial and Oath; how often Rage and Protective act; how strong Cyclonic's effects
  are; how hard the Remnant's own attacks hit (Earth, Moon, Sky, Tidal).

**Related:** [CANDIDATES.md](notes/prior-art/CANDIDATES.md#c6-rune-ladder-and-one-top-pick-row) C6
is another tool's personal rune order.

**Status:** done; tested in game by the owner, 2026-12-30. Released in v1.0.104-tonna.3.

---

## 30. Widgets you add once, which keep their settings

**What:** a widget kind of our own: at most one copy, Remove turns it off, "+" brings it back
with every setting. Expedition is the first to use it. The Save fix went with it: Save now
writes the file at once.

**Why:** removing the Expedition widget loses all its settings (owner, 2026-12-29), and future
tools need the same.

**A new tool gets it** with `addOnce: true` in its widget spec; the head of
`renderer/src/web/overlay/add-once.ts` says what the tool must do itself.

**Ruled out**

- Copying the settings out on removal and back on "+": a second place for the same data.
- Upstream's `single` (the XP tracker): it exists for everyone and isn't listed under "+".
- Converting the quest tracker: its hand ticks are forgotten on removal on purpose.

**Known limits**

- An older app version doesn't know the off flag: the widget comes back hidden, with its hotkey
  active and its settings intact.
- A hand-edited file with two Expedition copies, the newer one off, is not cleaned up.

**Status:** done (#150, #151), checked in game by the owner on 2026-12-29.

---

## 31. Write the settings file safely

**What:** write to a temporary file, rename it, and keep one backup to fall back on.

**Why:** all settings are one file, rewritten whole. An empty or unreadable file starts the app
on defaults, and the next save overwrites it; invalid JSON stopped the interface from
loading in a test (2026-12-29). A crash during a write could cause either.

**Where:** `main/src/host-files/ConfigStore.ts`, `initConfig` in `renderer/src/web/Config.ts`.
Both are upstream's.

**Status:** open. Owner: its own item, not part of §29 or §30.

---

## 32. Save settings as they change

**What:** no Save button; a change is kept at once. Nice to have (owner, 2026-12-29).

**Known so far:** the settings window edits a copy of the whole config, for every page, so this
can't be done for our pages alone without Save meaning two things. Each write is broadcast back
and closes the settings window. Cancel needs a replacement, and half-typed hotkeys must not
apply. The file would be written far more often, so §31 comes first.

**Status:** open, nothing started.

---

## 33. A skill for the other game data

**What:** what `update-expedition-data` does for runes, for the rest of the outside data: quest
tracker files, and whatever else a patch or league makes stale.

**Why:** the procedures are spread over several docs, and nothing says which to run after a patch.

**Where:** [EXTERNAL_RESOURCES.md](notes/EXTERNAL_RESOURCES.md) lists each source and its
procedure; §6 and §22 are related. The model is `.claude/skills/update-expedition-data/`: the
skill gives the order, the data's README holds the steps.

**Status:** open, nothing started.

---

## 34. README: show the rune ratings

**What:** redesign the README around rating runes per character, with a picture of the Rune ratings
tab and of rated runes in game.

**Why:** the owner sees it as a selling point (2026-12-30). The example: a sorcerer who lives off
ailments (Cast on Ailment, Spark). Tempest gives monsters 60% avoidance of shock and chill, and
Vision may reflect them, so both are marked Avoid and stand out in red. Another character doesn't
care. Default is a starting point, not the truth: say so.

**Where:** `README.md`, "Rune detection"; the example as `#RateMyRunes` text is Default with
`Avoid: tempest, vision`. The effects are in `renderer/public/data/expedition/rune-texts.json`.
§15 has the rules for screenshots.

**Status:** done; released in v1.0.104-tonna.3, 2026-12-30.

---

## 35. Notice the open Expedition list from a few pixels

**What:** check a few small spots of the screen for the list's colours, and run OCR only when it
is open. The widget could then stay on without the hotkey.

**Why:** watching all the time now costs a screenshot and a full OCR run per check, which the
owner notices in play (§4).

**Unsure (owner, 2026-12-31): this may not be useful. Think and test before building.**

- Every check still needs a full screenshot (§4, option D). If that is what's felt in play, this
  gains little. Measure screenshot and OCR separately first.
- If a long-lived OCR process (§4, option B) makes a scan cheap enough, this may not be needed.
- Do the colours tell the list apart from other screens? That needs captures without the list
  open. PoeAncientsPriceHelper's single brightness value barely did (105 against 101).
- A missed list means no prices, so the hotkey must always skip this check.

**Examples:** [ExilePact2](notes/prior-art/exilepact2.md#expedition-helper-trigger-and-capture)
(7 colour patches, every 500 ms),
[PoeAncientsPriceHelper](notes/prior-art/poe-ancients-price-helper.md#panel-open-detection-without-ocr)
(average brightness; read our note only, its upstream is off limits). Pros and cons:
[CANDIDATES.md C7](notes/prior-art/CANDIDATES.md#c7-cheap-pixel-gate-before-ocr).

**Status:** idea, nothing measured.

---

## 36. Remember Expedition rows that are scrolled out of view

**What:** while a list stays open, keep the rows already read, so the best reward still counts
after it scrolls out of view.

**Why:** the widget ranks only the rows on screen, so a better one above or below goes unseen.

**Unsure (owner, 2026-12-31): this may not be useful. Think and test before building.**

- How often is a list long enough to scroll, and the best row out of view? Note it during normal
  play first. If it is rare, drop this.
- The widget places prices beside their rows. Where would a hidden row's price go?
- Rows from the previous Remnant must never leak into the next list. A wrong price is worse than
  a missing one.

**Examples:** [ExilePact2](notes/prior-art/exilepact2.md#expedition-helper-remembering-scrolled-rows)
(joins two reads that share two rows),
[poe2pricer](notes/prior-art/poe2pricer.md#expedition-price-check-remnant-list) (an arrow points
to a best reward out of view),
[PoeAncientsPriceHelper](notes/prior-art/poe-ancients-price-helper.md#scroll-following-experimental-opt-in)
(follows the scroll; experimental there too; read our note only). Our notes on the last two
proposed skipping it.

**Status:** idea, nothing measured.

---

## Adding to this file

Keep an entry to: what, why, where the code is, what's already been figured out,
and what would be wasted effort. The point is that a future reader doesn't repeat
the investigation. Record dead ends as prominently as plans — the OCR doc's
blocked option D has already saved that investigation twice.
