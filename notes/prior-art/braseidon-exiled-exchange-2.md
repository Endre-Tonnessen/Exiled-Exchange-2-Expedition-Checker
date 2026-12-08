# Exiled Exchange 2 — braseidon fork
https://github.com/braseidon/Exiled-Exchange-2 · analysed at 1e16de28 (2026-12-08)
License: MIT (upstream's) → cherry-picks allowed with the notice kept, after the owner agrees
Stack: same codebase as ours — Electron `main/`, Vue 3 + Tailwind `renderer/`

Their `AI_POLICY.md` asks contributors to their repo not to use agents. We only read
it; nothing is contributed back.

Scope: grouped from their `FORK-CHANGES.md` plus commit stats and a few key diffs; most
commit diffs were not read and nothing was built. Commit shas are theirs. To compare,
fetch their master into a local ref, for example
`git fetch external/Exiled-Exchange-2 master:refs/prior-art/braseidon`; the comparison
base is `upstream/master` (it was `origin/master` before the mirror branch was
deleted on 2026-12-08).

## In one paragraph

Another fork of our upstream, aimed at friends, carrying price-check quality-of-life
work: 85 commits on upstream as of 2026-06-19 (merge base `a8555216`), 62 files,
+4.3k/−0.35k lines, over half of it tests and plan docs. The real source change is about
900 lines, almost all in `renderer/src/web/price-check/`. Nothing touches Expedition,
OCR or vision. Upstream has added 71 commits since their base (item editor V2, a
poe.ninja league-name rewrite in `Prices.ts`, a Mageblood fix), so every cherry-pick
needs re-checking against current upstream. Because it's the same code under MIT,
"take" here means "cherry-pick", not "reimplement".

## Features

### Side price panels: uncut gem ladder, currency families
- How they do it: checking an uncut gem shows its price at every level; checking an
  essence, soul core, catalyst, rune, omen or idol shows its whole group's prices
  (`dc8eeea3`, `1ecc32eb`, `fafcf896`, `902a8324`, `8808e0c8`). Mostly new files
  (`related-items/currency-family.ts`, `uncut-gem-ladder.ts`) plus `RelatedItems.vue`.
- How we do it today / what we lack: not present. `RelatedItems.vue` is untouched by
  upstream since their base and by our ledger, so conflict risk is low.
- Proposed verdict: take (cherry-pick) — best value for the effort. Their rune grouping
  matches on trade-tag prefixes; check it against our recipe table.
- Owner's verdict:

### Filter and search tweaks
- How they do it: a "Max Req. Level" filter (`06bbc1ea`, `d901f1f3`); exact search for
  small rolls (`6adaa8aa`); granted-skill implicits always shown (`93f01467`); every
  resistance kept under "show hidden" (`3d9ebb54`); fill % applied to fractured perfect
  rolls, waystones and tablets (`27c79da2`, `4df9bc9b`, `1693e63f`); waystone map
  properties auto-selected (`e3d1104b`); belt and Mageblood tweaks (`30b63bcb`). Each
  has its own spec file. Hotspot: `create-stat-filters.ts`.
- How we do it today / what we lack: upstream behaviour. Twelve files changed on both
  sides, and upstream's Mageblood fix (`c4a3b264`) sits in the same function as theirs.
  Only `create-stat-filters.ts` overlaps our ledger (row 2).
- Proposed verdict: take selectively (cherry-pick) — Max Req. Level, resistances,
  granted-skill implicits, fractured fill, small-roll exact search. Skip belt and
  Mageblood. Expect manual conflict resolution; check each in game.
- Owner's verdict:

### Clickable rarity badge (versus our magic-tablet chip)
- How they do it: `3c489b6a` makes the Normal/Magic badge clickable; `fc954059` narrows
  magic tablets to magic by default.
- How we do it today / what we lack: our opt-in chip (`LOCAL_DIVERGENCE.md` row 2). A
  clickable rarity badge is row 2's own "drop it when" condition.
- Proposed verdict: take `3c489b6a` if wanted, then retire row 2. Their default
  (narrowed) differs from ours (opt-in), so decide that consciously.
- Owner's verdict:

### Chat-linked items and small fixes
- How they do it: price-checking chat-linked items with a "limited data" badge
  (`6b10fdef`, `67c7d039`, `fbe08069`; +65/−19 in `Parser.ts`); Veiled relabelled
  Desecrated (`186dd162`); a phantom open affix on over-cap items (`45e9c175`); item
  level kept out of the Pseudo search for desecrated items (`e15044c2`); show-hidden kept
  when all mods are hidden (`6d9b39e4`). Two fixes (`15c28ac7` mod-object schema,
  `9ee61ac5` tablet crash) say they mirror upstream.
- How we do it today / what we lack: upstream behaviour.
- Proposed verdict: take after checking each against current upstream; skip the two
  upstream mirrors. `Parser.ts` conflicts are likelier, so do chat-linked items after an
  upstream merge.
- Owner's verdict:

### Base Item tab on every non-unique item
- How they do it: a Base Item tab for gear, jewels, waystones, charms and tablets, with
  exact mod rolls, a Corrupted No/Any toggle and a "Normal" default for waystones
  (`35182d92`, `43363275`, `3299361e`, `99c545a0`, `77ca1d85`, `ceea2aec`).
- How we do it today / what we lack: upstream behaviour.
- Proposed verdict: skip unless the owner trades gear — the largest, most intertwined
  series, and the biggest conflict surface.
- Owner's verdict:

### Currency-exchange speed-ups
- How they do it: exchange items show the poe.ninja price at once and no longer start a
  live trade search on every check; a "no price data" notice; a bulk-exchange warning
  (`f97cf052`, `e1d9c06c`, `457fa956`, `47fe8e6b`). Rewrites `PriceTrend.vue`
  (+95/−118); one `items.ndjson` data edit (`b198d972`).
- How we do it today / what we lack: upstream behaviour, including the auto-search.
- Proposed verdict: take the idea only if rapid currency checks hit the rate limit in
  play. Skip the data edit; it conflicts with every data refresh.
- Owner's verdict:

### Price fetching (`Prices.ts`)
- How they do it: one 3-line change that ignores the abort error when a newer
  poe.ninja load supersedes a request (`7d335844`).
- How we do it today / what we lack: our `Prices.ts` hook (ledger row 3) is elsewhere
  in the file. Nothing here keeps a last-good snapshot or retries.
- Proposed verdict: skip — noise reduction only; adds nothing to
  [CANDIDATES.md C10](CANDIDATES.md#c10-robust-price-fetching).
- Owner's verdict:

## Ideas worth stealing (not features)

- **A conflict dry-run before an upstream merge.** Their `sync-upstream.sh` runs
  `git merge-tree --write-tree` first, merges only if clean, rebuilds the
  `*.index.bin` files and prints the checks to run. For us the dry-run belongs on the
  `sync/<tag>` merge of an upstream release tag (see `LOCAL_DIVERGENCE.md` Syncing).
- **One spec file per fix**, with the changelog line in a separate commit after
  verification. Our two price-check ledger rows have little test coverage.
- **Our ledger is the better half.** They have no per-change "drop it when" condition,
  and `15c28ac7` shows the cost: a fork change silently duplicating upstream. Every
  cherry-pick we take needs its own `LOCAL_DIVERGENCE.md` row.

## Not relevant to us

Fork identity and distribution (own app name and data folder, release workflow,
version check, installer config), their plan docs, README edits.

## Order if cherry-picking

1. Merge current upstream first — their base is 71 commits behind.
2. Side price panels (new files, low risk).
3. Small filter tweaks and fixes, each with its spec.
4. Clickable rarity badge, then retire ledger row 2.
5. Chat-linked items.
6. Defer the currency-exchange rewrite and the Base Item tab.
