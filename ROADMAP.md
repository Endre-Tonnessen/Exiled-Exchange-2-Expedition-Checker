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

**Speed up the OCR press (owner, 2026-12-11)** — later; measure first.

---

## 5. Island Rumours — a second mechanic, same pipeline shape

**What:** read the rumour list and mark each line with its value tier in place, as a
separate widget on the existing pipeline (capture, OCR, fuzzy-match a closed catalog,
overlay the verdict). The mechanic: `notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md` §6.

**Status:** not started. **Spike first (half an hour):** does Windows OCR read the
handwritten italic rumour font? If yes it is a cheap, renderer-only feature; if no it
needs a Tesseract path and the cost changes category. Also unverified in game: where
rumours appear and whether Sagas are a separate mechanism. The list is not fixed
(corrected 2026-12-08): at most three show at a time, so an overlay collects lines
across draws.

**Detail:** [notes/expedition/ISLAND_RUMOURS.md](notes/expedition/ISLAND_RUMOURS.md)
(staged data, sketch, sizing).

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

**Status:** do not start here. First settle what the blue frame means: one in-game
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
sometimes in game, while the suite scores cage 87/87. C2–C4 can't be judged until
§2 adds the frames that fail, hovered rows first.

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

**Decisions (owner):** <https://poe.gnejs.app/poe2/expedition> is the definitive
reference for how Expedition works as a mechanic (2026-12-08). Its data is free to use
however we like (2026-12-10); keep a source note with anything taken, as for poe2db.

**Status:** snapshot taken 2026-12-08 into `external/poe-gnejs-expedition/`
(gitignored). The cross-check against our mechanic doc is done: 18 inconsistencies in
[notes/prior-art/poe-gnejs-expedition.md](notes/prior-art/poe-gnejs-expedition.md), 8
corrected, the rest open; the claim-by-claim ledger is
[notes/expedition/AUDIT.md](notes/expedition/AUDIT.md). The site is a short player
guide, not a deep mechanic reference, so it is a cross-check, not a replacement.

**Next:** source each open inconsistency independently, settle them with the owner one
by one. Where the site and an observed fact disagree, record both and ask the owner.

**Detail:** [notes/expedition/KNOWLEDGE_BASE.md](notes/expedition/KNOWLEDGE_BASE.md).

---

## 15. README and release text revamp — done

Built for `0.16.3-tonna.1` (`LOCAL_DIVERGENCE.md` row 5). New features get their own
README section as they land. Screenshots must show no account or character names and
no machine paths; use invented names (dev mode's scenarios use them).

---

## 16. Move every screen like a normal window — dragging done, the rest open

**Done (#40):** a widget drags by its empty top area (`Widget.vue`,
`LOCAL_DIVERGENCE.md` row 12). Item check and Delve grid keep `move-handles="none"`.

**Open — the owner wants to revisit this (2026-12-15):**
- **Make ALL screens movable, settings screens included.** Settings is a fixed window
  and Price check is docked to the stash/inventory side; neither is a `Widget`, so the
  drag above doesn't reach them.
- **The Move button.** It stays for choosing the anchor corner (which way a widget
  grows), still in the old four-step flow (owner, 2026-12-09: "that is dumb").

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
- Python deps are not declared anywhere; from the imports: pandas, numpy, requests,
  cloudscraper, murmurhash, tqdm.

**Open questions to answer and teach:** how `pathofexile-dat` locates and decodes the
game's bundles and `.datc64` tables (and where its table schema comes from); what each
`config.json` table feeds; how the trade API data is joined to the game tables; how the
images are found.

**Status:** not started. A trial run (patch route, tools installed outside the repo,
nothing committed, output diffed against Kvan's latest data commit) needs the owner's
yes on the packages. **Don't replace upstream's data files:** regenerating them would
conflict at every sync and cut against §21.

## 23. Price check: search flat attack damage as a group

**What:** an item with, say, fire and cold "Adds # to # damage to Attacks" is searched for
exactly those two. Buyers mostly want any mix of fire, cold, lightning and physical, so the
search misses comparable items and the price is off. Add a grouped row that matches any mix.
Owner's request, 2026-12-15.

**Measured (2026-12-15, `/api/trade2`, league Conquerors of Wraeclast):**
- PoE2 trade has no pseudo stat for added damage (its 36 pseudos cover resistances,
  attributes, life, mana, ES, movement speed and mod counts), so it must be a stat group.
- "Adds # to #" filters compare the **average** of the two numbers: a fire filter of
  exactly 30 returned 24-36. The weighted-sum "Sum" column agreed with hand-computed averages
  on five listings.
- **`count` works logged out; `weight` and `weight2` don't.** Logged out, any weighted sum
  (even one filter, even the owner's working query) returns 400 "Query is too complex …
  Logging in will increase this limit." Logged in, in the browser, the weighted link works.
- The averages make the elements comparable: top tier averages fire ~34, lightning ~34,
  cold ~28.5, physical ~21 (poe2db). Lightning's 1-71 spread doesn't skew a sum.
- Trade ids (explicit): fire `stat_1573130764`, cold `stat_4067062424`, lightning
  `stat_1754445556`, physical `stat_3032590688`.

**Approaches:**
- **Count** (works logged out): "at least N of" the four, each with its own min/max. N
  defaults to how many the item has; each filter's min defaults to the item's weakest
  average, so a 1-5 lightning roll doesn't count.
- **Weighted sum**: one row, "total added attack damage ≥ X", each weight 1; X defaults
  to the item's sum of averages (40.5 for 21-34 fire + 10-16 cold). The better
  comparison, but needs a logged-in search.

**Where:** `renderer/src/web/price-check/trade/pathofexile-trade.ts` already emits
`type: "count"` groups (`TradeRequest`, and the `stat.tradeId.length > 1` branch);
filter rows come from `filters/create-stat-filters.ts`; resistances and attributes get
their pseudo rows from `filters/pseudo/index.ts`. A grouped row is new and needs a
`LOCAL_DIVERGENCE.md` row.

**Login already exists, upstream's way:** the price-check setting "Enable builtin
browser" opens trade links in an in-app `<webview>` (`PriceCheckWindow.vue`); signing in
there stores the session cookie, which the proxy sends with every search
(`main/src/proxy.ts`, `useSessionCookies`). Upstream's own "too complex" hint says the same
(`fix_complex_query` in `app_i18n.json`, matched in `TradeListing.vue`). The setting warns
that a malicious release could steal the POESESSID. **Not verified in the running app.**

**Upstream had weighted sums and removed them:** `f3497619` "Remove weighted sum calcs",
fixes upstream issue #654, 2025-09-09. They covered resistances only
(`createResistanceWeightFilter`); the old code is in `git show f3497619^`. Read #654
before rebuilding, to know why.

**Prior art (survey of `external/`, 2026-12-15):** MrW Overlay (MIT,
[notes/prior-art/mrw-overlay-poe2.md](notes/prior-art/mrw-overlay-poe2.md)) does exactly
this: a sum line for fire/cold/lightning "Adds # to # damage to Attacks" as `weight2`,
weight 1 each (`internal/overlay/pseudo.go`), pre-selected only when signed in;
alternative ids go in `count` groups (`frontend/src/lib/overlayQuery.ts`). Its comments
record the same measurement (signed out, any weighted group is refused; and/count pass),
and it maps the error to "sign in" messages (`internal/app/overlay_service.go`). It signs
in with a browser extension that hands over the POESESSID, stored with DPAPI. It also reads
the `X-Rate-Limit-Account` rules when signed in. No other clone uses weighted sums; XileHUD
logs in for merchant history only.

**Open:** check the builtin-browser login in the running app. Which other groups (spell
damage, "% increased X damage") need the same treatment.

**Status:** researched. Owner wants **both**, count and weighted sum (2026-12-15); the
sum depends on the login question above.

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

**Not the same as** braseidon's clickable rarity badge (`notes/prior-art/CANDIDATES.md`,
C16): that only covers the Base Item tab's badge.

**Status:** ready to build.

## Adding to this file

Keep an entry to: what, why, where the code is, what's already been figured out,
and what would be wasted effort. The point is that a future reader doesn't repeat
the investigation. Record dead ends as prominently as plans — the OCR doc's
blocked option D has already saved that investigation twice.
