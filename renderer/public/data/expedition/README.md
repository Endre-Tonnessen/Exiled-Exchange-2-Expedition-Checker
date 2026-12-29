# Expedition rune data

Four files, served beside the app rather than bundled into it. They are different kinds of
thing and should be treated differently:

| File | What | Written by |
|---|---|---|
| `rune-combinations.json` | which runes make which reward | script |
| `runes.json` | the game's text for each rune | script |
| `rune-texts.json` | our plain wording of that text | hand |
| `rune-ratings.json` | how much each rune is wanted: opinion | hand |

`renderer/src/web/expedition-check/rune-value.ts` loads the first and the last. Nothing in the
app reads the two in the middle yet; the Rune ratings tab will (ROADMAP §29).

**After a patch that touches Expedition**, run both scripts from `renderer/`, first with
`--dry-run`, then the renderer tests. Every rune id is listed once, in
`renderer/scripts/rune-ids.mjs`; a new one fails both scripts until it's added there.

## `rune-combinations.json` — game data

poe2db.tw's Runeshape Combinations recipes: all 324, each a reward name plus
the **ordered** list of runes that produces it.

**Source.** Scraped from poe2db.tw by `renderer/scripts/update-rune-combinations.mjs`
since 2026-12-10. Before that, this file was a copy of `ocr/rune-combinations.json` from
RuneshapePriceChecker (github.com/guybnd/RuneshapePriceChecker, MIT), 8 recipes short
(audit R-1); our script reproduces those 314 exactly and adds the 8. Its approach
follows that tool's `scripts/update-rune-combinations.ps1`; no code was copied. Their
licence notice, kept for the earlier copy and the borrowed approach:

> MIT License
>
> Copyright (c) 2020 Alexander Drozdov
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.

```json
{ "name": "Adaptive Alloy", "level": 0, "quantity": 1, "tier": "Lv30-74",
  "runes": ["earth", "rebirth", "stone"] }
```

That ordering is what makes identity resolution possible at all: the panel
never names the runes it displays, but reward name + cell position identifies
one exactly. See `rune-identity.ts`.

This is a **fact about the game** and goes stale when GGG changes recipes.

**Refreshing.** After every patch that touches Expedition, run from `renderer/`:

```shell
node scripts/update-rune-combinations.mjs --dry-run   # fetch, check, list changes
node scripts/update-rune-combinations.mjs             # same, then write
```

It lists added (`+`), removed (`-`) and re-tiered (`~`) recipes, and refuses to
write a table that fails the checks in
`specs/expedition-check/rune-combinations-data.test.ts`: at least 324 recipes,
2-10 runes each, only known rune ids, no exact duplicates. A new rune id fails on
purpose; add it to `KNOWN_RUNES` in `scripts/rune-ids.mjs` once it's understood. Removed or
changed recipes deserve a look before committing: identity resolution trusts this
file completely. Then run the renderer tests. If a changed or removed recipe is in our
captures, put the old one in `main/specs/fixtures/old-recipes.json` and name it in those
captures' truth files (`oldRecipes`, `main/specs/fixtures/README.md`, Schema). Raise
`MIN_RECIPES` in the script to the new count.

**Last refresh, 2026-12-26** (322 to 324): added Ancient Runes of Blades, Extraction and
Mechanism, and Unique Sword; Swift Alloy's fourth rune is Fire, was Rebirth; Rune of
Acrobatics is now Rune of Liberation; Refutation is gone (patch 1.0.0: "Can no longer be
obtained").

RuneshapePriceChecker's and RuneHelper's copies are cross-checks, not second
sources: all of them come from poe2db. Checked 2026-12-10 against RuneHelper's
`resources/combinations.json` (generated 2026-09-24): both have 322 entries and 260
names, the same (quantity, ordered runes) per name, and RuneHelper's `level` equals our
`tier`'s lower bound for all 322. So the table has no scraping error RuneHelper doesn't
share; whether poe2db itself is right is not settled.

## `runes.json` and the symbols — game data

The game's own text for all 34 runes, normal and with a Power rune on the same Remnant, line
by line as poe2db shows it. Game stats without a sentence stay in ("maximum life % to gain as
total ward [70]"), as some numbers stand nowhere else. The symbols are in
`renderer/public/images/expedition/runes/<id>.webp`.

**Source.** <https://poe2db.tw/us/Verisium_Remnant>, tab "Monster Runes". Fetched 2026-12-29.

**Refreshing.** From `renderer/`:

```shell
node scripts/update-runes.mjs --dry-run   # fetch, check, list changes
node scripts/update-runes.mjs             # same, then write texts and symbols
```

It refuses a page with a missing, unknown or doubled rune, one without a text or symbol, or one
where either belongs to another rune.
**Bait** has neither here: poe2db lists it with Power's. A corrected page is read as it is.

## `rune-texts.json` — our wording, by hand

What each rune does in plain words, normal and with Power, and the symbol's colour as on the
reward panel. Rules: the game's numbers and nothing the game text doesn't say, with two exceptions: Bait names
the one reward that uses it (from the recipes), and Power's "reward better" is from poe2db's own
page for that rune. Where both game
texts are equal, Power says "No difference listed."

`for` holds the game text a wording was written from. When a refresh changes that text,
`specs/expedition-check/runes-data.test.ts` fails for the rune: reread the wording, correct
it, then copy the new text into `for`.

## `rune-ratings.json` — opinion, and meant to be edited

**Not game data.** A judgement about how much you want each rune propagated
through the rest of an Expedition chain, seeded from community write-ups
because this repo's owner is not an expert in the mechanic — which is the whole
reason the feature exists.

Ten runes are rated; every other rune is deliberately absent and displays as
**unrated** rather than defaulting to neutral. A wrong rating here is worse
than no rating, because it would send you after a bad rune.

It lives in `public/data/` so that it can be fetched at runtime rather than bundled.
**The original aim, that it stays editable in an installed build, does not hold
(corrected 2026-12-10):** `renderer/dist` is packed inside `app.asar`
(`main/electron-builder.yml`), so an installed build has no loose copy to edit. Making
it editable in the app is ROADMAP §29; no
code has changed yet. Each entry carries a `why`, a `source`, and an honest
`confidence`; the provenance of the first ratings, including which claims are well-supported
and which came from search summaries behind a 403, is in
`own/ocr-playground/rune-value/SOURCE.md`.

Expect ratings to shift between patches. The `oath` entry is disputed: game text only
says a monster summons allies, and "immortal waves, no loot" is unconfirmed. It is
rated `good` and marked `dangerous`: profitable but dangerous (owner decision 2026-12-27).
Re-check after a major update.

### Editing it

Add or change an entry under `runes`:

```json
{ "id": "oath", "rating": "good", "dangerous": true, "why": "...", "source": "...", "confidence": "..." }
```

`rating` must be one of `great`, `good`, `neutral`, `poor`. `dangerous` is optional and
separate from the rating: the widget adds a red outline and `!`. Remove an
entry entirely to put that rune back to `unrated`. The file is read once at
startup, so restart the app (or reopen the overlay) after editing. In a dev
checkout this works; in an installed build it does not, see above.
