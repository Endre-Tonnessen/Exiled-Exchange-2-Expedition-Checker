# Quest tracker, Phase 3 (widget): outline

> Outline only. Expand into a full plan with superpowers:writing-plans when Phase 2 is
> merged.

**Goal:** The `quest-tracker` widget. It has three switchable views (Compact / Buffs /
Full guide), a header with a character dropdown, settings via Edit, and a dev mode
that plays scenarios through a separate engine in browser mode.

**Spec:** [`DESIGN.md`](../DESIGN.md) §10, §11. Mockups: the local-only branch
`spike/quest-mockups` (never push it); read it with `git show`, don't merge it.

## Tasks (outline)

1. **View model (pure, tested).**
   - Engine state + the selected character + settings → rows for each view.
   - Header fields, including red level under the zone's recommended level, and
     "log" / "hand" confirmation.
   - "Unknown, tick it by hand".
   - Totals rows, unassigned-points choices, and the "game updated" banner.
   - Tests on scenario output only; no render tests.
2. **Registration hooks (upstream files, additive).**
   - `widget-registry.ts`, and `overlay/widgets.ts` / `Config.ts` (type, defaults,
     single instance).
   - `SettingsWindow.vue` (route `quest-tracker` → `settings-quest-tracker.vue`, as
     `expedition-check` does), and `app_i18n.json` (English).
   - Extend `LOCAL_DIVERGENCE.md` row 11 in the same commit.
3. **Host wiring.**
   - A store owning `QuestLogFeed` + engine; `Host.onEvent("MAIN->CLIENT::quest-log")`
     and `Host.sendEvent` resync.
   - The overlay and a browser tab each run their own engine (DESIGN §5.1).
   - **Off means no cost** (owner, 2026-12-08). Without an enabled widget there is
     no feed, no engine and no resync request: create them when the widget is
     enabled, and drop them when it's disabled. Main already does the same: it
     doesn't open or watch the file when off, and it caches only the marker lines
     (about 1.4–2.7 MB from a 165 MB log, measured), never the log.
   - Overrides and the known-character list persist in the widget config (saved on
     overlay blur). Evidence is never saved.
4. **Views and header.**
   - Port A/B/C from the spike into `WidgetQuestTracker.vue` plus one component per
     view.
   - Character dropdown with the "unsure" marker and pin; view switch.
5. **Settings.**
   - Default view, show optional/league, collapse finished acts.
   - Per character: reset ticks, forget.
   - Hotkeys: cycle view, tick next, undo. Find first how an existing widget
     registers a hotkey through `getConfigForHost`'s `ShortcutAction`s.
6. **Dev mode.**
   - A scenario library in `dev/` built with `ScenarioLog`, plus a picker.
   - Step back, step, run to end.
   - Raw events and drift counters.
   - The real feed is detached; a separate in-memory engine is used; saved overrides
     are never read or written.
7. **Manual check with the run-app skill** in browser mode at `http://localhost:5173`:
   add the widget, switch the views, step through a scenario. Say what wasn't checked:
   the in-game overlay, hotkeys over the game.

## Phase 4 (not planned here)

Full data for all acts, written against PoE2 1.0 (due 2026-12-11) using DESIGN §13's
procedure: the local replay over a 1.0 log first, then `acts` → `areas` → `buffs` →
`route` → `quests` → `speakers`. Also `SOURCES.md` updates. Planned when 1.0 is out
and the owner has a log from it.
