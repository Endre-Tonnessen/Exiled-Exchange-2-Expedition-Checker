# Expedition rune data

Two files, fetched at runtime by `renderer/src/web/expedition-check/rune-value.ts`
rather than bundled into the app. They are very different kinds of thing and
should be treated differently.

## `rune-combinations.json` — game data

poe2db.tw's Runeshape Combinations recipes: 314 entries, each a reward name plus
the **ordered** list of runes that produces it.

**Source (corrected 2026-12-10).** This file is a copy of `ocr/rune-combinations.json`
from RuneshapePriceChecker (github.com/guybnd/RuneshapePriceChecker, MIT), not a scrape
we made. The content is identical, `fetchedUtc` included. That tool's data comes from
poe2db.tw, which the file's `source` field names. Their licence notice, kept as MIT
requires:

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

**Not complete.** poe2db lists 322 recipes; this file has 314. Eight are missing:
"5x Random Currency", "Krillson's Bay Key", "Rare Unique Item", "Uncut Skill Gem",
"Uncut Spirit Gem", "Uncut Support Gem", "Verisium Pile" and "Very Rare Unique item"
(audit row R-1). A reward with no entry cannot resolve to runes. Adding them is a data
change planned in ROADMAP §18.

```json
{ "name": "Adaptive Alloy", "level": 0, "quantity": 0, "tier": "Lv30-74",
  "runes": ["earth", "rebirth", "stone"] }
```

That ordering is what makes identity resolution possible at all: the panel
never names the runes it displays, but reward name + cell position identifies
one exactly. See `rune-identity.ts`.

This is a **fact about the game** and can be re-derived from poe2db at any
time. It goes stale when GGG changes recipes, so refresh it from poe2db after a
major patch rather than trusting it indefinitely (there is no refresh path yet,
ROADMAP §6). It arrived here by way of `own/ocr-playground/rune-combinations/`.

## `rune-ratings.json` — opinion, and meant to be edited

**Not game data.** A judgement about how much you want each rune propagated
through the rest of an Expedition chain, seeded from community write-ups
because this repo's owner is not an expert in the mechanic — which is the whole
reason the feature exists.

Ten runes are rated; every other rune is deliberately absent and displays as
**unrated** rather than defaulting to neutral. A wrong rating here is worse
than no rating, because it would tell you to take a trap.

It lives in `public/data/` so that it can be fetched at runtime rather than bundled.
**The original aim, that it stays editable in an installed build, does not hold
(corrected 2026-12-10):** `renderer/dist` is packed inside `app.asar`
(`main/electron-builder.yml`), so an installed build has no loose copy to edit. Making
it editable (an override in the user data folder, say) is on the ROADMAP §18 list; no
code has changed yet. Each entry carries a `why`, a `source`, and an honest
`confidence`; the full provenance, including which claims are well-supported
and which came from search summaries behind a 403, is in
`own/ocr-playground/rune-value/SOURCE.md`.

Expect ratings to shift between patches. The `oath` entry is disputed: game text only
says a monster summons allies, and "immortal waves, no loot" is unconfirmed. It is
recorded as dangerous but potentially high loot value (owner decision 2026-12-10). It
stays rated `trap` so the widget still flags it; the loot upside is in its `why` text.
Re-check after a major update.

### Editing it

Add or change an entry under `runes`:

```json
{ "id": "power", "rating": "good", "why": "...", "source": "...", "confidence": "..." }
```

`rating` must be one of `great`, `good`, `neutral`, `poor`, `trap`. Remove an
entry entirely to put that rune back to `unrated`. The file is read once at
startup, so restart the app (or reopen the overlay) after editing. In a dev
checkout this works; in an installed build it does not, see above.
