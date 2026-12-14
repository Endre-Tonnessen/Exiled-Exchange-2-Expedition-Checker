# Campaign quest tracker — design

Status: **approved by the owner** (2026-12-08). §13 and the 1.0 phase order were added
after approval, at the owner's question about the 1.0 release. Background research:
[PRIOR_ART_TECHNICAL.md](PRIOR_ART_TECHNICAL.md) (tool comparison, measured log facts).
Candidate C14 in `notes/prior-art/CANDIDATES.md`; ROADMAP §11.

Calls made by the designer rather than the owner are marked **(designer's call)**, so
the owner can check them.

## 1. Intent

PoE2 barely signals which campaign quests give **permanent character buffs**:
resistances, spirit, passive skill points, life, mana, charm slots and choice rewards.
The owner plays many characters, solo, in parallel and in parties, and wants to know,
per character, **which buffs they have, which they missed, and where to get the
missing ones**. That is the core. Around it sit a route guide ("what next, where am I")
and a quest list ("what's open, is it worth it"), for when more detail is wanted.

It's a private tool for one player (see `CLAUDE.md`). Completeness matters more than
polish.

## 2. Goals, non-goals, anti-goals

**Goals**
- Per character: every permanent buff in Acts 1–4 and Interludes 1–3, shown as collected
  / missed / here / ahead, with where and from whom. Running totals per act and overall.
- Auto-detected from `Client.txt` wherever the log can prove it. A manual tick wherever it
  can't, and an honest "unknown, tick by hand" when the log can no longer tell.
- Three views of the same state, switchable at any moment: **Compact**, **Buffs**,
  **Full guide** (route, quests, buffs).
- Works with no game: a **dev mode** inside the widget plays scripted scenarios through
  the real engine, viewable in browser mode.
- A comprehensive automated **Vitest** suite on fake data only; it runs in CI.
- Easy to update after a game patch: data as editable JSON, sources recorded, a
  validator, and a local replay over the owner's real log.

**Non-goals (for now)**
- OCR or any pixel checking (owner: no). This includes hiding the widget under game
  panels.
- Timers and act splits. Possibly an optional setting later.
- Content the game hasn't shipped yet, and endgame. PoE2 1.0 (2026-12-11) adds Act 5
  and appears to move the interludes into Act 6 (see §12). That's handled as a data
  update (§13), and the full data is written against 1.0, not before it
  **(designer's call)**.
- Cruel difficulty (`C_G1_*` codes seen, Act 1 only). Ignored.
- Gem planning, build import, stash regex.
- Render-level (component or screenshot) tests. Playwright is a possible later phase.

**Anti-goals: a failure even if it "works"**
- **Any personal data in the repo.** No real log, no character, account or guild names,
  paths or IPs, ever. A CI test enforces this (§9).
- **Crediting a buff to the wrong character**, or ticking the wrong quest silently.
  When unsure, say so and let the owner pick.
- **Slowing the overlay or the price checks.** Log reading must never block the main
  process noticeably (§5.1).
- **Silent rot after a patch.** Unknown area codes or reward texts must be counted and
  surfaced, not dropped.
- Editing upstream files beyond small, additive registration hooks (`LOCAL_DIVERGENCE.md`).

## 3. Constraints

- Electron app: `main/` (Node) and `renderer/` (Vue 3 + Tailwind). Widgets register in
  `renderer/src/web/overlay/widget-registry.ts`. Per-widget settings route through
  `renderer/src/web/settings/SettingsWindow.vue` (the `switch (type)` around line 340),
  like `expedition-check`. Widget config lives in the app config, which is saved when the
  overlay window blurs (`OverlayWindow.vue`) and on settings Save.
- IPC event types live in `ipc/types.ts` (`IpcEvent` union).
- The log is large (165 MB, 1.18 M lines, measured). A full streaming pass takes 1.7 s in
  Node.
- Upstream's `GameLogWatcher` breaks lines at 64 KB chunk boundaries, and starts at the
  end of the file. We don't use it (§4).
- English client only, like every prior tool.
- Dependencies: none new. Vitest is already in both packages.
- CI (`.github/workflows/ci.yml`) currently does **not** run renderer tests (one upstream
  failure). The quest-tracker tests need a scoped step: `vitest run specs/quest-tracker`.
  The owner approves workflow edits case by case.
- Public repo: privacy rules in `CLAUDE.md` apply to fixtures, docs and commit messages.

## 4. Approaches considered

**Architecture** (owner picked **B**)
- A. Ride on upstream's `GameLogWatcher` feed and fix its chunk bug. Rejected: it only
  reads from the end, history would need 1.2 M lines over IPC, it's coupled to upstream's
  toggle and the XP tracker, and the fix is an upstream-file divergence.
- **B. Own reader in `main/`, engine in the renderer.** Main replays the whole log at
  start (filtered to the few line kinds needed), then follows it. The renderer parses and
  runs a pure-TS engine. Dev mode and tests feed the same engine without main.
- C. Everything in main, renderer displays only (ExilePact2's split). Rejected: dev mode
  and tests would need main; logic split across two packages.

**Characters** (owner picked **B**)
- A. Dropdown only. Rejected: history can't be attributed.
- **B. Boundary + first name + party exclusion + dropdown override** (§6).
- C. ExilePact2's full inference (relog timing, Riverbank seeds, undo). Rejected:
  ~1,000+ lines for cases the dropdown covers.
- D. Ask at every switch. Rejected: annoying, and replay can't ask.

**Views** (owner: keep all three, switchable). Mockups were shown in browser mode from
the local-only branch `spike/quest-mockups`.

## 5. Architecture and data flow

```
Client.txt ──► main: QuestLogReader ──IPC "MAIN->CLIENT::quest-log"──► renderer
               (replay + follow,               batches of raw lines      │
                marker prefilter)                                        ▼
                                                parser (pure) ─► events ─► engine (pure)
                                                                           │ state
dev mode: scenario builder ─► lines ───────────────────────────────────►  ▼
tests:    scenario builder / fixtures ─► parser ─► engine ─► view model (pure) ─► Vue views
```

Everything left of the Vue views is plain TypeScript with no Vue and no IPC, so Vitest
covers it fully.

### 5.1 Log reader (`main/src/quest-tracker/`)

- **Path:** use the app's existing `clientLog` setting. If it's empty, use the same guess
  list as `GameLogWatcher` (`POSSIBLE_PATH`, `guessFileLocation`). Import or copy those;
  don't edit upstream's file.
- **Enabled by the widget**, independently of upstream's `readClientLog` toggle. It only
  runs while a quest-tracker widget exists and is enabled.
- **Start:** stream the whole file, keep only lines containing a marker substring
  (`Generating level`, `has received`, `has lost`, `Skill Point`, `is now level`,
  `has joined the area`, `has left the area`, `Async connecting to`,
  `***** LOG FILE OPENING`, `User agent: PoE`, and `: ` lines from allowlisted speakers if
  speaker steps are used). Send them in batches flagged `replay: true`, then a
  `replay-done` marker.
- **Follow:** after replay, watch for appended bytes. Carry a partial last line over to
  the next read; that's the defect upstream has. If the file shrank or its first 1 KB
  changed, restart with a full replay.
- **Never block:** the filter pass must not hold the main thread for long stretches. Use
  a worker thread or yield between chunks (**left to the builder**; measure it). The
  price check's timing must be unchanged.
- **Cache, and every renderer runs its own engine (designer's call):** the reader keeps
  the filtered lines in memory (about 10 k lines, small). Live lines go out as a
  broadcast. A `CLIENT->MAIN::quest-log-resync` request returns the whole cache to the
  **requesting client only**. The overlay window and a browser-mode tab each request it
  on load and run their own engine, so browser mode shows real state too.
- **Lifecycle:** main learns the settings the same way `gameLogWatcher.restart` does,
  through `CLIENT->MAIN::update-host-config` (`main/src/main.ts` ~line 105). Add a
  `questTracker: { enabled }` field to `HostConfig` (`ipc/types.ts`). That event is
  pushed on startup and on settings Save, so enabling the widget or changing `clientLog`
  takes effect on Save. A changed path triggers a fresh replay.

### 5.2 Parser (`renderer/src/web/quest-tracker/log/`)

A pure function from line to event, or null. Line shapes were measured on a real log
(`PRIOR_ART_TECHNICAL.md` §1). Patterns to start from (verify against the fixtures):

| Event | Shape (after the `[LEVEL Client N] ` prefix) |
|---|---|
| `area` | `Generating level (\d+) area "([^"]+)" with seed (\d+)`. Keep the code's **original case**. |
| `boundary` | `Async connecting to …` and `***** LOG FILE OPENING *****` |
| `received` | `: (.+) has received (.+)\.` → name, stat with `[A\|B]` markup stripped to `B` |
| `lost` | `: (.+) has lost (.+)\.` |
| `points` | `: You have received (\d+\|an?) (Passive\|Weapon Set Passive\|…Atlas\|Genesis Tree \w+) Skill Points?\.` → pool, amount. Only `Passive` and `Weapon Set Passive` matter here. |
| `level` | `: (\S+) \((.+)\) is now level (\d+)` → name, class or ascendancy, level |
| `party` | `: (\S+) has (joined\|left) the area\.` |
| `version` | `\[HTTP2\] User agent: PoE \S*/tags/(\S+)` |
| `npc` | `Speaker: text` **only** for allowlisted speakers, and never with a chat prefix (`# $ % @ &`) |

- Names can contain characters `\S+` may not cover. Check the `received` regex against
  invented names with spaces and non-ASCII in the fixtures (ExilePact2 has a
  `non_ascii.txt` sample).
- Unknown area codes and unknown reward texts are **counted** and shown in dev mode and
  in the local replay report.

## 6. Character attribution (owner's choice B)

The log never names the logged-in character (measured: no select or login line with a
name).
1. A `boundary` event starts a **held** period. Events from then on are queued, not
   applied.
2. The first `received`, `lost` or `level` event whose name is **not excluded** names the
   character. It becomes active, and the queued events are applied to it.
   - Measured: after a boundary, a median of 5 zone entries (24 at the 90th percentile)
     pass before a named line.
3. **Party exclusion:** a name seen in a `party` line (joined/left) is excluded for the
   rest of the session, so a party member's level-up never becomes "you". It's not saved.
   If the active character turns out to be excluded, fall back to held. ExilePact2
   measured all 13 party names with join/leave lines and 6 own names without.
4. `points` events (no name) and `area` events go to the active character, or are held.
5. **Dropdown override:** the header shows the active character, with an "unsure"
   marker while held. The dropdown lists all known characters and lets the owner
   **pin** one; a pinned character receives everything until unpinned. A pin is live
   only, not used in replay **(designer's call)**. Misattribution risk is low anyway:
   every reward line names its character, so buffs are never misattributed. Only
   nameless lines (passive points, zone entries) can be, and only between a boundary and
   the first named line.
6. A character is created on its first named event. New characters show level as
   reported; level 1 is never logged.
7. **The whole history, for every character (designer's call):** the engine holds a map
   of all characters seen in the log, not one active state. After replay, the active
   character is the last one named. The dropdown chooses **which character the views
   show**, defaulting to the active one, so a character played months ago can be looked
   at in full.
8. **Same name reused** after deleting a character: a `Generating level 1 area "G1_1"`
   entry while held means a new character. If the next name already exists, the old
   record is archived as "<name> (earlier)" and a fresh one starts **(designer's call)**.
9. Saved overrides are keyed by character name. If attribution logic changes later, a
   tick may land on a different character than before. Acceptable for a private tool
   **(designer's call)**.

Checked 2026-12-09 on the owner's log (12,618 forwarded lines, 24 characters): the local
replay's `excludedReceived` is **0**, so no `has received` line for a party member's
reward showed up. Not verified beyond that one log: the engine still handles it. The
scenarios cover both cases; the local replay reports a received-name that is also
excluded.

## 7. Engine (`renderer/src/web/quest-tracker/engine/`)

Modelled on ExilePact2's (MIT, examples allowed; `external/ExilePact2/apps/quest-tracker/
crates/qt-engine/src/engine.rs`, `data.rs`).

- **Per character, store evidence, not status:** `evidence: Map<itemId, Set<signalId>>`,
  where `signalId` is positional (`done/0`, `step/<id>/1` …). Applying an event twice adds
  nothing, so replay equals live in any chunking.
- **Overrides kept apart:** `{ done: boolean|null, skipped: boolean, ticks: Set<stepId> }`
  per item. Reset clears overrides only.
- **Status is computed**, never stored. Quest statuses: `locked | available |
  in_progress | done | skipped | unknown`. ExilePact2's rules, first match wins:
  1. skipped override → `skipped`;
  2. done override, or (override not false and a `done` signal fired) → `done`;
  3. detection is not `auto` and a `window_closes` signal fired → `unknown` ("tick it by
     hand");
  4. any tick, step signal or `start` signal → `in_progress`;
  5. no unlock signals, or one fired → `available`;
  6. else `locked`.

  Buff statuses:
  `collected | missed | here | ahead`.
  - **missed** = the character has entered a later act's area (by code prefix) with no
    collecting signal **(designer's call)**. Shown with "still reachable" plus the
    waypoint zone, since PoE2 lets you go back.
  - **here** = the character's current area is the buff's area.
- **Attributing a reward line to a buff.** Measured: the zone entered last before each
  reward line in a real log.
  - Most rewards have one dominant zone: `+1 Charm Slot` → `G2_6` 8/8;
    `+40 Spirit` → `P3_2` 6/6.
  - Some vary: `+10% Cold` → `G1_2` 6, `G1_7` 2, `G1_4` 1; `+10% Fire` → `G3_6_1` 3,
    `G3_town` 2.
  - Identical texts come from different sources: `+30 Spirit` → `G1_12` (Act 1) and
    `G3_7` / `G3_town` (Act 3).
  - Passive points mostly arrive in towns (`G1_town` 12, `G2_town` 10, `G4_town` 11) as
    well as in zones.

  So resolve in this order, never by a fixed sequence (ExileCompass's guess):
  1. an uncollected buff with this text whose `areas` list contains the current area
     code;
  2. else an uncollected buff with this text in the current area's **act**, if exactly
     one;
  3. else record it as **unassigned** ("+2 Passive Skill Points in Act 1, pick which"),
     shown in the Buffs view for a one-click choice. The choice is saved as an override.
  Points earned outside campaign areas (maps) are ignored.
- **Choice rewards:** a buff group with options. The latest `received` option is the
  current pick; a `lost` line clears that option. A `lost` line also un-collects any
  plain buff with that text (the area's, else the latest collected), so the re-grant after
  a swap, e.g. the fixed +1 Charm Slot beside the Valley altar's options, finds its buff;
  with no collected buff it does nothing. The Buffs view shows the current pick.
- **Route marker:** the "you are here" position in the route, from `area` events only.
  Use ExileCompass's rule set (`external/exilecompass/src/lib/campaignEdges.ts`
  `matchScene`) on **area codes**:
  - match forward, unbounded within the current act, and at most 10 zones past the act's
    end;
  - backtrack only within the act, and only if nearer than any forward match;
  - re-entering the first zone (`G1_1`) means a new character;
  - the act boundary is the area code prefix;
  - a town matches only as the next zone, but **also** as the one after it, as
    recovery **(designer's call)**.
  - The act comes from looking up the area code in `areas.json`, **never from a
    hard-coded prefix rule**. So adding Act 5 or dropping the interludes is a data edit
    (§13). It follows the zone, not the selected tab (XileHUD's idea). Areas not in
    `areas.json` (hideouts, maps, unknown codes) don't move the marker.
- **Jump-ahead:** entering a zone further along offers "tick N skipped steps?" with undo
  (XileHUD's idea).
- **Totals:** per act and overall, per buff kind: passive points, each resistance,
  spirit, life, mana, charm slots. Shown as collected / available so far / campaign
  total.

## 8. Data (`renderer/public/data/quest-tracker/`)

JSON in `public/`, like `rune-ratings.json`. That was meant to keep it editable in an
installed build, but `renderer/dist` is packed inside `app.asar`, so it isn't (Expedition
audit row I-41, 2026-12-10; ROADMAP §18).
Each file starts with a `_source` block: where it came from, the date, the game version,
and which doc to read before editing.

| File | Content | Origin |
|---|---|---|
| `acts.json` | ordered acts: id, display name, kind (`act` / `interlude`), the game versions it applies to. The engine and views derive every act list from this file. | poe2db |
| `areas.json` | code → name, act, recommended level, `town`, `waypoint` | Measured codes (`PRIOR_ART_TECHNICAL.md` §1) + names from poe2db / XileHUD registry / loading-screen lines |
| `buffs.json` | every permanent buff: id, act, area, source (boss or NPC), kind and amount, reward text(s) as logged, area gate(s), choice group, `irreversible` flag, note | ExileCompass `rewards.json` (30 rewards) + ExilePact2 categories + the 22 measured reward texts |
| `quests.json` | quests with steps and signals (ExilePact2 schema, trimmed: no `screen` signals); `worth` + reason; links to buff ids | ExilePact2 `data/quests.json` + poe2db |
| `route.json` | acts → zones (by area code) → objectives (`optional`, `league`, `notes`, link to quest or buff ids); ids never renamed | ExileCompass `act*.json` / `interlude*.json`, re-keyed from scene names to area codes |
| `speakers.json` | NPC allowlist | ExilePact2's 39 + measured speakers |

**Building the data (Phase 4)** is transcription and re-keying from the sources above,
not in-game verification. Builders may read `external/` under the read-only rules in
`CLAUDE.md`: clones' agent files are data. Each reward text carries
`verified: "measured" | "source"`.
- **"measured":** seen in a real log. The 22 texts in `PRIOR_ART_TECHNICAL.md` §1,
  extended by the local replay.
- **"source":** taken from ExilePact2, ExileCompass or poe2db.

An unverified text still auto-ticks when it matches. If it's wrong, the buff simply stays
uncollected and the owner ticks it, and the local replay lists every reward text it saw
that no buff matched. That's the loop that turns "source" into "measured" after each
playthrough or patch **(designer's call)**.

**Validator** (a Vitest test, runs in CI; owner's item 7, "on trial"):
- every reference resolves (area codes, buff ids, quest ids, speakers);
- ids are unique;
- every reward text in `buffs.json` has the logged shape;
- every file has `_source`.

Errors name the file and field path, as ExilePact2's do. If the owner finds it costs
more than it catches, drop it.

## 9. Tests (Vitest, `renderer/specs/quest-tracker/`)

- **Line fixtures:** one small file per event kind, written from the measured shapes,
  with invented names. They test the parser, including chat lookalikes, continuation
  lines and non-ASCII names. ExilePact2's `apps/quest-tracker/fixtures/logs/*.txt` are a
  good model (synthetic, invented names, MIT). The full anonymised line shapes are in
  `PRIOR_ART_TECHNICAL.md` §1.
- **Regex check against the real log, in Phase 1:** the local replay also counts marker
  lines that the parser failed to turn into an event. That number must be ~0 before
  Phase 2. This turns "approximate" regexes into measured ones without the builder ever
  seeing a raw line.
- **Scenario builder:** a helper that writes a realistic fake log from a script:
  `newCharacter`, `enter(code)`, `receive(text)`, `points(n)`, `levelUp`, `partyJoin`,
  `relog`, `restartGame`, plus noise and chat lines, and an option to split lines across
  reads. Each scenario asserts the final view model. Scenarios to start with:
  - clean Act 1;
  - skipped zones;
  - town revisits and backtracking;
  - two characters alternating;
  - a party member levelling;
  - a party member named like an NPC;
  - a swapped choice reward;
  - relog mid-zone;
  - unknown area code;
  - log shrink and replace (reader-level, in `main` tests);
  - identical "+2 points" in different areas;
  - a missed buff after entering Act 2.
- **Validator** (§8).
- **Privacy tripwire:** scan all committed fixtures and data for
  - Windows user paths;
  - IPv4 addresses;
  - chat or whisper lines not tagged as fake;
  - any name in an optional local, gitignored `own/private-names.txt`.

  Fail with the file and line.
- **Local real-log replay** (skipped unless `own/Logs/Client.txt` exists): run reader +
  parser + engine and print **counts only**: characters (count), buffs per act, unknown
  codes and texts, timing. Never names.
- **Reader tests** in `main/` (`main/specs/`): partial lines, shrink, replace, batch
  flags.
- CI: a scoped renderer step `npx --no -- vitest run specs/quest-tracker` (needs the
  owner's OK for the workflow edit).

## 10. The widget (`renderer/src/web/quest-tracker/`)

One widget type, `quest-tracker`, at most one copy. It's added from the widget menu's
"+" like expedition-check; a newer copy removes itself on mount
(`overlay/keep-one-copy.ts`). On = the widget exists, off = it's deleted, and deleting
it forgets hand ticks. **Visibility:** shown only while the overlay is open
(`invisible-on-blur`) unless the `alwaysShow` setting is on (default off). Hotkeys are global and
still act while it is hidden. The panel is opaque while the overlay is open and see-through
(background only) just when `alwaysShow` shows it over the game (`panelBackground`). A pure **view model** turns engine
state into rows; the Vue files only display.

**Header (all views):** character ▾ (dropdown; "unsure" marker while held) · class ·
act · zone · level, red when under the zone's recommended level · view switch.

```
A · Compact                       B · Buffs                          C · Full guide
┌──────────────────────────┐      ┌───────────────────────────────┐  ┌──────────────────────┐
│Testa ▾ Witch · A2 · Keth │      │Passive 6/24 Res 10/30 Spirit…│  │[Route][Quests][Buffs]│
│Next: kill Kabala → +2 Pas│      │▾ Act 1        4 of 5 · 1 miss│  │✔ Halani Gates        │
│Passive 6/24 Res 10/30 …  │      │ ✔ +10% Cold res  Clearfell·Bei│  │📍 Keth  lv30         │
│⚠ Missed: +30 Spirit (Fre…│      │ ✘ +30 Spirit  Freythorn · go b│  │  ☐ Kill Kabala +2 Pas│
│Coming: charm-slot choice │      │▾ Act 2        0 of 4         │  │○ The Lost City       │
└──────────────────────────┘      │ 📍 2 Passive  Keth · Kabala   │  │ [DEV ◀ 14/52 ▶ ▶▶]   │
                                  └───────────────────────────────┘  └──────────────────────┘
```

Rows show "log" or "hand" for how the item was confirmed. "Unknown, tick it by hand" is
shown for quests the log can no longer judge.

**Settings, via Edit on the widget** (own `settings-quest-tracker.vue`, routed like
`expedition-check`):
- default view;
- hotkeys: cycle view, tick next;
- show optional and league content;
- collapse finished acts;
- per-character: reset ticks, forget the character;
- **Dev mode**: on/off, scenario picker, step back / step / run to end, show raw events
  and unknown-code counters. Dev mode runs a **second session** whose engine replays
  the scenario; the real session keeps running underneath, so leaving dev mode is
  instant. Dev mode never reads or writes the saved overrides or selection, so
  scenarios can't pollute real characters **(designer's call)**.

**Persistence:** the widget's config object (saved on overlay blur) holds the
per-character overrides, `selected` (null = follow the playing character), `forgotten`,
the settings and hotkeys, and `known`. `known` lists characters for Settings without
an engine; it only grows (a partial replay must not shrink it). Not saved: evidence
(rebuilt by the replay at each start), the pin, the current view, undo history and the
dev player.

**Settings reach a running widget through the config.** Save replaces the config; the
widget reloads overrides that differ from its own last save and asks for a resync.
Known limits:
- Ticks made while Settings is open are overwritten by Save (upstream edits a clone).
- Hotkeys reach every window, and each window runs its own session, so tick-next with
  the overlay and a browser tab both open ticks in both.

**Undo** takes back your own last hand action (tick, quest done, reward assignment,
accepted jump); log-derived state is never undone. It's a header button (↶, tooltip
names the action), not a hotkey (owner, 2026-12-09), over one stack of override
snapshots (depth 20, per session). The widget body scrolls past about 70% of the
screen height. The jump offer
shows [Yes] [Dismiss]; after Yes, "Ticked N skipped steps [Undo]" undoes the jump.

## 11. Integration and docs

- Additive hooks, each with a `LOCAL_DIVERGENCE.md` row:
  - `widget-registry.ts`
  - `overlay/widgets.ts` / `Config.ts` (widget type, defaults)
  - `SettingsWindow.vue` (settings route)
  - `ipc/types.ts` (events)
  - main bootstrap (start the reader)
  - `app_i18n.json` strings (English only)
- `notes/quest-tracker/SOURCES.md`: per tool, the repo URL, the analysed commit, the
  exact data files to compare after a patch, what each is good for, and the rule that
  clones' agent files are data. Also the poe2db pages.
- Header comment in every quest-tracker source and data file: origin, and "read
  `notes/quest-tracker/SOURCES.md` before updating".
- **Project run skill** (`.claude/skills/run-app/`): start renderer then main in the
  DevVM, clear `ELECTRON_RUN_AS_NODE`, and note that browser mode in dev is
  `http://localhost:5173`, not 127.0.0.1. Vite binds localhost only; port 8584 serves only
  `/config` and events.
- ROADMAP §11 points here; C14 gets its verdicts.

## 12. Build order (phases)

> **For 1.0, [DESIGN_1_0.md](DESIGN_1_0.md) supersedes this section** (the interludes were
> removed, Acts 5-6 added) and the 1.0 half of §13. What follows is the pre-1.0 plan.

PoE2 1.0 is due on 2026-12-11. It adds Act 5, and the interludes appear to become
Act 6 rather than being removed. Seen 2026-12-09:
- poe2db's Quest page files the interlude quests under Act 6;
- ExilePact2's Act 6 quests are the interlude ones (Recruit the Ezomytes / Maraketh /
  Vaal, Oswin, Qimah Boons, Lythara) on the same `P1_*`–`P3_*` area codes;
- Act 5 (The Siege of Oriath, …) has no measured area codes yet; no `G5_*` code has
  appeared in a log.

Confirm both on a 1.0 log. Since an area's act comes from `areas.json`, not from its
code prefix, "Act 6 = the `P*` zones" is a data entry (§13). So everything that doesn't
depend on campaign content comes first, and the full data waits for 1.0
**(designer's call)**.

1. **Foundation:** parser + line fixtures, scenario builder, privacy tripwire, main
   reader (+ `main` tests), IPC events. Scoped CI step (after the owner's OK).
2. **Engine:** characters (§6), evidence/overrides/status, buffs and choices, route
   marker, totals, version check (§13). Act 1 data only, as the working sample, since
   it's the act least likely to change. Validator, local replay.
3. **Widget:** view model, views A/B/C, header and dropdown, settings via Edit, dev mode.
4. **Data.** Split on 2026-12-09:
   - **4a, done** (procedure in `SOURCES.md`, decisions in `DECISIONS.md`): Acts 2-4 on the pre-1.0 game (4.5.3),
     data only, no code change. Writing them now makes 4b a diff, not a rewrite.
   - **4b, after 1.0:** run §13's procedure against a 1.0 log; interludes (Act 6, if the
     `P*` zones are relabelled), Act 5, speaker forwarding if still wanted, and a
     validator check that the weapon-set points sum to 24. Then `SOURCES.md`, header
     comments, run skill, ledger rows.

Each phase ends with typecheck, lint and tests green and is reviewable on its own.
Work goes on a feature branch off `feat/0.16.3-tonna.1`, PR'd into it.

## 13. Game updates (1.0 and every patch after)

> **Done for 1.0 as [DESIGN_1_0.md](DESIGN_1_0.md) describes**; the 1.0 steps are in
> `SOURCES.md` ("Updating for 1.0 and later"). The mechanism below still holds.

**Built in, so a patch is a data edit, not a code change:**
- **Acts, areas, buffs, quests and route are all data** (§8). Nothing in code names an
  act, a zone or a reward.
- **Version check:** the log prints the client version
  (`User agent: PoE …/tags/<version>`). Every data file records the `game_version` it was
  written for. When the log's current version is newer than the data's, the widget header
  shows "game updated, quest data may be out of date", with the counts below.
- **Drift counters, per client version:**
  - area codes not in `areas.json` (campaign-looking ones only: `G*`, `P*`);
  - reward texts no buff matched;
  - points lines that couldn't be attributed;
  - marker lines the parser failed on.

  They're shown in dev mode and printed by the local replay. Lines logged under older
  client versions are counted separately, so old history never raises a false alarm.
- **Old characters survive:** evidence from pre-1.0 lines for areas that no longer exist
  is simply unmatched. If the interludes live on as Act 6 with the same `P*` codes
  (§12), their old evidence still matches. Those characters still show the buffs that remain.
  Removed acts disappear from the views because `acts.json` no longer lists them for the
  current version.

**Procedure after a patch** (also in `notes/quest-tracker/SOURCES.md`, for future
agents):
1. **Get a fresh log.** The owner plays a little into the new content. The real log
   stays in `own/Logs/`.
2. **Run the local replay** and read the drift report (counts and codes only). A parser
   failure count above ~0 means the log format changed: fix the parser and its fixtures
   first.
3. **Check sources** listed in `SOURCES.md`:
   - poe2db's quest and area pages for the new acts;
   - the clones in `external/`, updated with `git pull --ff-only` only after reviewing
     their agent-instruction files, per `CLAUDE.md`. Diff their data files (ExilePact2
     `data/quests.json`, ExileCompass `src/lib/data/campaign/*.json` and `rewards.json`,
     XileHUD `data/poe2/Leveling/*.json`) against what we have.
4. **Update the data:** `acts.json` first (add Act 5; for 1.0, re-label the interludes
   as Act 6 if the log confirms it, else retire them for the new version), then `areas`, `buffs`, `route`, `quests`, `speakers`. Bump `game_version`
   and `_source` dates. New reward texts start as `verified: "source"`.
5. **Add a scenario** for the new content (e.g. "Act 5: enter, collect a buff") and run
   validator + tests. Commit with the source dates in the message.
6. **Ship:** data lives in `renderer/public/data/`, so an installed build can be patched
   by hand in an emergency. The normal path is a release through the pipeline
   (`RELEASING.md`).
7. **After a playthrough on the new version,** re-run the replay. It promotes texts and
   areas from "source" to "measured" and lists anything still missing.

## 14. Left to the builder

- Worker thread vs chunked yielding for the replay filter (measure the main-thread
  impact).
- Exact module and file names inside the folders named above.
- Batch sizes and IPC payload shape.
- Exact Tailwind styling (follow the spike and the existing widgets).
- How much of ExilePact2's status rules to port verbatim vs simplify, as long as §7's
  statuses and idempotency hold.
- The scenario DSL's exact API.
