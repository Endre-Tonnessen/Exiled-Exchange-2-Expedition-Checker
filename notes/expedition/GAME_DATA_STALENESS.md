# Game-data staleness — where a PoE2 patch breaks this fork

Moved out of `ROADMAP.md` §6 on 2026-12-15 to keep that file a short plan. The section keeps its number there, with its status and the owner's decisions; this file holds the detail. `§N` below means a ROADMAP section.

PoE2's data moves with every patch and league. This feature set rests on a pile of
game facts, and **most of them fail silently**: a stale recipe table doesn't throw,
it names the wrong rune with full confidence. This section maps what is exposed,
how each thing refreshes, and what the reliable sources are.

**Drift is not hypothetical — it is already present in the shipped files.** The
evidence is below.

### The exposure map

| What | Kind | Fails how | Refreshes how | Risk |
| --- | --- | --- | --- | --- |
| `rune-combinations.json` (324 recipes, all of poe2db's) | poe2db data, scraped by our own script | **Silently wrong rune names.** Identity resolution is entirely this file | `renderer/scripts/update-rune-combinations.mjs`, guarded by a data test — see below | **Highest** |
| `rune-ratings.json` (12 entries) | Hand-compiled opinion | Recommends a bad rune, or misses a good one | Hand-edited; no date stamp | High |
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
