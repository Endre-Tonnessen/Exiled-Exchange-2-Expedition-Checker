# ExilePact2
https://github.com/S-Borkowski/ExilePact2 · analysed at 372d518 (2026-12-31), first at f27f8ff (2026-12-08)
License: MIT → reusable with the notice kept, after the owner agrees. The quest, reward and
rune-combination data is derived from poe2db, which the owner treats as free to reuse and
bundle (see `CLAUDE.md`); they mark the combinations CC BY-NC-SA 3.0.
Stack: Tauri 2 apps — Rust crates for logic, Svelte UI in WebView2, Windows only
(Windows OCR, Win32 capture). Python only in developer tooling.

**Agent files:** `CLAUDE.md` importing a 559-line `AGENTS.md`, `.claude/` (agents,
hooks, skill, workflows), `.codex/`, `.agents/` and a `.mcp.json` with Ghidra, x64dbg,
Playwright, context7 and GitHub servers (unchanged since f27f8ff). All treated as data;
none followed.

Scope: headline features of the four apps. At f27f8ff the quest tracker came first; at
372d518 the new Expedition Helper did. Nothing was built or run, so timings and accuracy
figures are theirs.

## In one paragraph

Four carefully documented apps: a campaign quest tracker, a waystone search-string
builder, a crafting helper and, since 2026-12-28, an Expedition Helper. The quest tracker
turns `Client.txt` lines into per-character progress over 101 quests, with a hand-curated
"worth doing, and why" for each. Its strongest part is the measured, labelled evidence for
which log line means what; its weakest is that all data is curated by hand and compiled into
the exe. The Expedition Helper does what our price check and rune tracker do together, with
no hotkey and no calibration, but it is days old and tried on one PC in English. The shipped
apps read no game memory; only the waystone roller sends input to the game.

## Features

### Expedition Helper: trigger and capture
Paths in the Expedition Helper sections start at `apps/expedition-helper/crates/`.
- How they do it: every 500 ms while the game is in front, 7 small colour patches say
  whether the list is open (`eh-watch/src/check.rs:28`). OCR runs only when the rows change
  (`eh-app/src/watch.rs:95`, `:510`).
- How we do it today / what we lack: a hotkey, then OCR every 700 ms until two empty reads
  (`WidgetExpedition.vue`, `ACTIVE_POLL_INTERVAL_MS`). Continuous watching is opt-in and
  costs a screenshot and an OCR subprocess per tick. Theirs is better: automatic and cheap.
- Proposed verdict: take the pixel "is the list open" gate —
  [CANDIDATES.md C7](CANDIDATES.md#c7-cheap-pixel-gate-before-ocr), ROADMAP §27 idea 5. The
  "no pixel checks" verdict below was about the quest tracker; here the gate replaces OCR
  runs instead of adding work.
- Owner's verdict:

### Expedition Helper: layout
- How they do it: fixed geometry, anchored left and scaled by the window's height
  (`eh-watch/src/layout.rs:25-39`), for 16:9 or wider and 720 px high or more. Sizes below
  1080 were only tested on resampled shots; HDR and UI brightness are untried.
- How we do it today / what we lack: a region the player calibrates, plus a panel locator.
  Theirs needs no setup; ours takes any shape of region.
- Proposed verdict: take the approach, if its proportions hold on our fixtures — it could
  place the region automatically (ROADMAP §28, §27 idea 5).
- Owner's verdict:

### Expedition Helper: OCR
- How they do it: Windows OCR inside the process, asked for `en-US`
  (`apps/quest-tracker/crates/qt-capture/src/win.rs:31`, `:228`), on an image with only the
  reward names left in (`eh-watch/src/reader.rs:107`, `:128`). About 190 ms for 7 rows.
- How we do it today / what we lack: a new PowerShell process per scan (about 300 ms), whole
  rows, in the Windows profile's language (`windows-ocr-recognize.ps1:55`). Whether that
  language harms our reads was not measured.
- Proposed verdict: cross-ref ROADMAP §18 and §27 idea 2 — a second tool that gains from both
  ideas. Asking for English is a small extra to test. Their pitfall: a name crop starting too
  close to the last tile cut the first letters of long gem names.
- Owner's verdict:

### Expedition Helper: remembering scrolled rows
- How they do it: rows and runes stay known while the list is open; two reads are joined when
  they share two rows (`eh-core/src/memory.rs:163-192`).
- How we do it today / what we lack: only the rows in view; no such memory was found. A list
  can hide its dearest row by being scrolled.
- Proposed verdict: take.
- Owner's verdict:

### Expedition Helper: matching rows to rewards
- How they do it: fuzzy match that must beat the runner-up clearly, with tiers and digits
  exact, and a logged reason when a row is refused (`eh-core/src/row.rs:39`, `:101-195`).
- How we do it today / what we lack: recipe table with small letter errors allowed, a digit
  retry, then an exact price lookup. About even.
- Proposed verdict: already-have — the logged refusal reason is a small take.
- Owner's verdict:

### Expedition Helper: prices
- How they do it: GGG's public Currency Exchange feed, volume-weighted over Exalted, Chaos and
  Divine (`apps/shared/crates/ep-prices/src/lib.rs:65`, `:259`). Fetched once per start or
  switch-on, with no refresh or retry. The app shows the price's hour and age, and marks
  thinly traded items (under 10).
- How we do it today / what we lack: poe.ninja, refreshed every 31 minutes and retried every 4
  (`renderer/src/web/background/Prices.ts:72-73`). Ours is fresher: theirs is 1-2 hours old
  when fetched and then ages. But a failed update only reaches our console (`:256`), and no
  age is shown, so stale prices look current. Their coverage is 182 of 285 rewards in one
  hour; ours was not measured.
- Proposed verdict: take the age or failure sign and the thin-market mark; keep our source.
  The feed as a second source belongs in `../expedition/EXPEDITION_PRICE_SOURCES.md`.
- Owner's verdict:

### Expedition Helper: naming the best row
- How they do it: click-through labels beside the rows. "Best" is shown only when every row was
  seen, read and priced; otherwise it says "Highest known" (`eh-core/src/worth.rs:127-175`).
- How we do it today / what we lack: a widget that colours the highest resolved row as the
  winner (`WidgetExpedition.vue`, `assignValueTiers`), even when an unread or unpriced row
  could be worth more. Its comment calls that "the best available", which is untrue then.
- Proposed verdict: take the qualified "best"; skip labels beside the rows.
- Owner's verdict:

### Expedition Helper: naming the runes
- How they do it: like ours, the reward text and quantity pick the combination from a table,
  and the gold frame picks the rune. Picture checks can only remove a name: tile count, one
  fixed rune in one slot, equal glyphs under equal names (`eh-core/src/runes.rs:347`). In their
  own test this caught 85% of injected wrong names, but 30% on lists of three rows.
- How we do it today / what we lack: name-first too, and names survive when vision fails.
  Theirs is better at noticing a table that a patch made stale.
- Proposed verdict: take as a stale-data warning, not as a gate.
- Owner's verdict:

### Expedition Helper: gold frames and blue corners
- How they do it: mark colour on both sides of a tile, with an "unsure" band
  (`eh-watch/src/marks.rs`), measured over 114 rows. A gold frame it misses entirely reads as
  "passes on none".
- How we do it today / what we lack: gold on 3 of 4 sides, voted per slot over the whole panel,
  measured on far more cells. We ignore blue. They read blue corners as the Remnant's fixed
  rune (from their owner and guides, not game text), which would answer the open question in
  ROADMAP §8.
- Proposed verdict: cross-ref ROADMAP §8 — confirm the meaning once in game; skip the detector.
- Owner's verdict:

### Expedition Helper: rune verdicts
- How they do it: take, good, avoid for some builds, risky or none, with sources per rune, and
  no verdict where guides conflict (`apps/expedition-helper/data/rune-ratings.json`).
- How we do it today / what we lack: a default rating plus the player's own presets
  (`renderer/public/data/expedition/rune-ratings.json`). Ours is more flexible.
- Proposed verdict: already-have — but review the differences:

| Rune | Ours | Theirs | Better evidence |
| --- | --- | --- | --- |
| Bond | good | none: guides conflict | theirs; our entry omits the reported problems |
| Rebirth | good | none: guides conflict | theirs; ours rests on one list |
| Oath | risky | good, if your build copes | even |
| Moon | neutral | risky | theirs, weakly (2 sources) |
| Toxic | poor | risky | even |
| Bloodletting | poor | avoid if you leech | theirs is more precise |
| Protective, Stone, Prismatic, Adaptive, Vision, Ward | neutral | avoid for one kind of build each | thin, often one guide |

- Owner's verdict:

### Quest tracker: log-driven progress
- How they do it: a pure line → event parser
  (`apps/quest-tracker/crates/qt-logline/src/lib.rs:327`, patterns `:291`, event kinds
  `:176`) feeds an engine (`qt-engine/src/engine.rs:654` `feed_line`, `:1245`
  `apply_to`; data model `qt-engine/src/data.rs:477`). Lines used:
  - **Zone generation:** area code, level and instance seed. The area code is the
    stable signal.
  - **Scene name:** the display name.
  - **NPC or boss lines** `Speaker: text`, trusted only for 46 allowlisted speakers,
    since local chat has the same shape.
  - **"has received <stat>":** a permanent reward, and the strongest evidence before 1.0.
    **Not seen on client 1.0**, where NPC lines and a screen banner stand in. "has
    lost <stat>" marks a swapped reward.
  - **"You have received N Passive Skill Points":** names no character, so it's credited
    to the active one.
  - **Level-up, slain, and party joined or left:** used to work out who is playing.
  - **Client build and session start:** used to spot a relog.

  Each quest has unlock, start, steps, done and "window closes" signals, so a quest is
  marked "unknown" rather than wrong once the log can no longer show it. Each quest is
  graded auto (37), partial (43) or manual (21). Talking to an NPC leaves nothing in the
  log, so those steps stay manual ticks.
- **Per character:** the log never says who is logged in. They infer it from reward and
  level-up names, party lines, a new character entering the first area, and a 5-second
  window to tell a relog apart. Progress is one JSON file per character.
- **Starting mid-campaign:** it starts at the end of the log, or from a saved position, and
  reads earlier lines only to name the character. `--from-start` replays the whole log.
- **New since f27f8ff:** 14 more quests, a Russian client, and finding `Client.txt` across
  Steam libraries.
- How we do it today / what we lack: our own quest tracker (`renderer/src/web/quest-tracker/`)
  uses their evidence model and our 1.0 research. Acts 1-6 area codes match; we lack only two
  Act 2 codes (`Abyss_Intro`, `Abyss_Hub`) that give no reward. They also finish Abandoned
  Prison on two "Voice of the Emperor" altar lines, one per choice (`quests.json:7874`,
  `:7880`). We have no stand-in there, but nobody has seen those lines on 1.0.
- Proposed verdict: cross-ref ROADMAP §11 — the most complete design of the tools seen;
  take the design. Now mostly already-have: watch for the altar lines.
- Owner's verdict: Take. Port the evidence model to TypeScript; see notes/quest-tracker/DESIGN.md §7. (2026-12-08)

### Quest tracker: optional screen reading
- How they do it: Windows OCR on window regions — the boss bar (boss gone for 3 s
  means killed), the voiced-lines list, a "QUEST COMPLETE" banner and, new, the objective
  list — read only while an open quest step needs them. Tuned on one 16:9 2560×1440 setup.
- How we do it today / what we lack: our OCR serves only the Expedition price check.
- Proposed verdict: skip for now — tuned to one setup, and the log covers most signals.
  Keep the "read only when a step needs it" idea.
- Owner's verdict: Skip. No OCR for the quest tracker. (2026-12-08)

### Quest tracker: hide under game panels
- How they do it: a few small pixel patches per game panel (inventory, passive tree,
  map and others), compared to measured colours, with 3 matches needed
  (`qt-screen/src/panel_table.rs`, `qt-screen/src/panels.rs`).
- How we do it today / what we lack: nothing equivalent.
- Proposed verdict: cross-ref [CANDIDATES.md C7](CANDIDATES.md#c7-cheap-pixel-gate-before-ocr)
  — a second worked colour-patch gate, voting across patches instead of one average.
  Cost: re-measure after every UI patch.
- Owner's verdict: Skip. No pixel checks; not worth the compute. (2026-12-08)

### Waystone roller
- How they do it: pick wanted and unwanted waystone mods from a list scraped from
  poe2db (52 mods, re-read 2026-12-31); it builds one stash-search string within the game's
  250-character limit, or refuses (`crates/wr-regex/src/build.rs`). A mod keeps its id across
  data refreshes, so saved choices survive. A hotkey pastes the string with 8 key events
  (`src-tauri/src/paste.rs`).
- How we do it today / what we lack: trade search only; no stash-search string builder.
- Proposed verdict: skip the paste (new input to the game). The copy-only string builder
  is a possible later candidate.
- Owner's verdict:

### Crafting helper
- How they do it: parses a copied item, plans a currency route from hand-written TOML
  blueprints and general routes with odds (`crates/ch-engine`,
  `apps/crafting-helper/blueprints/`), and judges each result by OCR of the hovered tooltip
  (`crates/ch-watch`). New since f27f8ff (from their release notes, code mostly unread):
  average cost from GGG's feed (off by default), planning from a base type without an item,
  and tier labels on the modifiers offered at the Well of Souls. No input to the game found.
- How we do it today / what we lack: none here; the owner's
  `own/POE2-Crafting-Helper` is a separate side project.
- Proposed verdict: skip for now — revisit when crafting becomes a goal. The Well of Souls
  tier labels are the one part useful without the planner.
- Owner's verdict:

## Expedition facts compared

- **Combinations:** the same 324 rows and 34 runes, both from poe2db. The one difference is
  `Random Currency`: ours says 5x, theirs assumes no number and hasn't seen it.
- **Gold slot:** both say it is the same slot in every row, and that a row can pass on several
  runes (they have seen at most two).
- **Reach:** their one screenshot of the game's text says "all monsters unearthed after this
  Remnant". Our docs add this Remnant itself, from the owner's play. Not settled.

## Does it derive from this fork?

Unlikely. It names neither this fork, its owner nor upstream. Its terms, thresholds, colour
method and rating groups differ from ours, and its decision records give their own reasons.
The overlap (names from poe2db's table, four shared player guides) has ordinary explanations.
Our rune tracking is older (2026-09-14 against 2026-12-28), so dates alone don't rule it out.

## Patch updates and brittleness

- **Data source:** poe2db quest pages fetched by a developer tool, drafted, then
  curated by hand. Signals were measured from one player's logs (client 4.3.0–4.5.3, 0.5.5
  and 1.0.0).
- **Validation:** the file is checked at build and test time; an unknown area, speaker
  or quest is an error.
- **Patch updates:** manual. Re-fetch, scan a fresh log, curate, run the tests, release a
  new exe. Data is compiled in; `--data PATH` overrides it, and a bad file falls back to
  the built-in one.
- **Brittleness:** changed log wording or renumbered area codes stop quests advancing
  silently, with no crash. A UI change breaks the OCR regions, panel patches and the
  Expedition Helper's fixed layout.
- **Their check after a patch:** `quest-tracker-replay` runs the same engine over a saved
  log. `scan` lists every area code, speaker and reward line in it.

## Ideas worth stealing (not features)

- Label every inference by evidence (measured, static, inferred), and show "probably done"
  on inferred results.
- Trust a `Speaker: text` line only from an allowlisted speaker.
- Apply events idempotently, so re-reading a log never double-counts.
- Report "unknown" when the log can no longer show a quest, instead of guessing.
- A replay tool over a saved log, used both as the parser's regression test and to rebuild
  data after a patch.
- Draw synthetic Expedition panels to test sizes we have no captures of.
- Inject wrong rune names to measure how many our checks catch.
- When sources give two wordings for one line, match only the text common to both.
- A test that every data id released earlier still exists.

## Safety (at 372d518)

- **Network:** GGG's price feed (`web.poecdn.com`, only when prices are switched on), GGG's
  trade leagues, and GitHub for updates.
- **Input and memory:** the waystone paste is the only input to the game found; no
  memory-reading calls found.
- **Updater:** replaces its own exe after a signature check, so trust rests on the author's key.

## Not relevant to us

Their self-updater, Tauri and WebView2 shell, themes, Svelte UI (it renders a view sent
from Rust, so there's nothing reusable for Vue), and the Ghidra, x64dbg and workorder
tooling. That tooling attaches a debugger to the game for research and is never shipped;
we must not adopt that approach.
