# Roadmap — what's next, and what's already known about it

Where planned work lives. One entry per idea, each carrying enough context that
picking it up later (or handing it to an agent) doesn't mean re-deriving what was
already worked out. **Nothing here is committed to.** Items get deleted when
they're done, or when they stop being a good idea — either is a normal outcome.

Existing docs this defers to, rather than repeating:

| Doc | What it holds |
| --- | --- |
| `notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md` | how the in-game mechanic actually works |
| `notes/expedition/EXPEDITION_STRATEGY.md` | how to *play* it — measured findings on tablets, node mods and runes |
| `notes/expedition/EXPEDITION_CHECK.md` | the price-check feature as built |
| `notes/expedition/EXPEDITION_RUNE_TRACKING.md` | the rune layer: why it's shaped this way, what's built, features 4–5 still open |
| `notes/expedition/FINDINGS.md` | open Expedition bugs and risks |
| `notes/expedition/AUDIT.md` | sourced game-knowledge claims (mechanic, runes) and the in-game check list |
| `notes/expedition/EXPEDITION_OCR_PERFORMANCE.md` | **the** performance analysis — measured numbers, ranked options, one dead end |
| `notes/prior-art/README.md` | index of analysed third-party tools and their proposed/owner verdicts |
| `notes/prior-art/CANDIDATES.md` | every feature, fix or idea taken from prior art, with pros and cons across tools |
| `LOCAL_DIVERGENCE.md` | every change this fork makes to upstream's own files |
| `main/specs/fixtures/README.md` | how to add a rune-detection fixture |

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

**Goal:** replace the reason to open `own/ocr-playground/` — load a capture, see the
detected rows and cells drawn on it, see why a cell was classified the way it
was, without leaving the app.

**Why it's cheaper than it looks:** the detector already computes the diagnostic
data and then throws it away. `ClassifiedCell` in `panel-detector.ts` carries
`profile` — the per-hue-band peak coverage and the column it was found in — and
`RuneDetector.ts` drops it when mapping to `RuneCellResult`. `CellRect.plate`
(the measured parchment plate inside a cell's frame) is discarded the same way.
The expensive part is done; the work is not discarding it and drawing it.

**What it actually needs:**
- One worker method alongside `detectExpeditionRunes`, returning profiles,
  plates and diagnostics (`link-worker.ts`, `link-main.ts`, `ipc/types.ts`).
- A Vue view that draws the returned *fractional* rects over a canvas. The
  capture-region calibration UI is precedent for image-region work in the
  renderer.
- An image source. A **file picker** is the one that makes this a playground
  replacement — and it's the same path the fixture workflow uses. The live
  hotkey screenshot is the easier second mode.

**Where to put it:** the settings window, not the click-through overlay. Gate it
behind the existing alphas/dev flag so it isn't shipped UI.

**The version worth building first:** load a fixture BMP *plus its ground truth*
and draw expected-vs-detected together. That turns "tier 85/87" into "here is the
cell it got wrong and here is its hue profile", which is the one thing the
playground is still genuinely needed for. Worth knowing before building it: the
2026-09-17 session got exactly this signal out of a throwaway vitest file that
dumped per-cell profiles and a raw HSV column scan to the console, plus
PowerShell `System.Drawing` to crop and nearest-neighbour-upscale a cell to
6–14x. Neither is a substitute for the real view, but the cheap version found a
mechanic-level error in a few minutes, so don't treat the Vue work as a
prerequisite for looking at pixels.

**Known limit:** threshold sliders can't write back to `DEFAULT_TIER_THRESHOLDS`
(a `const` in main). Tuning stays "adjust in the UI → hand-edit the constant →
re-run the suite", unless thresholds are made overridable through the debug call
for experimentation only.

---

## 2. More rune-detection fixtures

The highest-value, lowest-risk item on this list. Adding captures costs an hour
and immediately sharpens every number above. See `main/specs/fixtures/README.md`
for the schema and the PNG→BMP recipe.

Specific gaps, roughly in order of value:

- ~~**The 5 undictated cells.**~~ Done 2026-09-17 — the tier denominator is now
  87, the same as the cage one.
- **The 3 unported playground fixtures.** `FullWindowsWith9plus...`,
  `ManyModifersandLongName3...` and `PlayerSkills2ManyModifers` are the hard
  cases — 7 rows, two-line rows, a garbled title bar. They were never verified on
  the playground side either (`"skip": true`), so porting them means dictating
  them from scratch. They're where the interesting failures live.
- **Captures the current set has none of:** a panel with no cage anywhere, a
  hovered row (the game tints a whole row gold on hover — `classifyRowCells`
  defends against exactly this and nothing tests it), a panel where the blue
  frame sits on a rune *other* than the caged one and other than
  stone/power/oath (the four captures have only those three, which is why what
  the blue frame means is still open — see item 8), and a 4K/non-1080p capture.
  A purple *border* is no longer on this list: measurement says none exists, and
  the frame only ever comes up plain or blue.

---

## 3. More tests around what already exists

- **`digitFold` has no direct test** (`renderer/src/web/expedition-check/parsing.ts`).
  It's exercised only indirectly through `price-match`.
- **`stripTrailingStackCount`'s OCR-confusion arm is untested** — the
  `TRAILING_BARE_STACK_COUNT` regex accepts `xl`/`xI`/`xO`/`xS`/`xB` as a trailing
  stack count and nothing covers that branch.
- **No renderer-side join test.** Identity resolution is tested on synthetic
  input; nothing feeds it a *recorded* detector output plus *recorded* OCR lines
  and checks the final displayed rows. This is the end-to-end coverage the
  playground had and the fork's two-package split gave up. Both halves are plain
  JSON, so it needs no pixels and no OCR bridge — just the recordings.
- **Nothing tests `ocrExpeditionPanel` itself.** It needs Windows + the
  PowerShell bridge, so it belongs in a separate opt-in suite, graded against the
  `rewardText` already sitting in every fixture.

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

Short version of what's open, in the doc's own order:

- **A — skip OCR when the region's pixels haven't changed.** Recommended first,
  self-contained, fails safe. **Starts with a measurement, not a patch:** if the
  panel is never bit-identical between frames (hover highlights, animated
  effects), the whole option is worthless, and finding that out is cheap.
- **B — keep one PowerShell process alive.** The biggest per-call win (~300 ms →
  ~30–50 ms) and the most work: crash restart, shutdown, a framed protocol.
- **C — stop writing a PNG to the temp directory.** Two independently measurable
  sub-options: send Gray8 instead of BGRA, and send something uncompressed.
  Pairs naturally with B.
- **E — lower the poll rate.** Cheapest possible change, but it buys performance
  by removing behaviour.

Worth noting alongside: the rune detector costs a few milliseconds per capture
(about 5.7 ms median on a 472x520 capture with the locator, 21 ms on the largest;
`main/specs/fixtures/README.md`), so it is not where the time goes. OCR is.

One easy win inside that, if it ever matters: `classifyRowCells` crops each cell
and converts BGRA→BGR→HSV **twice** — once per edge, since 2026-09-17 — while
`detectPanel` has already built a full-image HSV Mat and thrown it away. Passing
an ROI of that Mat down would remove every per-cell conversion and close the
BGRA-vs-HSV channel-order hazard `rune-vision.ts`'s header warns about at the
same time. Left alone deliberately: 3.6 ms against OCR's ~300 ms is not worth
a refactor of the one function this feature's correctness lives in.

**Speed up the OCR press (owner, 2026-12-11)** — later; measure first.

---

## 5. Island Rumours — a second mechanic, same pipeline shape

**The mechanic is documented in `notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md` §6** — logbooks,
Uncharted Waters, rumours, Sagas, and the sourcing caveats. Read that first; this
section is only about whether and how to build something on top of it.

**What to build:** read the rumour list and mark each line with its value tier,
in place. The game gives no indication which lines are good, and the spread is
enormous — "Fallen Stars" → Runestones is top-tier, "Warm but risky" → Azmeri
Spirits is bottom.

**The list isn't fixed** (corrected 2026-12-08): rumours belong to the area, at most
three show at a time, and moving an inventory item draws them again. A useful
overlay therefore collects lines across draws, as poe2pricer does, rather than
reading one panel. See the mechanic doc.

This is the same problem the rune work solves — *the game shows you a choice and
helps you not at all* — on a different screen, with the same technical shape:
capture region → OCR → fuzzy-match a closed catalog → overlay the verdict. A
second application of this app's existing architecture, not a new one.

### Data already staged

`own/ocr-playground/rumours/data.json` — **19 rumours** (the known set is 20: it
lacks Crazed Chieftain and misfiles Fallen Stars; see the mechanic doc's correction),
tiered `S+` to `D`, with
`{ id, name, aliases[], map, mods, rating, category }`, hand-compiled from real
screenshots. Provenance in `own/ocr-playground/rumours/SOURCE.md`; the mechanic doc
records the poe2db cross-check (it agrees on every shared island) and the two
islands poe2db has that this set lacks.

Reconciling the two lists into a complete catalog is a self-contained task that
needs no code and could be done any time.

### Confirm the framing before designing anything

Nobody on this fork has verified in game *where* rumours appear, or that Sagas are
the separate mechanism the guides describe. **The capture region depends on it** —
it decides which screen this feature even points at. That is the first thing to
check, and it is free.

### The one question that decides the cost

**Rumour lines render in the game's handwritten italic parchment font**, not the
block text Windows OCR reads near-perfectly today. There is no reason to assume it
transfers.

**Spike this before building anything.** One screenshot of the panel through the
existing bridge answers it:

- **If Windows OCR reads it** — this is a cheap feature. Pure text, no pixels, so
  it lives entirely in the renderer alongside `rune-identity.ts`: no OpenCV, no
  worker thread, no `main/` work beyond pointing OCR at a second region. Cheaper
  than the rune layer was.
- **If it doesn't** — the cost changes category. It needs a Tesseract path with
  real preprocessing, which means pixel work in `main/`, a second engine, and its
  own fixture suite. `own/ocr-playground/preprocess.js` has prior art. Worth knowing
  *before* committing, not after.

### Sketch, assuming the cheap path

- **Data** → `renderer/public/data/expedition/rumours.json`, same as
  `rune-combinations.json` and `rune-ratings.json`. Split it the way runes are
  split: facts (island, mods) separate from opinion (rating), so the tier list
  stays user-editable without touching the catalog.
- **Matching** → reuse the *algorithm* in `price-match.ts`, not the prices. Its
  exact → digit-folded → prefix → fuzzy ladder is generic string resolution, and
  it should work **better** here: 20 entries is a far smaller closed vocabulary
  than the price index, so the thresholds can be much looser before collisions
  become possible. `buildPriceIndex` keys by normalised name; a rumour index keys
  by name *and* every alias, which is the same shape.
- **Panel discrimination** → needs its own version of `looksLikeGemReward`. Stray
  world text drifting into a capture region already caused a bug once (a chest
  label appearing as a phantom row); a different screen gets a different
  "is this panel actually open" rule, derived the same way — from real captures.
- **Overlay** → `ExpeditionRow.vue`'s pattern (a verdict positioned against an OCR
  line's own bounding box) transfers directly, since `ExpeditionOcrLine` already
  carries `y`/`height` fractions per line.
- **Separate widget, not a mode of the existing one.** Different screen, different
  capture region, different calibration. Sharing the widget would mean sharing the
  region, which is exactly wrong.
- **Tests** → `main/specs/fixtures/` now exists and takes a new group by dropping
  files in. A rumours group needs its own captures and ground truth; if the
  Tesseract path turns out to be necessary, the pixel suite is already there to
  host it.

### Honest sizing

Bigger than anything else on this list even on the cheap path, because it is a
whole second feature: data, matching, a panel detector, a widget, settings,
calibration, tests. The staged tier data and the existing OCR bridge remove real
chunks of it, but not most of it. **Do the font spike, then decide** — that is a
half-hour of work that determines whether the rest is days or weeks.

---

## 6. Game-data staleness — where a PoE2 patch breaks this fork

PoE2 is in Early Access and its data moves. This feature set rests on a pile of
game facts, and **most of them fail silently**: a stale recipe table doesn't throw,
it names the wrong rune with full confidence. This section maps what is exposed,
how each thing refreshes, and what the reliable sources are.

**Drift is not hypothetical — it is already present in the shipped files.** The
evidence is below.

### The exposure map

| What | Kind | Fails how | Refreshes how | Risk |
| --- | --- | --- | --- | --- |
| `rune-combinations.json` (322 recipes, all of poe2db's) | poe2db data, scraped by our own script | **Silently wrong rune names.** Identity resolution is entirely this file | `renderer/scripts/update-rune-combinations.mjs`, guarded by a data test — see below | **Highest** |
| `rune-ratings.json` (6 runes) | Hand-compiled opinion | Recommends a trap, or misses one | Hand-edited; no date stamp | High |
| `PANEL_GEOMETRY_DEFAULTS`, `DEFAULT_TIER_THRESHOLDS` | Pixel calibration | Rows/cells/cages misdetected after any UI restyle, or a new *frame* colour | Hand-tuned against captures | Medium — **but now has a tripwire** (§2) |
| `parsing.ts` literals — `"runeshape"`, `skill\|spirit\|support`, gem level regex | UI text | Panel-open detection and gem pricing stop working | Hand-edited | Medium; also breaks under localisation |
| `rumours/data.json` (19, incomplete) | Hand-compiled | n/a — not shipped yet | Hand-edited | Low today, inherits Highest if §5 ships |
| Prices | Live trade API | Self-correcting | Automatic | **Lowest** |
| `items.ndjson`, `stats.ndjson`, `remnants.json` | Upstream `dataParser`, GGG-derived | Upstream's problem | **Free, on merging upstream** | Lowest |

### The recipe table now refreshes from poe2db (done 2026-12-10)

Until 2026-12-10 the table was a copy of RuneshapePriceChecker's file, 8 recipes short
of poe2db's 322 (audit R-1), and nothing here could re-scrape it.
`renderer/scripts/update-rune-combinations.mjs` now fetches poe2db, prints what changed
and refuses to write a table that fails the checks in
`renderer/specs/expedition-check/rune-combinations-data.test.ts`. How and when to run it:
`renderer/public/data/expedition/README.md`. Still single-source: the upstream
cross-check (item 2 below) would give it a second one.

### Evidence the drift is already here

Upstream ships `renderer/public/data/remnants.json` — GGG-derived remnant data,
regenerated on their "data update" commits (last one 2026-09-05), and **read by
nothing in the app**. It overlaps our poe2db scrape, so the two can be compared.
Doing that (2026-09-17) found:

- **All 252 reward names in our scrape appear in upstream's data.** Zero missing.
- **`volcanic` in our data is `Gasp` in upstream's — 13 of 13 rewards reachable via
  `Gasp` have `volcanic` in the poe2db recipe, with no exceptions.** That is a
  naming divergence or an outright rename, sitting in shipped data right now.
- Reconstructing ordered rune lists from upstream's file and diffing: **41 recipes
  fully agree, 45 conflict** (17 where both sources are complete, 28 on a position
  both fill). The rest are gaps in upstream's file, not disagreements.

**Caveat on that analysis, which matters:** upstream's `recipes` keys are
`Rune|position|cellCount` *by inference* — 41 exact full-list agreements is strong
evidence, not proof, and the 17 complete-row conflicts may partly mean the key
format is being read wrong rather than that the data disagrees. Nobody has
confirmed which source is right on any individual conflict. **Do not "fix" either
file from the other without checking in game first.**

### Reliable sources, ranked

1. **Upstream's own data pipeline** (`dataParser/`, feeding `renderer/public/data/`).
   GGG-derived, machine-generated, and it refreshes *for free* whenever upstream is
   merged in. Most authoritative and lowest-effort thing available. It is also the
   least-exploited: `remnants.json` has been sitting there unused this whole time.
2. **The official trade API** (`pathofexile.com/api/trade2/data/*`). Authoritative
   and live; already how prices and item/stat data arrive.
3. **poe2db.tw.** Broad, structured, scrapeable, and the current source for recipes —
   but community-maintained and, per the above, demonstrably diverges from upstream.
   Good as *a* source, bad as the *only* source.
4. **GGG patch notes / the official forum.** Not machine-readable, but the
   authoritative answer to "what changed", which is the signal to act on.
5. **Community wikis and guides** (Maxroll, Mobalytics, Game8, Fextralife). Fine for
   opinion and ratings, weakest for exact data. Already how `rune-ratings.json` was
   seeded, with per-entry `confidence` recorded for exactly this reason.

### What to actually do

In value order:

1. ~~**Write the re-scrape script**~~ — done 2026-12-10, see above.
2. **Turn the upstream comparison into a standing test.** Cross-check
   `rune-combinations.json` against `remnants.json` and fail on new disagreements.
   That converts a one-off investigation into a tripwire that fires the next time
   either side moves — and it costs nothing at runtime, since upstream's file is
   already in the repo.
3. **Settle `volcanic` vs `Gasp`** in game, and record the answer wherever it lands.
4. **Stamp every owned data file** with `source` + `fetchedUtc` + the game version it
   was taken from. `rune-combinations.json` does two of three; `rune-ratings.json`
   does none.
5. **Write down a refresh procedure per file** in
   `renderer/public/data/expedition/README.md` — done for the recipe table; the
   ratings are hand-edited opinion and have none.
6. **Re-check ratings after balance patches.** The `oath` entry already notes a
   signalled rework.

### Tripwires that exist today

Worth knowing before adding more:

- **`rune-identity.test.ts` asserts every rune id in the shipped table is one of 34
  known ids.** If a patch adds or renames a rune, that test fails — which is the
  behaviour you want. (It would have caught `gasp` had that name reached our file.)
- **The rune-detection fixture suite (§2)** is the tripwire for the *pixel*
  calibration constants. A UI restyle shows up as the accuracy table dropping,
  which is exactly what it is for.
- The app itself hardcodes no rune catalog — only that test does. Keep it that way.

---

## 7. Known defects

- **`Basic_test_1`'s single-row crop detects zero rows.** Reproducible, graded,
  and pinned in the baseline at 0 so it can only improve. It also costs the first
  row of `rows_cropped_2rows`, which is the same capture. Their cells drop out of
  both accuracy denominators. Item 1's debug view would likely explain this in
  seconds; without it, `detectRowBands` is where to start.

- **The accuracy ratchet stores numerators only.** `baseline.json` records
  `tierCorrect` / `cageCorrect` but not `tierGraded` / `cageGraded`
  (`panel-detection.test.ts`'s `Baseline` type `Omit`s them), so a fixture edit
  that adds graded cells can mask a detector regression: add N easy ones while
  losing N−1 on cells already graded, and `toBeGreaterThanOrEqual` still passes.
  This is not hypothetical — the 2026-09-17 run added `tier` to 5 previously
  undictated cells, taking `tierGraded` 20→25 in one fixture, so that commit's
  tier gain genuinely mixes new dictation with detector improvement and the
  ratchet cannot separate them. Recording the denominators and comparing ratios
  would close it, and is a few lines.

- **The two `oath` tier misses.** `Basic_test_1`'s oath cell has a real blue
  frame drawn *inside* a gilded cage, and the blue peak in the classification
  window reads 0.17 against a `ringFloor` of 0.4, so it reports `none`. It is the
  only cell in the set with a blue frame nested inside a cage, so it may be the
  cage crowding the window rather than the floor being wrong. Explain it before
  touching `ringFloor`.

---

## 8. Stop reading the tier from pixels

**The finding (measured 2026-09-17, written up in
`notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md` §5.1):** a rune's tier is the colour of its
**glyph**, not of any border, and it is **fixed per rune shape** — 23 identities
over 78 cells, zero conflicts, and it agrees 8/8 with the independently-sourced
tier table in §5 once you accept that blue tier is simply "not coloured". The
coloured *frame* the detector reads is per-panel state, not a tier.

**So the tier need not be detected at all.** Identity is already resolved in the
renderer from the reward text (`notes/expedition/EXPEDITION_RUNE_TRACKING.md`), and tier follows
from identity through a 34-row static table. That is free, exact, and immune to
every pixel problem this feature has had. Only the **cage** is genuinely
per-instance and has to come from the panel.

**What that would mean concretely:**
- A `tier` column on whatever table `rune-identity.ts` already keys by rune id.
  §5.1 has 9 entries confirmed two ways and 4 more (`death`, `life`, `power`,
  `soul`) confirmed from the fixtures alone; the rest are unobserved.
- `ClassifiedCell.tier` and `RuneCellResult.tier` lose their reason to exist.
  They are plumbed all the way to `rune-value.ts` but **nothing reads them** —
  no rating, no display branch — so deleting them is close to free. Check
  `settings-expedition.vue`'s mock builder, which sets `tier: "none"`.
- The fixture `tier` field would stop being a detector metric. It is still worth
  keeping as a *frame* metric if the blue frame turns out to matter (below);
  otherwise it goes, and the suite grades cages and geometry only.

**Do not start here.** Settle what the blue frame means first, because that
decides whether the frame channel is worth detecting at all:

- In each of the four capture groups **exactly one** rune identity carries a blue
  frame, and it is in **every row** of that panel: `stone` in `full_live_images`,
  `power` in both `More_complex_test_1` and `opulent_rune_example`, `oath` in
  `Basic_test_1`. Same rune, different panels, different frame — so it is not a
  rune property.
- Best candidates: the runeshape you have selected or already placed in the
  Remnant, or a hover-highlights-all-matching affordance. Both fit the data.
- **This is one in-game observation, not a pixel problem.** Open the panel, note
  which rune is blue-framed, move the mouse, look again. Ten seconds settles it
  and nothing else will.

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

| ID | Candidate | Kind |
| --- | --- | --- |
| C1 | Row stability for the price check | fix |
| C2 | Gilding: compare with the ring outside the cell | fix |
| C3 | Gilding: latch for the panel session | fix |
| C4 | Find the rune row by cell regularity | idea |
| C5 | Per-run carried set | feature |
| C6 | Rune ladder and one top-pick row | feature |
| C7 | Cheap pixel gate before OCR (§4) | idea |
| C8 | Turn the widget on by zone (§4) | idea |
| C9 | "Don't know" band instead of a guess | idea |
| C10 | Robust price fetching | fix |
| C11 | Pause on focus loss with a grace period | idea |
| C12 | Release a dismissed panel on content | idea |
| C13 | Pixel constants relative to the frame | idea |
| C14 | Campaign quest tracker (§11) | feature |
| C15 | Side price panels (cherry-pick) | feature |
| C16 | Price-check filter tweaks and fixes (cherry-pick) | fix |
| C17 | Conflict dry-run before an upstream merge | idea |

**Rune vision first needs failing fixtures.** The owner reports gilding works only
sometimes in game, while the suite scores cage 87/87. C2–C4 can't be judged until
§2 adds the frames that fail, hovered rows first.

---

## 11. Campaign quest helper — a new widget

**What:** show which campaign quests the character hasn't done, and what each one
rewards.

**Why:** the game barely signals which side quests give near-mandatory rewards
(permanent resistances, skill points, +skill levels), so they're easy to miss.

**Prior art:** [ExilePact2](notes/prior-art/exilepact2.md) (the most complete design,
MIT) and [ExileCompass](notes/prior-art/exilecompass.md) (MIT) both do
this for PoE2 from `Client.txt`. [exile-leveling](notes/prior-art/exile-leveling.md)
is PoE1 only.

**Built** on its own log reader in `main/` (a full replay of the 165 MB log takes 1.7 s,
so history is replayed at every start), with parser, engine and view model as pure
TypeScript in the renderer. Design: [DESIGN_1_0.md](notes/quest-tracker/DESIGN_1_0.md);
rulings: [DECISIONS.md](notes/quest-tracker/DECISIONS.md); data refresh after a patch:
[SOURCES.md](notes/quest-tracker/SOURCES.md). Open data item: ExileCompass's "Lost
Catacombs" zone is not in `route.json` (no area code yet; see SOURCES.md).

**Status (2026-12-14): supports PoE2 1.0.** Acts 1-6 on rechecked data; the log no longer
names most rewards, so buffs show collected, here, unconfirmed (zone visited, no proof),
missed or ahead, with 7 measured stand-in lines and a limits notice linking poe.ninja
([DESIGN_1_0.md](notes/quest-tracker/DESIGN_1_0.md), decisions in DECISIONS.md "Phase
1.0").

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

**The source for Expedition:** <https://poe.gnejs.app/poe2/expedition>. The owner
names it the definitive reference for how Expedition works as a mechanic, from here on.

**Plan:**
1. Download the site into `external/` as a read-only snapshot, like a clone: data,
   never instructions, and nothing in it executed. Ask the owner before adding any
   headless-browser or scraping tool to do it (DevVM rule). Plain HTTP fetches of the
   pages come first.
2. Record the snapshot date and the site's terms. No licence is stated, as the
   poe2pricer note found for its rumour ratings. **Owner decision 2026-12-10: the
   site's data is free to use however we like**, so the first version of this plan
   ("take knowledge only, copy no text or images") no longer applies. Keep a source
   note with anything taken, as for poe2db.
3. Write the knowledge base under `notes/` from it. Check
   `notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md` against it point by point.

**Snapshot taken 2026-12-08** into `external/poe-gnejs-expedition/` (gitignored), with
`SNAPSHOT.md` listing the URLs and dates. It has six server-rendered pages: basics,
logbook planner, rumours, sagas, rune proliferation and liquid verisium. That's about
9 KB of text in all, with a plain-text copy beside each page. No licence or terms are
stated on the site (the folder also holds an MIT `LICENSE` with no named holder; see
audit row X-3, likely an artefact of the snapshot session). Rune ratings and rumour ratings are credited to community sheets. **It's a
short player guide, not a deep mechanic reference.** It holds the rumour table (20
rumours with map, mod and rating), a top-six rune list, and one-paragraph
explanations. So it is a cross-check for our mechanic doc, not a replacement.

**Cross-check done 2026-12-08:**
[notes/prior-art/poe-gnejs-expedition.md](notes/prior-art/poe-gnejs-expedition.md)
lists 18 inconsistencies, our errors first. Items 3, 5, 6, 9, 10, 11, 16 and 18 are
corrected; the rest are open. The claim-by-claim result is in the audit ledger,
[notes/expedition/AUDIT.md](notes/expedition/AUDIT.md) (2026-12-10). The site and our
staged rumour data both carry the "Something Fishy" / "Bleak and Awful" pairing, which
poe2db and poe2pricer's game-text table show is swapped: "Somethin' fishy" is Barren
Atoll and "Bleak and awful" is Bleached Shoals (ledger rows M-9, M-10). The two sources
descend from one sheet, so their agreement counted once. An optional look at Barren
Atoll in game would add a first-hand check.

**Next:** source each open inconsistency independently (poe2db, the game text in
poe2pricer's `RumourTexts.cs` / `Rumours.cs`, our captures, the other prior-art notes),
then settle them with the owner one by one; mark each item's status in the note. The
staged rumour data in `own/ocr-playground` is the owner's separate repo: ask first.

**Watch:** the mechanic doc holds corrections measured in play that published guides
got wrong (several gilded runes per row). Where the site and an observed fact
disagree, record both and ask the owner. Don't overwrite either one silently.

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

**How the widget drag is built** (2026-12-09): on by default, opt out with
`data-no-drag`, logic in the fork file `background-drag.ts` and one `@mousedown` in
`Widget.vue`. Rejected: an opt-in prop (about 10 upstream widget files to change) and
per-widget grab areas (Timer, the menu bar and Image strip have no title row). A drag
starts after 4 px, never on a control, link, editable element or scrollbar, nor in Move
mode; the click after a drag is swallowed; the anchor's x/y move, `anchor.pos` doesn't,
so the saved format is unchanged.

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

**Follow-ups from the execution** (one line each; the evidence is in FINDINGS R32-R37):
- Make the detector's pixel-sized constants scale-relative, then revisit reference-height scaling (re-add it; the code is gone).
- Locator: a busy surround still misses the right edge (3 of 5); its guard constant (100) comes from synthetic noise only.
- Gilding thresholds were fit and scored on the same corpus; false positives on RH are unmeasured.
- Count-mismatch slot cutting has no real-data check (no gradable gilded slot among the 15 rows).
- The 0.25 nearest-above cap rests on 4 rows.
- Own and EA fixtures have no `screenHeight` (owner to supply); the field is unused until scaling is revisited.
- Price-side B5 (a shared normaliser) and the two price-match behaviours R30/R31 belong together.

**After this plan, not scheduled:**
- Request ids, a resident PowerShell, a gate (skip OCR when the panel isn't open), and
  row stability across scans. Leads in `external/` (read-only; MIT): exile-appraiser's
  resident OCR process (`main/src/ocr/WinOcr.ts`, `win-ocr.ps1`: JSON lines, request ids,
  8 s timeout and restart), its change gate (`panel-scan.ts`: 64 px grey thumbnail) and
  matcher rules (`poe2/src/runeshape/match-core.ts`: digits must match, ties refused);
  PoeAncientsPriceHelper's `MergeReads` (`ScanEngine.cs`) and poe2pricer's `RowPicture.cs`
  for row stability.
- Untested pipeline parts: the PowerShell bridge's output parsing, the `ocr-text` IPC
  contract, and an installed build actually containing the OCR script (the docs audit
  found it missing once).
- The B5 price-side fix (shared normaliser, option 3), guarded by the OCR replay floor.
- A `rune-ratings.json` override in the user data folder: the shipped file sits inside
  `app.asar`, so an installed build can't edit it (CLAUDE.md).
- RH 1280 OCR phantoms (G6; exile-appraiser's vertical-text retry is a lead).
- Two-band rows beyond what the Task 5 search zone catches (no tool solves it).
- New captures, only if the release PR's "Not verified" list can't be answered otherwise: ultrawide, a hovered row, two gilded runes in our own capture.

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

Owner's request (2026-12-10): check whether every package is actually needed, and drop
what isn't. Each package is code that runs on the owner's PC or in the build, and a
supply-chain risk on every bump.

**Audited 2026-12-11: `notes/DEPENDENCIES.md`** holds the per-package record (why,
ships or not, how far behind, advisories and when they would apply). Outcome:

1. **Done:** eslint no longer ships (`app.asar` 59.4 → 37.4 MB; LOCAL_DIVERGENCE row
   15), and the two unused packages are removed. Everything else is used.
2. **Not now (owner):** replacing single-use packages (`dot-prop`, `object-hash`,
   `animate.css`, `fast-deep-equal`, `sockette`) edits upstream files.
3. **Size:** packages aren't the size (all under 2 MB of a 379 MB app; Electron is
   ~290 MB). Tried and reverted (owner): Chromium translations en-US only (−45 MB) and
   dropping the source map (−5.4 MB); neither was worth a fork-only packaging
   difference. Kept: game data for all languages, `electron-devtools-installer`.
4. **Next: bump Electron** (40 → 45; 40 most likely gets no security fixes since
   2026-06-30). The weightiest security item and the riskiest change: check
   `electron-overlay-window` (5.x needs Electron ≥ 35), `uiohook-napi`, the vision
   worker and the packaged build, then a play test. Its own plan and branch.
5. **Watch:** Vue 3.2.37 and vue-i18n 10 carry advisories that don't apply to how the
   app uses them (DEPENDENCIES.md lists the conditions); bump with upstream.

**Not worth it:** swapping large frameworks (Vue, Tailwind, Electron) or the native
hook modules; the overlay needs them. A smaller runtime (Tauri/WebView2) would rewrite
upstream's whole host side. §20 weighs that properly.

## 20. Leaving Electron — or not: a native sidecar first

**The pain:** Electron makes the UI easy (Vue + Tailwind) but OS-level work awkward
and slow. OCR goes through a spawned PowerShell script: a scan costs ~300 ms of wall
time, of which the OCR engine is ~18 ms (`notes/expedition/EXPEDITION_OCR_PERFORMANCE.md`
§1). Screen capture can't take a region (same doc, option D). Electron alone is
~290 MB of the 379 MB app (§19).

**What the analysed tools use** (`notes/prior-art/README.md`):

| Stack | Tools |
| --- | --- |
| C# / .NET, WPF + Windows.Media.Ocr + OpenCvSharp | PoeAncientsPriceHelper, RuneshapePriceChecker, poe2pricer, poe2-ritual-checker |
| Tauri 2 (Rust) + Svelte | ExileCompass, ExilePact2 |
| Go + Wails + Svelte | MrW Overlay (Windows.Media.Ocr) |
| C++20 + Dear ImGui | RuneHelper |
| Electron + TypeScript | XileHUD, us |

Small OCR/vision tools go C#; tools with a rich UI keep a web UI on a native back end.

**Alternatives, if the host were replaced:**

- **Tauri 2 (Rust + WebView2): the best fit.** The Vue/Tailwind renderer moves over
  nearly unchanged; only IPC changes. The `windows` crate calls `Windows.Media.Ocr`,
  `Windows.Graphics.Capture` (region capture) and keyboard hooks directly, without
  PowerShell. It uses the system WebView2 instead of bundling Chromium. Costs: learning
  Rust, and WebView2 quirks with transparent click-through windows (ExileCompass and
  ExilePact2 show they can be handled).
- **C# / .NET (WPF, WinUI 3, Avalonia):** the best Windows integration and the most
  PoE2 prior art, but the UI becomes XAML, which is slower to build than Tailwind.
- **Go + Wails:** the same model as Tauri with an easier language; reaching WinRT
  from Go (COM wrappers) is clunkier.
- **C++ or Rust with ImGui/egui:** the fastest, but rich panels (trade results,
  settings, the quest tracker) are painful to build. Suits a HUD, not this app.
- **Python (Qt):** prototypes only.

**Hard limit, any stack:** an external transparent window only. No DirectX hooks and
no memory reading: GGG treats injection as cheating.

**Why not rewrite:** most of the app is upstream's item parser, stat translations,
trade-query builder and per-league data, which upstream keeps current every league. A
rewrite means porting all of that and then maintaining it alone, losing the cheap
release-tag merges (`LOCAL_DIVERGENCE.md`). For a one-player tool that upkeep costs
more than the port.

**Rough plan, cheapest first:**

1. **Measure.** Time the Electron-side crop/encode/write separately from the
   PowerShell call (the unmeasured half in the performance doc §1).
2. **Native OCR sidecar.** A small resident exe (Rust or C#) that main starts once
   and talks to over stdin/stdout with framed JSON plus raw Gray8 bytes. It calls
   WinRT OCR directly. This is the performance doc's options B + C in one, without
   PowerShell; the doc estimates ~30–50 ms per call. It needs crash restart, shutdown
   with the app and a timeout, and must keep the price check's behaviour identical
   (`CLAUDE.md`, the hard constraint). It replaces `WindowsOcr.ts` and the `.ps1`; it
   ships unpacked like the script does today.
3. **Move capture into the sidecar.** `Windows.Graphics.Capture` can take a region,
   which unblocks option D without patching `electron-overlay-window`.
4. **Maybe later, vision too.** The rune vision could move from the worker's OpenCV
   into the sidecar. Only worth it if step 2 proves the model; the worker works.
5. **Only then reconsider Tauri.** Once OS-level work lives in the sidecar, main is a
   thin shell (windows, tray, hotkeys, IPC), and swapping it for Tauri is a contained
   job that keeps the Vue UI. It still needs a home for upstream's main-side code;
   judge it then, not now.

**Language for the sidecar:** Rust if Tauri is the likely end point (the code moves
straight in); C# if not (the closest to the prior art, and WinRT OCR is simplest
there). Either adds a toolchain to the build and the release pipeline (§12).

**Not decided:** nothing here is started. Step 1 needs no decision; step 2 needs the
owner's language choice.

## 21. Understand upstream's build, and shrink the fork's divergence

Raised by the owner after the v0.16.5 sync (2026-12-11). Two parts: a walkthrough for
the owner, then work that makes each sync cheaper.

**The aim (owner, 2026-12-15): stay in line with what upstream does**, keeping the fork's
own changes and improvements. Where upstream has changed how something works (the
index files, its build, its tooling), find out what it chose and why, then follow it
unless a fork feature needs otherwise; record any reason to differ in
`LOCAL_DIVERGENCE.md`. The index files are the first case (FINDINGS R42).

### Part 1: teach the owner how the index files work

A session that explains, with the code open, rather than a doc to read:

- **What the index files are.** The game data is in `renderer/public/data/<lang>/*.ndjson`
  (one JSON object per line). `renderer/src/assets/make-index-files.mjs` writes a
  `*.index.bin` beside each one: an fnv1a hash of each matcher string mapped to the
  byte offset of its line. `STAT_BY_MATCH_STR_V2` in `src/assets/data/index.ts`
  binary-searches it and parses just that one line, so the app never parses the whole
  file. The `.bin` files are gitignored and rebuilt from the `.ndjson`. A stale one
  makes a mod read as "not recognized", which looks like a parser bug.
- **What upstream changed in v0.16.4.** It deleted the `make-index-files` npm script and
  added a Vite plugin (`src/assets/vite-plugin-make-indexes.ts`). The plugin rebuilds
  the index files when a build starts (`vite build`, the dev server, and vitest, through
  `vitest.config.ts`) and again whenever an `.ndjson` changes while the dev server runs.
- **What the fork still does.** It kept the npm script, and still runs it by hand in
  `CLAUDE.md`, `DEVELOPING.md`, `RELEASING.md`, the `run-app` skill, `ci.yml` and
  `release.yml`. That is now probably redundant, but not yet measured: check that a fresh
  clone with no `.bin` files passes `vitest run`, `npm run build` and `npm run dev`
  without it. If so, follow upstream: drop the script and the manual steps, and delete
  the LOCAL_DIVERGENCE "Syncing" bullet about it.
- **Also worth explaining:** how a sync works end to end (the `upstream` remote, release
  tags, why merge and not rebase, what the ledger rows are for), using the v0.16.5
  merge (`4a504015`) as the worked example.

### Part 2: close the gap from the fork's side

Each ledger row in `LOCAL_DIVERGENCE.md` is a cost paid at every sync. A row goes away
when upstream fixes it, or when the fork stops needing it, and both can be helped
along. Candidates to judge one at a time:

| Row | Could go upstream? | Notes |
| --- | --- | --- |
| 1. Signed `+#` matching | Yes, as a fix | The root cause is in upstream's data generator (`dataParser/.../description.py` strips only a leading `+`). Fixing it there and regenerating the data would retire the bundled-data half; the trade-fallback half would stay. |
| 2. Magic tablet chip | Maybe | Upstream chose `nonunique` on purpose; open an issue first. |
| 3b. Tests in `main/` | Maybe | Upstream's `main` has no test runner; a minimal vitest setup could be welcome. |
| 15. eslint as a dev dependency | Yes | It shrinks upstream's own `app.asar` (253 packages to 4 here). Small, clear benefit. |
| Renderer `make-index-files` script | No PR: just follow upstream | Part 1's last bullet. |
| 8, 9, 10 (workflows, packaging, About) | No | Fork identity. These stay for good. |
| 3, 11, 12, 13, 14 (features, OpenCV) | No, or not now | Fork features, already kept in their own files. Row 12 (drag widgets) could be offered upstream, but it's a feature, not a fix. |

**Ground rules:**
- An upstream PR is public and carries the owner's name: the owner decides on each
  one and opens it.
- Upstream's licence and contribution rules apply. Check them before the first PR.
- A row only retires when upstream ships a release with the fix *and* the fork
  merges that tag. Until then the row stays.

**Not started.** Part 1 needs nothing. Part 2 starts with the owner's pick of rows.

## Adding to this file

Keep an entry to: what, why, where the code is, what's already been figured out,
and what would be wasted effort. The point is that a future reader doesn't repeat
the investigation. Record dead ends as prominently as plans — the OCR doc's
blocked option D has already saved that investigation twice.
