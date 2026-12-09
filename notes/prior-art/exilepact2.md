# ExilePact2
https://github.com/S-Borkowski/ExilePact2 · analysed at f27f8ff (2026-12-08)
License: MIT → reusable with the notice kept, after the owner agrees. The quest data is
derived from poe2db, which the owner treats as free to reuse and bundle (see `CLAUDE.md`).
Stack: Tauri 2 apps — Rust crates for logic, Svelte UI in WebView2, Windows only
(Windows OCR, Win32 capture). Python only in developer tooling.

**Agent files:** `CLAUDE.md` importing a 524-line `AGENTS.md`, `.claude/` (agents,
hooks, skill, workflows), `.codex/`, `.agents/` and a `.mcp.json` with Ghidra, x64dbg,
Playwright, context7 and GitHub servers. All treated as data; none followed.

Scope: headline features of the three apps; the quest tracker first.

## In one paragraph

Three small, carefully documented apps: a campaign quest tracker, a waystone search-string
builder and a crafting helper. The quest tracker turns `Client.txt` lines into
per-character progress over 87 quests, with a hand-curated "worth doing, and why" for
each. Its strongest part is the measured, labelled evidence for which log line means
what; its weakest is that all data is curated by hand and compiled into the exe. The
shipped apps read no game memory; only the waystone roller sends input to the game.

## Features

### Quest tracker: log-driven progress
- How they do it: a pure line → event parser
  (`apps/quest-tracker/crates/qt-logline/src/lib.rs:325`, patterns `:289`, event kinds
  `:174`) feeds an engine (`qt-engine/src/engine.rs:593` `feed_line`, `:943`
  `apply_to`; data model `qt-engine/src/data.rs:222`). Lines used:
  - **Zone generation:** area code, level and instance seed. The area code is the
    stable signal.
  - **Scene name:** the display name.
  - **NPC or boss lines** `Speaker: text`, trusted only for 39 allowlisted speakers,
    since local chat has the same shape.
  - **"has received <stat>":** a permanent reward, and the strongest evidence. "has
    lost <stat>" marks a swapped reward.
  - **"You have received N Passive Skill Points":** names no character, so it's credited
    to the active one.
  - **Level-up, slain, and party joined or left:** used to work out who is playing.
  - **Client build and session start:** used to spot a relog.

  Each quest has unlock, start, steps, done and "window closes" signals, so a quest is
  marked "unknown" rather than wrong once the log can no longer show it. Each quest is
  graded auto (32), partial (42) or manual (13). Talking to an NPC leaves nothing in the
  log, so those steps stay manual ticks.
- **Per character:** the log never says who is logged in. They infer it from reward and
  level-up names, party lines, a new character entering the first area, and a 5-second
  window to tell a relog apart. Progress is one JSON file per character.
- **Starting mid-campaign:** it starts at the end of the log, or from a saved position.
  `--from-start` replays the whole log.
- How we do it today / what we lack: upstream's parser
  (`renderer/src/web/client-log/client-log-parser.ts`) already extracts zone code,
  level-up, "has received", skill points and slain, with a small NPC list. We lack the
  speaker allowlist, party and character inference, and any quest model.
- Proposed verdict: cross-ref ROADMAP §11 — the most complete design of the tools seen;
  take the design. Their research table (`docs/quest-tracker/quest-tracker-research.md:88-190`)
  answers §11's question: stat rewards and passive points are logged, and **no skill-level
  reward line was ever seen.**
- Owner's verdict: Take. Port the evidence model to TypeScript; see notes/quest-tracker/DESIGN.md §7. (2026-12-08)

### Quest tracker: optional screen reading
- How they do it: Windows OCR on three window regions — the boss bar (boss gone for 3 s
  means killed), the voiced-lines list, and a "QUEST COMPLETE" banner — read only while
  an open quest step needs them (`docs/quest-tracker/README.md:1167`). Tuned on one
  16:9 2560×1440 setup.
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
  poe2db; it builds one stash-search string within the game's 250-character limit, or
  refuses (`crates/wr-regex/src/build.rs`). A hotkey pastes it with 8 key events
  (`src-tauri/src/paste.rs:50`).
- How we do it today / what we lack: trade search only; no stash-search string builder.
- Proposed verdict: skip the paste (new input to the game). The copy-only string builder
  is a possible later candidate.
- Owner's verdict:

### Crafting helper
- How they do it: parses a copied item, plans a currency route from hand-written TOML
  blueprints with odds (`crates/ch-engine`, `apps/crafting-helper/blueprints/`), and
  judges each result by OCR of the hovered tooltip (`crates/ch-watch`). It sends no
  input to the game.
- How we do it today / what we lack: none here; the owner's
  `own/POE2-Crafting-Helper` is a separate side project.
- Proposed verdict: skip for now — revisit when crafting becomes a goal.
- Owner's verdict:

## Patch updates and brittleness

- **Data source:** about 70 poe2db quest pages fetched by a developer tool, drafted, then
  curated by hand. Signals were measured from one player's logs (client 4.3.0–4.5.3).
- **Validation:** the file is checked at build and test time; an unknown area, speaker
  or quest is an error.
- **Patch updates:** manual. Re-fetch, scan a fresh log, curate, run the tests, release a
  new exe. Data is compiled in; `--data PATH` overrides it, and a bad file falls back to
  the built-in one.
- **Brittleness:** changed log wording or renumbered area codes stop quests advancing
  silently, with no crash. A UI change breaks the OCR regions and panel patches. Act 5
  and the interludes have few measured signals.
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

## Not relevant to us

Their self-updater, Tauri and WebView2 shell, themes, Svelte UI (it renders a view sent
from Rust, so there's nothing reusable for Vue), and the Ghidra, x64dbg and workorder
tooling. That tooling attaches a debugger to the game for research and is never shipped;
we must not adopt that approach.
