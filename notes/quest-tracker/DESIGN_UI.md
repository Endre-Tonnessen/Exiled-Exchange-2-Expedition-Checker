# Quest tracker: one-screen UI — design

Owner-approved in brainstorming, 2026-12-14. Follows [DESIGN_1_0.md](DESIGN_1_0.md) (data and
engine for PoE2 1.0); replaces its §5.5 "minimal UI" and ROADMAP §11's "Later" always-on view.
Mockup picked: layout A (summary on top, full list below).

**Status (2026-12-15): built** (branch `feat/quest-ui-one-screen`); typecheck, lint, tests
and a showcase screenshot checked; not yet checked in game. Rulings: DECISIONS.md
"UI one screen".

## 1. Intent

The owner opens the tracker only with the overlay key, never mid-run, and asks two
things first: **have I missed a permanent buff**, and **what's the next one**. After that,
the full list, where what is left stands out and what is done fades away.

Today's widget answers neither directly. It has three views (Compact, Buffs, Guide), and
Compact's "next" is the next *route step* ("enter the Grelwood"), not the next buff. Its
totals chips ("Cold res 1/2") count but don't say what was missed. The Guide (leveling
route with ticks, quest list) is unused.

## 2. Goals, non-goals, anti-goals

**Goals**
- One screen, no view tabs: header, status block (missed + next), buff list by act.
- Done buffs read as done at a glance: faded green rows.
- Remove the Guide and everything only it used (owner chose the deep cut, "option 2a").

**Non-goals**
- An always-on view over the game. The owner said it has no use; see §5.7.
- A leveling guide. Removed; restorable from tag `archive/quest-guide`.
- New detection. Statuses come from the engine as it is (DESIGN_1_0 §5.1).

**Anti-goals**
- A status block that nags: no question per buff, no amber "please confirm" state.
- "Nothing missed" hiding a sure miss. Only buffs the tool *assumed* taken can be
  wrong under it; a zone never entered is always a sure miss.

## 3. Constraints

- 1.0 logs no reward line for most buffs (22 of 38 undetectable; DESIGN_1_0 §1). The
  engine reports them as `unconfirmed` after the zone was visited.
- Owner-approved README text says unproven buffs "are marked as unconfirmed". The `?`
  mark below is that marking; its tooltip uses the word "unconfirmed".
- Upstream files stay untouched except where already diverged (`Config.ts` hotkeys,
  listed in `LOCAL_DIVERGENCE.md`; update the ledger when that row changes).
- Old saved configs must load: removed fields are ignored, not migrated.
- Width stays 23rem; the body scrolls under a fixed header (70vh), as today.

## 4. Approaches

**Layout** (mockups shown side by side):
- **A. Summary on top, full list below** — *picked.* Both answers are on top however far
  back the miss is; the list keeps play order.
- B. The list is the answer: a missed buff reddens its act. Rejected: a miss three acts
  up is off screen.
- C. Split by status (missed / left / one folded "done" line). Rejected: loses "what did
  Act 2 give me?".

**Unconfirmed buffs:**
- A. Ask: `[got it] [skipped]` per buff until answered. Rejected: nags every act.
- **B. Assume taken: show as done with a `?`, correct by clicking** — *picked.* Walking
  through the zone almost always means the quest was done.

**How deep to cut the Guide:**
1. Screen only, engine code left dead. Rejected: owner's rule is remove, don't ship off.
2. **Screen plus the code only it used — picked, as 2a:** also stop loading and delete
   `quests.json`. Recon: no buff status, total, "next" or miss reads quest data; buff
   states come from reward/points lines, stand-in lines (`speakers.json`), visited zones
   and hand overrides.
3. Also strip objective text out of `route.json`. Rejected: saves nothing that matters
   and every data refresh would redo the strip.

## 5. Design

### 5.1 Header
Character picker with pin, class, act · zone, level (red when under the zone level), undo
(↶, only while there is a hand action to take back). No view tabs. The log/data version
banner stays under it.

### 5.2 Status block
- **Missed box** (red): each sure miss — label, source, "go back: <zone> (<act>)". With
  none: one green line "Nothing missed". Only `missed` status counts; `unconfirmed` never
  appears here.
- **Next box**: the buff whose zone the character is in (`here`) if any, else the first
  `ahead` buff in route order (today's `comingBuff`). Below it one dim line: the next two
  after it, then "+N more in <act>". When nothing is ahead: "Campaign done".
- Choice groups count as one buff, as the act counts already do.

### 5.3 Buff list
By act, in play order. Act header: name, `collected/total`, "N missed" in red. Finished
acts start collapsed (existing `collapseFinished`); **an act with a miss always starts
open.** Row treatment:

| Status | Look |
|---|---|
| collected | green, faded (~45% opacity), ✔ |
| unconfirmed | same as collected, plus a small `?`; tooltip: unconfirmed, the game doesn't log this reward |
| here | normal text, yellow left bar, 📍 |
| ahead | normal white, ○ — "what's left" |
| missed | red, ✘, with "go back: <zone>" |

A row shows label and zone; the source (boss/NPC) is a tooltip or second dim line, the
builder's call by fit. Rows of one quest that grants a passive pair (`passive` +
`weapon-set`, same `source` and areas) merge into one row "+2 passives, +2 weapon-set";
the totals logic is unchanged.

**Click a row to flip it** done ↔ not done (the existing `buff:<id>` hand override;
undo takes it back). This corrects a wrong `?` guess or a buff the log can't see. A
choice group row never flips silently: a click opens its options as buttons, like the
unassigned block, and picking one sets that option done (my call; it must never pick an
option on its own).

Under the list: the unassigned-points block (unchanged), the limits notice with the
poe.ninja link, and the "log is off / no file" hint.

### 5.4 Removed
- **Views:** Compact and Guide (`QtCompact`, `QtGuide`, `QtTotals`, the view switch).
  The Buffs view becomes the one screen.
- **Totals chips.** The act counts replace them; `engine/totals.ts` stays only if the
  act counts or another kept caller still need it (builder checks).
- **Settings:** `defaultView`, `guideTab`, `showOptional`, `showLeague`, and the hotkeys
  `cycleViewKey`, `tickNextKey` (with their `Config.ts` bindings).
- **Engine:** quest evidence and status (`evidence.ts`, `status.ts`, `questStatus`,
  `firedSteps`), route objective ticks, jump detection (`acceptJump`, `undoJump`,
  `routeObjectiveDone`), session `tickObjective` / `toggleQuestDone` / `acceptJump`,
  and the undo labels for them.
- **View:** objective rows, route zones, quest rows, jump banner, `nextObjective`.
- **Data:** `quests.json` no longer loaded; file deleted; `quest?` on buffs dropped if
  nothing reads it. `route.json` stays (zone order for Next) with its objective text.
- **Tests and translations** for all of the above.

Old configs: saved `quest:` and objective-tick overrides are ignored on load and dropped
on the next save; nothing errors.

### 5.5 Restoring the Guide
Tag `archive/quest-guide` (pushed, at d9e948fe) is the last commit with the Guide and
`quests.json`. `SOURCES.md` gets a line naming it.

### 5.6 Docs
README quest-tracker section, `guides/quest-tracker.md`, ROADMAP §11, DECISIONS.md (a
"UI 1.0" entry with the choices in §4), SOURCES.md: describe one screen, drop Compact/
Guide/hotkeys. The owner-approved README paragraph on the log's limits stays verbatim.

### 5.7 The "Always show" setting — removed
Owner, 2026-12-15: "we don't need to see it while playing". Remove `alwaysShow`, its
watch, and `panelBackground` with its see-through mode (and `panel-background.test.ts`).
The widget is always `invisible-on-blur`: shown only while the overlay is open.

## 6. Left to the builder
- Source as tooltip vs second line; exact colours (Tailwind green-400 at ~45% is the
  mockup's).
- Which scenario tests lose quest assertions vs whole files (`status.test.ts`,
  `route.test.ts`, `jump-banner.test.ts` go; scenario files keep their buff assertions).
- Browser-mode check of the finished screen with the dev scenarios (owner does the
  in-game check).
