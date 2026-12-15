# Quest tracker: build decisions

The calls each build phase made within [`DESIGN.md`](DESIGN.md)'s latitude, kept from
the phase plans when those were deleted (2026-12-09; they're in git history before
that). Code comments cite them as "DECISIONS.md Phase N, decision M"; a bare
"Decision M" in a file means the phase its header names. Numbers are stable: append,
don't renumber. A later phase that overturns one says so in its own list.

## Phase 1: foundation (log reader, IPC, feed)

1. **Resync addressing.** `server.ts`'s `onEventAnyClient` passes no socket, so "reply
   to the requesting client only" can't be done without editing upstream's server.
   Instead the client sends a random `clientId`; main **broadcasts** the snapshot tagged
   with it; other clients ignore it. Same effect, no new divergence.
2. **Payload shape** replaces DESIGN's "batches flagged `replay: true` + `replay-done`":
   - a `snapshot` (the whole cache = replayed history) answers a resync;
   - a `live` batch carries `from`, the cache index of its first line;
   - a `reset` says "the cache was rebuilt, resync".
   Every message has a `generation` (bumped at each full replay). The feed drops
   overlap and resyncs on a gap, so ordering races can't duplicate or lose lines.
3. **No worker thread** to start: replay reads 1 MiB chunks and yields
   (`setImmediate`) between them. Task 4 measures event-loop delay on the real log; the
   bar is **max < 50 ms**. If it fails, try 256 KiB chunks; if that fails too, stop
   and report (worker thread is the fallback, not built here).
4. **Follow** polls with `fs.watchFile` at 500 ms (as upstream does at 450 ms).
   `fs.watch` is unreliable for a file another process appends to on Windows. The
   reader's `poll()` is public so tests drive it directly, with no timers.
5. **"Enabled"** (Phase 1) = a widget with `wmType === "quest-tracker"` exists in the
   config. It's always false until Phase 3 registers the widget, so the reader stays
   off in real use until then.
6. **The run-app skill comes in Phase 1** (DESIGN put it in Phase 4), because every
   later phase's manual check needs it.

## Phase 2: engine

1. **Speaker lines are deferred to Phase 4.** In ExilePact2's Act 1 data, `npc`
   signals appear in quest steps (18) and in one `unlock` (`the-hunt-begins`); no
   `done` or `window_closes` signal uses one. Without them a quest shows `available`
   rather than `in_progress` a little longer, and `the-hunt-begins` stays `locked`
   until its window closes (then `unknown`). So main does not forward speaker lines
   yet. The engine still handles `npc` events, `speakers.json` ships, and the
   validator checks that every `npc` signal's speaker is listed, so Phase 4 only adds
   the forwarding.
2. **ExilePact2's status rules are ported verbatim** (`engine.rs` `status_of`,
   `unskipped_status`, `role_fired`, `fires_on`), minus `screen` and `system` signals
   and `Level { min }`, which Act 1 doesn't use. That includes the `quest`-signal
   cycle guard (a quest on the cycle counts as `locked`).
3. **Party exclusion lasts for the engine's lifetime** (the whole replayed history).
   It's never saved, and each start's replay rebuilds it. That matches §6.3: party
   names never become "you".
4. **A named event for a different, non-excluded name while a character is active**
   goes to that name's own record (created if new) and **doesn't change the active
   character.** Switching characters always passes a boundary, and this keeps a party
   member whose join line was missed from taking over.
5. **New character in the first zone** (§6.8): a held entry into the route's first
   zone marks "maybe new". When the next name arrives and a record already exists, it's
   archived only if that record has **entered any campaign area other than the first
   zone**, or the event reports a **lower level** than stored. A relog in Riverbank
   isn't a new character. Archive names: `"<name> (earlier)"`, then
   `"<name> (earlier 2)"` and so on.
6. **Overrides stay keyed by display name and are never moved** on archive, so a
   replay that archives again finds them where they were saved. A live tick made just
   before an archive follows the name (accepted, §6.9).
7. **Held events are dropped at the next boundary** if no name arrived; dropped
   `points` events count as unattributed points.
8. **Buff status order:** `collected` > `here` > `missed` > `ahead`, so going back
   for a missed buff shows `here`.
9. **Unassigned rewards are keyed by `<at>|<text or pool:amount>|<n>`**, where `n`
   counts identical keys before it. The key is stable across replays, so a saved
   assignment survives a restart.
10. **Jump-ahead offers are live-only** and cleared at the next area event. Replay
    builds the history, not offers. Accepting one ticks the skipped zones'
    non-optional objectives as route overrides; undo restores the previous overrides.
11. **The idempotency test compares `engine.snapshot()`.** The snapshot is a plain,
    sorted, serialisable object and leaves out live-only state (pin, jump offer).
    Splitting a line across reads is main's job (Phase 1, `line-splitter.test.ts`), so
    the renderer test cuts the line list into batches, overlapping ones included,
    through `QuestLogFeed`.
12. **Version compare:** split on `.` and between digits and letters, compare numbers
    numerically and letters lexically, and a missing part sorts first. So
    `4.5.5d > 4.5.5c > 4.5.5 > 4.5.3` and `4.10.0 > 4.9.9`. The data's version is the
    lowest `game_version` across the files.
13. **Act 2 stub:** `acts.json` lists `act2`, and `areas.json` holds `G2_1` and
    `G2_town`, so the "missed after entering Act 2" scenario runs on real data. No
    Act 2 buffs, quests or route yet.
14. **Choice rewards:** Act 1 has none, so choice logic is tested on `mini-data.ts`
    only.
15. **The validator lives in `specs/quest-tracker/support/`**, not in `src/`. No
    runtime code needs it yet (YAGNI).


## Phase 3: widget

1. **"Add once" (owner, 2026-12-09).** The widget is `instances: "multi"`, so it's created
   from the widget menu's "+" list like expedition-check. On mount, a copy that finds an
   older copy of the same type (lower `wmId`) removes itself, so only one ever exists.
   On = the widget exists, off = it's deleted. Main already uses that rule
   (`getConfigForHost`: `widgets.some(w => w.wmType === "quest-tracker")`), so it stays.
   Deleting the widget forgets hand ticks; log-derived state returns with the next
   replay. No config migration and no `configVersion` bump.
2. **Expedition-check gets the same one-copy rule (owner, 2026-12-09).** The helper is
   shared (`overlay/keep-one-copy.ts`, a fork file). An existing user's second
   expedition widget is removed at the next start, with its calibration; the oldest one
   stays.
3. **The session lives in the widget component**, not in a module-level store. Upstream
   mounts every widget with `v-show`, so the component exists exactly while the widget
   exists. Each window (overlay, browser tab) runs its own session (DESIGN §5.1).
4. **Saved in the widget config:** `overrides` (per character), `known` (character names,
   written after each replay, so Settings can list characters without an engine),
   `forgotten`, `selected`, the settings and the hotkeys. **Not saved:** evidence, the
   pin (§6.5, live only), the current view (starts at `defaultView`), the dev player.
5. **Settings edits reach the running session through the config.** Settings works on a
   clone and Save replaces the config. The widget watches its `overrides`; when they
   differ from what the session last saved, the session reloads them and asks for a
   resync. That's how "reset ticks" and "forget" from Settings take effect.
6. **Undo is one generic stack of override snapshots** (depth 20, per session, not saved).
   Undo restores the previous overrides and asks for a resync, because some actions
   (assigning a reward) change derived state in place and only a replay re-judges it.
   The engine's own `undoJump` isn't used.
7. **"Tick next"** ticks the first route objective, from the marker's zone onwards, that
   isn't done and passes the optional/league filters. It's the Compact view's "Next".
8. **Dev mode** is a second `QuestTrackerSession` whose resync replays the scenario
   player's visible lines, with empty overrides and a no-op save. The real session keeps
   running underneath; only the views switch source. Leaving dev mode is instant.
9. **Hidden characters:** names the engine excluded as party members (parked Phase 2
   finding: excluded records can still be in `characters()`) and forgotten names. They
   never appear in the dropdown and are never shown by default.
10. **An unassigned reward with no candidate buff isn't shown** (parked Phase 2 finding):
    there's nothing to pick.
11. **Overrides are always cloned** at the session boundary (JSON round trip), both into
    the engine and back into the config (parked Phase 2 finding: `setOverrides` and
    `overrides()` alias the engine's object).


## Phase 4a: Acts 2-4 data

1. **Speaker forwarding stays deferred** (Phase 2 Decision 1 still holds). Counted on
   ExilePact2's data: Acts 2–4 have 19 `npc` signals, **all in quest steps**, none in
   `unlock`, `done` or `window_closes`. Forwarding would only show a quest as
   `in_progress` slightly sooner. It needs the speaker list in main (host config or a
   file read) and a wider marker filter, for little gain. `speakers.json` still gets
   every Acts 2–4 speaker, so the validator holds and forwarding stays a pure main-side
   change later.
2. **Interludes (`P1_*`–`P3_*`) are not in 4a.** 1.0 appears to re-label them as Act 6
   (§12); that's Phase 4b's call on a 1.0 log. Entering one after Act 4 counts as
   campaign drift, which is correct for now.
3. **Zone-name mapping:** ExileCompass zones re-key to area codes by name, as in Act 1.
   Measured on 2026-12-09, these names match no ExilePact2 area:
   - Act 2: `The Ardura Caravan (Town)`, `The Ardura Caravan (End of Act)`,
     `The Heart of Keth`, `Trial of the Sekhemas (Ascend at Lvl 28)`.
   - Act 3: `Ziggurat Encampment (Town)`, `Ziggurat Encampment (End of Act)`,
     `Trial of Chaos (2nd Ascendancy)`, `Jungle Ruins (Return)`, `Azak Bog`,
     `Infested Barrens → Mystic Refuge (Runeseeker)`.
   - Act 4: some names with `→`.

   Rules: a `(Town)` / `(End of Act)` suffix maps to that act's `G<n>_town`; a
   `(Return)` zone is a **second route edge with the same code** (`matchArea` already
   picks the nearest edge ahead); an `A → B` name becomes one edge per code. A name
   still unmapped after the measured scan (trials, `The Heart of Keth`, `Azak Bog`) is
   left out of `route.json` and listed under "Open items" in `SOURCES.md`, as "Lost
   Catacombs" was. Don't guess codes.

## Phase 1.0: PoE2 1.0 rework (`DESIGN_1_0.md`)

Designer's calls first, then rulings made while building. Evidence: `RESEARCH_1_0.md`.

1. **Missed uses the furthest act ever entered.** Going back to an earlier act never turns
   a missed buff into ahead. Why: a return trip is not a reason to doubt a skipped zone.
2. **Choice groups are judged per group.** A stand-in or tick proves the group, the pick
   shows unknown, totals count the group once. Why: 1.0 logs no pick, so any per-option
   status would be a guess.
3. **Interludes are gone from `acts.json`.** Old characters' interlude evidence is simply
   unmatched (DESIGN §13). Why: 1.0 removed them from the log.
4. **Version compare uses an era order.** Any `4.x` is early access, before `0.x`/`1.x`.
   Why: the version line restarted at 1.0, so 1.0.0 must count as newer than 4.5.3.
5. **A points line outside the campaign areas resolves only to a buff that lists that
   exact area.** Why: the last Act 6 reward lands in the endgame town; everywhere else
   "ignore outside campaign" stays.
6. **Unconfirmed counts visits to a buff's non-town areas only** (its towns if it has no
   other). Why: every run passes through towns and they are listed as landing zones, so
   counting them would hide sure misses.
7. **Early-access (4.x) characters skip the unconfirmed rung for reward-line buffs.** Why:
   on 4.x a reward line always came when the buff was taken, so a visit with no line was
   a miss, not doubt.
8. **`landsIn` entries are never in `areas.json`.** Why: they name non-campaign
   codes where a points line may land (the endgame town); in `areas.json` they would
   become campaign areas and feed the route and the unconfirmed check.
9. **A record created only by a stranger levelling in town is hidden** from the dropdown
   and from `known`. Why: a stranger's level-up seen in a town makes a record that
   never entered an area of its own; it is not the owner's character and would clutter
   the list. The engine keeps the record.
10. **Stand-ins were measured on the owner's pre-1.0 log: 7 kept, 3 dropped**
    (RESEARCH_1_0 §6). Why: a line counts only where the reward followed it in every run.
    The dropped three failed it (Sisters of Garukhan, Navali's Rest: the line came without
    the reward; Candlemass: the speaker also talks at a mandatory fight). Acts 5-6 have no
    pre-1.0 runs, so they have no stand-ins.
11. **Dear Veronica is done only from points in `G5_6`.** Why: a points line in town
    cannot be told from another reward's, so only `G5_6` finishes her.
12. **A town landing in Act 5 is attributed to Thrax, not Armando.** Why: Thrax's pair
    comes on the quest turn-in; Armando's landing zone `G5_4` was measured on the
    owner's 1.0 log (RESEARCH_1_0 §5). That is a points landing, not a stand-in.
13. **Phase 4a Decision 1 (speaker forwarding deferred) ended for the five stand-in
    speakers.** Why: a stand-in is only useful if main forwards its speaker's lines; they
    are listed in `speakers.json` and `QUEST_LOG_SPEAKER_MARKERS`. Other speakers stay
    unforwarded.

## UI one screen (`DESIGN_UI.md`)

Owner's choices from the brainstorm (DESIGN_UI §4), then rulings made while building.

1. **Layout: summary on top, full list below.** Why: "have I missed one" and "what's next"
   are answered on top however far back the miss is; the list keeps play order.
2. **Unconfirmed buffs are assumed taken**, shown done with a `?` and corrected by a click.
   Why: walking through the zone almost always means the quest was done; asking per buff
   would nag every act.
3. **The Guide is cut deep:** the screen, the code only it used, and `quests.json`
   (restorable from tag `archive/quest-guide`). Why: the owner's rule is remove, don't
   ship switched off; no buff status reads quest data.
4. **A hand "not taken" beats unconfirmed**, so it becomes a sure miss once the act is
   left. Why: it is the player's word.
5. **"Then" lists only ahead buffs at or past Next's route position.** Why: an
   early-access buff passed by without a line still reads `ahead`, and offering it as
   "next" would point backwards.
6. **A passive/weapon-set pair merges into one row only on the same source, areas and
   status.** Why: a merged row must never hide a miss. Lute and Shambrin pay their halves
   from different items, so they stay two rows; the data check still pairs twins by
   quest id.
