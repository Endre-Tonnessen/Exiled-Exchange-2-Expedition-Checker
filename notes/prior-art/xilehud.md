# XileHUD (poe_overlay)
https://github.com/XileHUD/poe_overlay · analysed at 179c514 (2026-12-08)
License: treated as MIT by the owner's decision (2026-12-08); the LICENSE file and package.json at the analysed commit read GPL-3.0. Code may serve as an example with the notice kept. The bundled data has no source note; the images are game art, don't take them.
Stack: Electron 28 + plain TypeScript (no framework; large HTML-string templates), Vite, uiohook-napi, electron-updater

Scope: read in two halves (levelling, quests, planner and map regex; items, mods,
merchant history and the app shell), about 75k lines with the data. Paths are
relative to the clone root unless they start with `main/`, `renderer/` or `notes/`
(ours). No agent-instruction files. Nothing was built or run.

## In one paragraph

A Windows overlay for PoE1 and PoE2 (v0.6.12 beta, one developer). It is not a
price checker. It's an offline reference browser (mods with tiers and spawn weights,
essences, omens, bases, uniques) opened from a copied item, plus a merchant-history
archiver for the official trade history, and a large levelling overlay. That
overlay has a route guide driven by `Client.txt`, a quest-passives checklist and
build import from PoB, Maxroll and Mobalytics. For us it's a third source for the quest
tracker (C14) and the first for two new ideas: a "what can still roll here" mod
panel, and a local archive of sales history. Its data is hand-curated or scraped
with no stated source, so it confirms rather than supplies.

## Features

### Levelling route guide
- How they do it: one hand-written JSON per game
  (`data/poe2/Leveling/leveling-data-v2.json`): 7 acts and about 310 steps, each
  with a zone, a description, an optional hint or reward, and the next zone id. A
  separate registry maps area codes (`g1_1`) to zone names. Nothing generates the
  data. The README credits poe2db, poe2.re, the wiki, exile-leveling and Exile-UI as
  references, and the data is hand-patched per release (Act 4 restructured in the
  last data commit). It's rendered in a popout (`src/main/ui/levelingWindow.ts`,
  `src/main/popouts/levelingPopoutTemplate.ts`), with progress saved globally, not
  per character.
- How we do it today / what we lack: no campaign view. ROADMAP §11 plans a quest
  *reward* tracker. A route guide is a different, larger thing, and C14 doesn't cover it.
- Proposed verdict: skip the route guide: a lot of hand-curated data that goes stale.
  Cross-ref ROADMAP §11 / C14 for missed permanent rewards.
- Owner's verdict: Take its ideas: reward totals, irreversible-choice warnings, jump-ahead, act follows the zone, recommended level per zone, a campaign-done state (DESIGN §7, §10). (2026-12-08)

### Log-driven progress
- How they do it: the log is polled every 500 ms and only appended bytes are read
  from a saved offset. The offset resets if the file shrank
  (`src/main/ui/levelingWindow.ts:1905-1920`). Startup reads only a trailing chunk
  to find the current zone. Zones come from `Generating level N area "<code>" with
  seed` (`:1945`), and levels from the "is now level" line (`:1985`). Auto-ticking
  has three modes (`levelingPopoutTemplate.ts:3289-3475`). The default, hybrid,
  takes the first unchecked step's *expected next zone*. Entering it ticks the
  whole current zone card; out-of-order zones are ignored. That tolerates missed log
  lines, and NPC steps tick as a side effect of the zone change. The log file is
  found from the running game's folder first, then the usual install paths, and the
  other game's log is rejected (`levelingWindow.ts:1469-1556`).
- How we do it today / what we lack: `main/src/host-files/GameLogWatcher.ts` already
  tails the log. `renderer/src/web/client-log/client-log-parser.ts:217-228` already
  turns zone generation into an event with zone, level and seed. We lack a zone-to-step
  model and progress. Theirs is weaker than our plan in two ways: progress isn't per
  character, and reward lines aren't read at all. Unknown area codes are dropped
  silently, the risk ROADMAP §11 already flags.
- Proposed verdict: cross-ref C14. Take the "expected next zone" match as a fallback
  for steps without a log line. Check that our watcher survives a shrinking log
  (the owner's log is 165 MB). Skip their watcher.
- Owner's verdict: Take the expected-next-zone / jump-ahead idea and shrink handling, in our own reader. (2026-12-08)

### Quest Passives Helper
- How they do it: a hardcoded list per act, with free text and tags (Spirit,
  Resistance, Life, Gem), as a manual checklist in `localStorage`
  (`src/renderer/overlay/character/quest-passives/module.ts`). It doesn't read the log.
- How we do it today / what we lack: nothing yet. ROADMAP §11 plans log-detected
  rewards per character, which is better.
- Proposed verdict: skip. Tag filtering is already in our plan, and ExilePact2's data
  (MIT, from poe2db) is the source C14 names.
- Owner's verdict: Skip; replaced by the Buffs view. (2026-12-08)

### Character planner (PoB, Maxroll, Mobalytics import, tree view, gem-to-quest)
- How they do it: decodes PoB codes, fetching only from an exact allowlisted
  hostname (`src/shared/pob/decoder.ts:~11`). It scrapes Maxroll and Mobalytics planner
  pages (`src/shared/maxroll/parser.ts`, `src/shared/mobalytics/parser.ts`) and renders
  bundled tree JSON as SVG, following exile-leveling's approach. It matches a build's
  gems to the quests that give them (`gemQuestMatcher.ts`).
- How we do it today / what we lack: nothing like it.
- Proposed verdict: skip. It's large, partly PoE1, and leans on other sites'
  unofficial formats. "Where do I get this gem" could extend C14 later, but only on
  data that is ours.
- Owner's verdict:

### Map regex tool
- How they do it: a hand-written table of short waystone-mod regex atoms with no
  attribution ("provided by user specification"), combined with AND, a live counter
  against the in-game 50-character limit, and named presets
  (`src/renderer/overlay/tools/regex/`).
- How we do it today / what we lack: `renderer/src/web/stash-search/` holds saved
  strings and has no builder.
- Proposed verdict: cross-ref the stash-search builder raised by ExilePact2 and
  poe2pricer. This is a third source: the character counter and presets are worth
  having. The atom table has no source, so skip it.
- Owner's verdict:

### Mod overview from a copied item
- How they do it: Ctrl+Alt+C through uiohook key events plus a clipboard read, as we do
  (`src/main/hotkeys/uiohook-trigger.ts`). It also polls the clipboard every 500 ms for
  any manual copy (`src/main/clipboard-monitor.ts`). The parser maps the item class and
  attribute split to a data file (`src/main/item-parser.ts`). The panel lists every mod
  that can roll on the base, with family, ilvl, tiers, value ranges and spawn weight
  (`src/main/modifier-database.ts`, `src/renderer/overlay/modifiers/module.ts`). There
  are prefix/suffix tabs, token filters and a "whittling" highlight in PoE2.
- How we do it today / what we lack: `renderer/src/parser/` parses items for trade
  queries only. We have no tier or weight view, so "what can still roll here, and how
  likely" is missing from our price check.
- Proposed verdict: take as an idea for the owner to weigh: a new candidate. The data
  would have to come from poe2db (free to reuse, with a source note), never their JSON,
  whose source is unstated.
- Owner's verdict:

### Merchant history and insights
- How they do it: the official account history endpoint (`/api/trade2/history/<league>`)
  through Electron's session cookies (`src/main/network/poeSession.ts:57-172`). Sign-in
  happens in a separate sandboxed window on the official login page, so app code never
  reads or stores the session cookie. It only checks that one exists (`:190-254`).
  Session validity is probed on a cheap page, not the rate-limited API
  (`src/main/main.ts:3536-3585`). The rate limiter keeps a 20% margin, backs off on
  4xx and persists its state (`src/main/services/rateLimiter.ts`). Sales are archived
  locally per league with 10 rolling backups (`services/merchantHistoryBackup.ts`),
  with filters, totals and an earnings chart.
- How we do it today / what we lack: nothing. We have no account access at all.
- Proposed verdict: take as an idea, low priority. The official history keeps only the
  last 100 sales, so a local archive is real value. But it's a new credential surface
  unrelated to the current goals. If taken, copy the login pattern and the rate-limit
  discipline. Their dedup key (name plus time) is weak.
- Owner's verdict:

### Crafting reference, item database, settings, search, focus handling
- How they do it: static encyclopedia pages (essences, omens, catalysts, bases, uniques)
  from bundled JSON and images. Modular feature loading per game, token-prefix search,
  focus restored to the game on hide, and a floating click button for controller play.
- How we do it today / what we lack: settings, search and focus handling are inherited
  from upstream and are at least as good. Their "fuzzy" search is prefix matching,
  weaker than ours.
- Proposed verdict: skip the encyclopedia: poe2db is one Alt-Tab away, and it carries
  78 MB of images. Already-have for the rest.
- Owner's verdict:

## Ideas worth stealing (not features)

- **Expected-next-zone matching** (`levelingPopoutTemplate.ts:3411-3475`) for log
  progress that survives missing lines.
- **Reset the read offset when the log shrinks** (`levelingWindow.ts:1912-1920`). Check ours.
- **Find the log from the running game's folder** first (`levelingWindow.ts:1469-1520`).
- **Allowlist the exact host before any remote import** (`src/shared/pob/decoder.ts:~11`).
- **Login in a sandboxed window, never touch the cookie**, and probe a cheap page for
  session validity (`poeSession.ts:233-252`, `main.ts:3536-3585`). The pattern for any
  future account feature.
- **Rolling backups of a local store** (`merchantHistoryBackup.ts`).

## Not relevant to us

PoE1 content, the speedrun timer, the gem/tree/gear windows and view modes, the build
importers, the HTML-string UI style (large `*Template.ts` and `*Splash.ts` files), and
the hard-coded "league ended" flag that needs a release to flip.

## Safety notes

- Endpoints: www.pathofexile.com (account history with session cookies, login page,
  trade-history page), web.poecdn.com and cdn.poecdn.net images (with a spoofed browser
  User-Agent), pobb.in, maxroll.gg and mobalytics (only when the user pastes a build URL),
  and GitHub releases for updates. No telemetry found.
- It holds a GGG session in Electron 28 and auto-updates from unsigned releases with
  pre-releases allowed and install on quit. Its User-Agent embeds a developer contact.
  We wouldn't run it.
- Dependencies: `xmldom@0.6.0` (known advisories) and `electron-forge@5.2.4` look stale or
  unused.
