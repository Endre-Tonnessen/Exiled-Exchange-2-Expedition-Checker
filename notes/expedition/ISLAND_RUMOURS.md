# Island Rumours — a second mechanic, same pipeline shape

Moved out of `ROADMAP.md` §5 on 2026-12-15 to keep that file a short plan. The section keeps its number there, with its status and the owner's decisions; this file holds the detail. `§N` below means a ROADMAP section.

**The mechanic is documented in `notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md` §6** — logbooks,
Uncharted Waters, rumours, Sagas, and the sourcing caveats. Read that first; this
section is only about whether and how to build something on top of it.

**What to build:** read the rumour list and mark each line with its value tier,
in place. The game gives no indication which lines are good, and the spread is
enormous — "Fallen Stars" → Runestones is top-tier, "Warm but risky" → Azmeri
Spirits is bottom.

**The list isn't fixed** (corrected 2026-12-08): rumours belong to the area, at most
three show at a time, and moving an inventory item is reported to draw them again (M-2). A useful
overlay therefore collects lines across draws, as poe2pricer does, rather than
reading one panel. See the mechanic doc.

This is the same problem the rune work solves — *the game shows you a choice and
helps you not at all* — on a different screen, with the same technical shape:
capture region → OCR → fuzzy-match a closed catalog → overlay the verdict. A
second application of this app's existing architecture, not a new one.

### Data already staged

`own/ocr-playground/rumours/data.json` — **19 rumours** (the known set is 20: it
lacks Crazed Chieftain, and files Fallen Stars as standard though it is a unique map),
tiered `S+` to `D`, with
`{ id, name, aliases[], map, mods, rating, category }`, hand-compiled from real
screenshots. Provenance in `own/ocr-playground/rumours/SOURCE.md`. Take names and spelling
from [poe2db](https://poe2db.tw/us/Island_Rumours), which is game text ("Nothin' to drink..."
is the real spelling, not an OCR error).

### Ranking reference: the "Expedition Cheatsheet"

[Google Sheet](https://docs.google.com/spreadsheets/d/16YU8mSS7TdLPdmOunVjiPn_NrKVGfcnMkuMQDy8jgZA/edit?gid=0#gid=0), the owner's reference for which rumours players want (2026-12-27).
By Jestra1220 (twitch.tv/Jestra1220). Their play tips are in
[EXPEDITION_STRATEGY.md](./EXPEDITION_STRATEGY.md). Compared with `data.json` that day:

- **All 19 rumours have the same island, mods and rating**, so it is most likely where the
  staged list came from. Count the two as one source.
- **It has the same two swapped pairs** (audit M-9, M-10). Take the rating by **island**, not
  by rumour name: Grazed Prairie (Azmeri Spirits) D, Lush Island B, Barren Atoll
  (strongboxes) B, Bleached Shoals (gold) B.
- **New: Saga ratings.** Aldur's S+ ("a gamble"), Olroth's A, Uhtred's, Medved's and
  Vorana's B+.
- **Missing:** Crazed Chieftain (Jade Isles), as in the staged list.

The ratings are opinion and undated, and the sheet's notes include an atlas option removed in
1.0. Palsteron's 1.0 video says rumours matter less now, except Fallen Stars [03:43]. Check the
ratings against the current league before shipping.

Reconciling the two lists into a complete catalog is a self-contained task that
needs no code and could be done any time.

### Where the panel is

On the atlas, shown when you hover or click an unopened ocean biome (Palsteron's 1.0 video
[03:05, 04:12]; poe2pricer reads it there too). Take one screenshot before choosing a capture
region.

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
- **Matching** → follow `resolveRecipe` (`rune-identity.ts`) and the digit retry in
  `price-key.ts`: match against the closed list of names, exact then fuzzy, and refuse
  a tie. 20 entries is a far smaller vocabulary than the recipe table, so the
  thresholds can be looser before collisions become possible. A rumour index keys by
  name *and* every alias.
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
