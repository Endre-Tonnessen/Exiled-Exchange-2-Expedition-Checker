# MrW Overlay for POE 2
https://github.com/kadircelebi/mrw-overlay-poe2 · analysed at 8c42c09 (2026-12-08)
License: MIT for the code. Its NOTICE marks the poe2db-derived data as **CC BY-NC-SA 3.0**; the game sounds are GGG's → ideas only for the data; code reusable with the notice kept, after the owner agrees
Stack: Go + Wails v3 (beta), Svelte 5 in WebView2, a vanilla-JS crafting page, a browser extension; Windows.Media.Ocr called from Go over COM

Scope: whole repo skimmed (about 52k lines of Go plus the frontend), features read by
priority: Expedition first. Paths are relative to the clone root. No agent-instruction
files. Nothing was built or run.

## In one paragraph

A mature (v2.26.1, 430+ Go tests), Windows-only companion app, also on the Microsoft
Store. It does many things: price check, trade and live search, a loot filter that
follows live prices, a crafting simulator with real mod weights, Expedition reward
prices with a history of chosen rewards, Well of Souls tiers, map loot tracking, and a
stash-search builder. Price data is partly scanned by the author's own servers and
published as GitHub release assets. Its Expedition reading is the closest relative to
ours that we've seen. It's hotkey-driven Windows OCR like ours, but it finds the panel
without calibration and reads several crop widths to survive a flaky recogniser. It
reads no runes at all. Its data-refresh pipeline answers our ROADMAP §6 gap. Its
NOTICE also raises a licence question about poe2db data that our own rule doesn't
account for (see below).

## Features

### Expedition prices
- How they do it: one press, one GDI grab of the left 70% of the client, Windows OCR
  called in-process (`internal/overlay/ocr_windows.go:191, 521`). There's no calibrated
  region: `FindRunePanel` (`internal/overlay/expedition.go:101`) groups lines by their
  shared right edge and picks the group with the most currency-name matches. The title
  font reads as noise, so it's ignored. The recogniser sometimes returns nothing or drops
  a row, so it reads at three crop widths (0.5, 0.6, 0.7) and merges rows by height
  (`:670`). Rows that lost their "3x" get a tight-crop re-read (`recountBoxes`,
  `expedition.go:156`). Counts still unknown come from the recipe table plus the area
  level in `Client.txt` (`ResolveRuneCounts`, `:55`). Recipe level bands are checked by
  lower bound only, because a level-81 logbook still offers level 30–74 recipes
  (`:~40`). Nine client languages are mapped back to English.
- How we do it today / what we lack: a calibrated region and a PowerShell bridge,
  measured at 100% price accuracy. That is a hard constraint, so none of theirs is a
  drop-in. We already parse the area level from the log, but `expedition-check/` doesn't
  appear to use it for counts (not verified).
- Proposed verdict: take the count-from-recipe-and-area-level fallback (small, renderer-only).
  Cross-ref ROADMAP §4 for the tight-crop re-read (it costs a second OCR call, so measure
  first). Try panel finding by right-edge alignment and multi-width reads as an experiment
  only. That would remove our "over-wide calibration gives zero rune rows" failure, but it
  has to match today's accuracy.
- Owner's verdict:

### Expedition choice history and totals
- How they do it: while labels show, a 30 ms poll of the mouse and Esc treats a left click
  on a row as the chosen reward (`app/expedition_history_service.go`, `pickExpeditionRow`
  `:327`). A button already held when labels appear counts only after release. Each
  choice is stored with the map's area id, level and seed from `Client.txt`
  (`internal/overlay/area.go:31`, `expeditionhistory/store.go:109`). A new map instance
  closes the pending choice; hideout and town trips don't. Totals are per map, session,
  day and league, with undo and delete. The README admits it can't see what actually
  drops.
- How we do it today / what we lack: nothing. It's the "what did I take" counterpart to
  C5's carried set, and it uses the same map-instance signal poe2pricer uses.
- Proposed verdict: take as a new candidate, sharing C5's click poll and map-instance
  reset.
- Owner's verdict:

### Crafting simulator
- How they do it: a self-contained page (`frontend/public/craft/*.mjs`) with affix
  limits, fractures, desecration, exact per-mod odds by family including omens, and a
  cost ledger. The result becomes item text for the price check. Mod data (tier, ilvl,
  weight, ranges, spawn tags; 4.7 MB) is scraped from poe2db by
  `build/craft/scrape_poe2db.py`, which parses the page's JS literal without running it.
  Bases come from RePoE, and rune-pool weights from Craft of Exile.
- How we do it today / what we lack: nothing.
- Proposed verdict: skip the simulator. Take the read-only part, "what can roll on this
  base, at which tier and weight", into the mod-panel idea XileHUD raised. Build the data
  ourselves (licence below).
- Owner's verdict:

### Price check, trade, live search
- How they do it: a synthesised advanced-copy keystroke and its own parser. A trade
  client paces by the announced `X-Rate-Limit-*` budgets, tracking the shared IP and
  account quota (`internal/trade/ratelimit.go`). Search by tier range ("T2 or better")
  uses RePoE tier tables downloaded on first use and rechecked daily
  (`internal/overlay/tiers.go`). Live search is a websocket using the session cookie
  (`trade/live.go:357`). There are also saved searches and a "would my filter show this"
  check.
- How we do it today / what we lack: we have the upstream price check with a per-mod
  tier badge (`renderer/src/web/price-check/filters/FilterModifierTiers.vue`), but no
  tier-range search, no live search and no saved searches.
- Proposed verdict: take tier-range search as an add-on to C16. Cross-ref C10 and compare
  `trade/ratelimit.go` with our limiter. Skip live search, which needs the session cookie.
- Owner's verdict:

### Loot filter, map loot tracking, Well of Souls, sales tracker
- How they do it:
  - **Loot filter:** value rules injected above NeverSink's filter every 4 hours, then
    `/reloaditemfilter` typed into chat.
  - **Map loot:** icon matching on the inventory before and after a map, priced, with
    doubtful cells named by row and column instead of guessed (`internal/invscan/`).
  - **Well of Souls:** tiers beside each offered mod.
  - **Sales history:** archived through the session cookie.
- How we do it today / what we lack: none of these.
- Proposed verdict: skip all four. They are new product areas, and two need the session
  cookie. The "name the doubtful cell" rule is already C9.
- Owner's verdict:

### Stash-search builder
- How they do it: from chosen trade filters, the shortest literal that no other catalogue
  line contains, anchors for hybrid lines, and exact integer ranges as digit patterns. It
  reports what was omitted and when the result is too long
  (`frontend/src/lib/marketRegex.ts`, `integerRange` `:50`). It was generated from the
  English trade catalogue with no third-party regex data.
- How we do it today / what we lack: `renderer/src/web/stash-search/` holds saved strings
  only.
- Proposed verdict: cross-ref the stash-search builder idea (ExilePact2, poe2pricer,
  XileHUD). This is the cleanest algorithm of the four.
- Owner's verdict:

## Ideas worth stealing (not features)

- **A data-refresh script with provenance** (`build/refresh_data.py`): it fetches
  everything, records a SHA-256 and status per source, builds in a work folder, and diffs
  against the shipped data. Changes apply only with `--apply`, then tests run. Disputed
  weights are marked rather than guessed, and the build stops when a value has no
  source. This is the model for ROADMAP §6's missing recipe refresher.
- **Daily data cache with a format version** that forces a rebuild (`overlay/tiers.go`).
- **Clear, then hide** the label window, so a hidden window doesn't flash its last frame
  when it returns (`app/expedition_service.go:40`).
- **A User-Agent naming the tool and a contact** (`internal/useragent`), as GGG asks.

## Not relevant to us

Loot filter and its scan servers, inventory icon matching, campaign and speedrun boxes,
public profiles, themes, Store packaging, the sound pack.

## Licences, and a question for our own rule

- Code: MIT.
- **poe2db-derived data** (the craft mod files and `internal/overlay/data/runeshape.json`):
  their NOTICE states **CC BY-NC-SA 3.0**. Our CLAUDE.md says poe2db data is free to
  reuse and bundle, by the owner's decision. NonCommercial fits a private tool.
  ShareAlike could bind data we derive and commit to the public repo, which includes our
  `rune-combinations.json`. **For the owner:** check poe2db's stated terms and decide
  whether the rule stands. Either way, build data ourselves from source with a note;
  don't take processed files from other tools.
- RePoE, Craft of Exile weights: licences not checked. GGG sounds are in their repo; don't
  take them.

## Safety notes

- Endpoints:
  - www.pathofexile.com (trade REST, live websocket);
  - poe.ninja, api.poe2scout.com;
  - web.poecdn.com (exchange digests, icons);
  - repoe-fork.github.io, raw.githubusercontent.com (NeverSink);
  - api.github.com (app and price-data releases);
  - the author's profile server, only for public profiles.
- Session: the browser extension reads the session cookie and posts it to a local port.
  That port opens only while linking, with a one-time code and an origin check
  (`app/browserlink.go:309, 369`). The cookie is stored with DPAPI and sent only to the
  trade site. We hold no session cookie and shouldn't start.
- The updater checks the SHA-256 from the same GitHub API response, which guards
  against corruption but not a compromised release. Builds are unsigned.
- The README says it presses no keys, but it does send input to copy items and to type
  chat commands. The FAQ discloses the chat typing.
