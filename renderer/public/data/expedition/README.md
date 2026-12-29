# Expedition rune data

Four files, served beside the app rather than bundled into it. They are different kinds of
thing and should be treated differently:

| File | What | Written by |
|---|---|---|
| `rune-combinations.json` | which runes make which reward | script |
| `runes.json` | the game's text for each rune | script |
| `rune-texts.json` | our plain wording of that text | hand |
| `rune-ratings.json` | how much each rune is wanted: opinion | hand |

The widget loads `rune-combinations.json` and `rune-ratings.json`. The Rune ratings tab also
loads `rune-texts.json` and the symbols. The app doesn't read `runes.json`; the tests hold the
wording to it.

## After a patch

For a patch or league that touches Expedition. The `update-expedition-data` skill gives an agent
the order. Run from `renderer/`.

1. **Dry run** both scripts: they fetch, check and list changes, and write nothing.

   ```shell
   node scripts/update-rune-combinations.mjs --dry-run
   node scripts/update-runes.mjs --dry-run
   ```

2. **If a rune is new, renamed or gone**, the scripts or the tests fail. Every rune id is listed
   once, in `renderer/scripts/rune-ids.mjs` (`KNOWN_RUNES`). A rename shows as one new and one
   gone rune: confirm it in the patch notes or with the owner. Then:

   | Case | Change |
   |---|---|
   | New | Add it to `KNOWN_RUNES`, to the end of `EVER_SHIPPED` in `specs/expedition-check/rune-ratings-data.test.ts`, and to `rune-texts.json`, in alphabetical order; fill its `for` from `runes.json` after step 3. |
   | Renamed | As new, but replace the old id in `KNOWN_RUNES`, `rune-texts.json` and `rune-ratings.json`, and add `"renamed": { "oldid": "newid" }` beside `runes` in `rune-ratings.json`, every old id straight to the current one. Never just swap the id: presets would lose the choice. |
   | Gone | Remove it from `KNOWN_RUNES`, `rune-texts.json` and `rune-ratings.json`, and add it to `REMOVED` in that test. Presets keep their choice, unused. |

   `EVER_SHIPPED` and `REMOVED` only ever grow. When a **rated** rune is renamed or gone, the
   test "the groups are the owner's choice" fails too: change its list with the owner.

   Then dry run again.

3. **Write:** run both scripts without `--dry-run`. What each one refuses is below. The recipe
   script refuses fewer recipes than before. If the patch notes confirm that recipes are gone,
   lower `MIN_RECIPES` in it to the new count.
4. **Reread the wordings.** `specs/expedition-check/runes-data.test.ts` names each rune whose
   game text changed. It also lists the symbol colours, so a new rune goes there too.
5. **Rate new runes with the owner.** Until then they are Neutral. A changed Default is also the
   owner's call ([below](#rune-ratingsjson--opinion-the-default-preset)).
6. **Update the docs:** the recipe count and "Last refresh" below, the table in
   [mechanic doc's rune table](../../../../notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md#5-rune-tiers-blue--purple--gold-and-known-effects), and the dates in
   `notes/EXTERNAL_RESOURCES.md`.
7. **Run the renderer tests:** `npx --no -- vitest run`. Some hold numbers that follow the data:
   the recipe count (`rune-identity.test.ts`), the rune count
   (`specs/mounted/rune-ratings-tab.test.ts`), and `update-runes.test.ts`, whose fixture
   `specs/fixtures/expedition/monster-runes.html` is the page's Monster Runes section. Update
   them. If `rune-replay` fails, never re-record its baseline for a data change, which would lower
   its floors: older captures are graded with the recipes of their day (`old-recipes.json`, below).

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
purpose ([After a patch](#after-a-patch)). Removed or changed recipes deserve a look before
committing: identity resolution trusts this file completely. If a changed or removed recipe is in our
captures, put the old one in `main/specs/fixtures/old-recipes.json` and name it in those
captures' truth files (`oldRecipes`, `main/specs/fixtures/README.md`, Schema). Set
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
reward panel. Rules: the game's numbers and nothing the game text doesn't say, except (owner's yes, 2026-12-29):

- **Bait** names the one reward that uses it, from the recipes.
- **Power**'s "reward better" is from poe2db's own page for that rune.
- **Soul** says what [Union of Souls](https://poe2db.tw/us/Union_of_Souls) does, numbers included.
- **Protective** says what a [Proximity Shield](https://poe2db.tw/us/Proximity_Shield) does. That
  page doesn't name the rune's "Verisium" variant; we take it to work the same.
- **Oath**'s ward is from the
  [0.5.5 patch notes](https://www.pathofexile.com/forum/view-thread/4000864).

Where both game texts are equal, Power says "No difference listed."

`for` holds the game text a wording was written from. When a refresh changes that text,
`specs/expedition-check/runes-data.test.ts` fails for the rune: reread the wording, correct
it, then copy the new text into `for`.

## `rune-ratings.json` — opinion: the Default preset

**Not game data.** How much each rune is wanted when it stays for the rest of an Expedition
chain, from community write-ups and the owner's judgement. The app calls it **Default**. A rune
without an entry is Neutral.

```json
{ "id": "oath", "group": "risky", "why": "...", "source": "...", "confidence": "..." }
```

`group` is one of the file's own `groups`. `why` shows in the rune's tooltip while the rune is in
the group we gave it. How well-supported the first ratings were is in
`own/ocr-playground/rune-value/SOURCE.md`.

**Changing Default is the owner's call,** and `specs/expedition-check/rune-ratings-data.test.ts`
holds the current choice. It never changes a preset a player made: those list their own runes
(`renderer/src/web/expedition-check/rune-presets.ts`).

Expect ratings to shift between patches. Oath is disputed: the game text only says a monster
summons allies, and "immortal waves, no loot" is unconfirmed. It is `risky`: profitable but
dangerous (owner, 2026-12-27). Re-check after a major update.
