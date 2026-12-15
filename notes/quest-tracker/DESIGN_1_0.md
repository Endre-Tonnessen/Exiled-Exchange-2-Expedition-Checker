# Quest tracker on PoE2 1.0 — design

Status: **draft for the owner's review** (2026-12-14). Extends [DESIGN.md](DESIGN.md);
where the two disagree for 1.0, this file wins. Research behind every claim here:
[RESEARCH_1_0.md](RESEARCH_1_0.md). Calls made by the designer rather than the owner are
marked **(designer's call)**.

## 1. Intent

The point of the tracker is to **see at a glance whether a character is missing any
permanent campaign buff**, for many characters, without the player having to remember
anything. 1.0 broke this: the game no longer writes `<char> has received <stat>.`, which
was the trigger for 22 of our 38 buffs (every resistance, spirit, life, mana, charm,
defence and choice reward). 1.0 also added Acts 5-6, removed the interludes and changed
a few rewards.

This design restores as much automatic detection as the log allows, and is **honest
about the rest**: what the log can't prove is shown as unproven, not guessed, and the
widget says so and points to poe.ninja for a complete read.

## 2. Goals, non-goals, anti-goals

**Goals**
- 1.0 data for Acts 1-6: areas, buffs, quests and route, with sources.
- Every buff shows one of: **collected** (log proof), **unproven** (zone entered, no
  proof), **missed** (act passed without entering the zone), **here**, **ahead**.
- **No hand tick is ever required.** Ticks stay available, never asked for.
- The widget states the log's limits and links to `https://poe.ninja` (owner).
- Scenario tests for Acts 5-6, built from the owner's log as far as it reaches.
- Fix the bugs found in research: version check, points outside our area lists.

**Non-goals**
- The UI redesign (step 3 of the owner's order: its own brainstorm after this).
  This design touches the UI only for the new status, the limits notice and the link.
- GGG's account API, poe.ninja data (owner chose log only, 2026-12-14).
- OCR or pixel checks (DESIGN §2, still no).
- Steam achievements as evidence: per account, so they fail for every character after
  the first (owner, 2026-12-14).
- `Conquerors_*` zones (the league mechanic, owner), endgame, Grand Expedition Boons,
  Act 7 Ritual quests.
- Which option of a choice reward was picked, on 1.0 (no source can tell; poe.ninja
  shows "Unknown" too).

**Anti-goals**
- **Claiming a buff was collected when it wasn't.** A stand-in line counts only after
  it was checked against the owner's pre-1.0 log (§5.2). Never use an area entry as
  "collected" (ExilePact2's lesson: it marks skipped quests done).
- **Asking the player to tick things.** No prompts, no nagging.
- **Breaking old characters.** Pre-1.0 reward lines stay valid evidence.
- Personal data in the repo: the owner's log, account and character names never leave
  `own/` (CLAUDE.md).

## 3. Constraints

- All of DESIGN.md §3. Data stays JSON in `renderer/public/data/quest-tracker/`; code
  names no act, zone or reward (§13).
- poe2db's wiki tables are CC BY-NC-SA 3.0; the owner's standing call is that poe2db
  data is free to reuse. Keep a source note in each `_source` block.
- External clones are read-only; take ideas, line strings and data facts, with the
  licence notes in `notes/prior-art/README.md` (owner handles licences).
- Main does not forward speaker lines today (DECISIONS Phase 2 Decision 1, Phase 4a
  Decision 1). Stand-ins need it now: that deferral ends here.

## 4. Approaches

**Detecting the buffs the log no longer names** (owner picked **A**, 2026-12-14)
- **A. Log only, honest ladder.** Collected / unproven / missed from the log, verified
  stand-in lines, no required ticks, limits stated, poe.ninja linked.
- B. Log plus GGG's account API for a "check with GGG" refresh. Exact, but needs a GGG
  OAuth app registration (owner's email to GGG, unknown wait). Not now.
- C. Read poe.ninja's data. Undocumented and bot-protected: effectively scraping. No.
- Dropped: area entry as "collected" (false positives), Steam achievements (per
  account), OCR (non-goal).

**Rebuilding the data** (owner, 2026-12-14: "there are likely changes and holes in
acts 1 to 4 as well, it should be rechecked")
- **Full recheck of Acts 1-6, editing in place:** every area, buff, quest and route
  objective in Acts 1-4 is re-verified against the 1.0 sources, not assumed, and gets
  a verdict (unchanged / changed / removed / added) in a recheck table in
  `RESEARCH_1_0.md`. Acts 5-6 are added the same way. Editing the existing files keeps
  ids stable and makes every change a reviewable diff.
- Rebuild from scratch: loses the route order, notes and stable ids poe2db doesn't
  have, for no gain over a full recheck.
- Holes already measured on the owner's 1.0 log: 7 of its 73 Act 1-4 codes aren't on
  the route (`G1_3`, `G1_8`, `G1_9`, `G2_12`, `G2_13`, `G2_3a`, `G3_10_Airlock`), and
  3 data codes never appeared (`G2_12_1`, `G2_12_2`, `G4_8a`; the log is partial, so
  "not seen" isn't "removed"). Known reward changes: the Sulphite Potion added, the
  Act 4 trials now in the Halls of the Dead, Act 3 points landing in `G3_2_1`.

## 5. Design

### 5.1 Buff statuses

Computed per buff, first match wins (replaces `buffStatus` in `engine/buffs.ts`):

1. **collected** — hand tick, or log proof: a points line resolved to it, a pre-1.0
   reward line, or a verified stand-in line (§5.2).
2. **here** — the character's current area is one of the buff's areas.
3. **unproven** — the character has entered one of the buff's areas, but there is no
   proof. Shown as "?" with "the log can't confirm this one".
4. **missed** — the character has entered a later act's area and never entered any of
   the buff's areas. Certain, except when the buff's `areas` list is incomplete, so the
   data must list every zone the buff can be taken in.
5. **ahead** — otherwise.

Needs a per-character **set of visited area codes** and the **furthest act entered**
(new in `CharacterState`); both are log-derived, rebuilt by the full replay at every
start (DESIGN §5.1: nothing engine-side is cached or saved). "A later act" means the
furthest act ever entered, by `acts.json` order, so going back to an earlier act never
turns missed into ahead **(designer's call)**. Cruel codes stay ignored. A buff whose
`proof` is `points` (§5.3) never shows unproven for long: its line comes, or it's
genuinely not taken.

**Choice groups on 1.0** (Valley altar, Servi, tattoos, Karui Lesson, Prison): the log
can't name the pick, so status is judged **per group**, not per option: a stand-in
or tick proves the group, the pick shows "unknown", and totals count the group once
**(designer's call)**. Pre-1.0 reward lines still name the pick, as today.

**Log facts this rests on (measured on the owner's 1.0 log):** the existing `points`
event still parses every 1.0 points line (0 parser failures, 11 pairs); `level`,
`area`, `party` and boundary lines parse unchanged.

**Totals:** counted as collected / unproven / missed per act and overall, by buff kind.
Unproven is never added into collected.

### 5.2 Stand-in lines

A buff (or a quest's `done`) may list **stand-in lines**: an allowlisted speaker, a text
prefix, and the area it must be said in. When it fires, the buff is **collected
(inferred)**, labelled as such in the view.

A stand-in is added to the data **only after measuring** it on the owner's pre-1.0 log
(`own/Logs/Client.txt`), which has both speaker lines and reward lines:
- across every run of that quest, the line appears, and
- the reward line follows within a short window (or precedes it, for bosses whose
  death line comes after the item is used: record the order measured), and
- the line never appears in a run where the reward line never came.

**Who measures:** the main session, not a builder subagent, since only it may read
`own/`. It runs the measurement as a plan task before the stand-in data task and hands
over counts, speakers and line prefixes (game text, no player names). A candidate that
fails the measurement is left out: that buff shows unproven, which is correct.

Each stand-in records its measured counts in the data (`measured: "8/8 runs"` style) and
then on the 1.0 log (present or not). Candidates from research: the King in the Mists,
the Countess (Candlemass), Jamanra (Sisters; speaker "Jamanra, the Risen King" on 1.0),
Hinekora's four test-end lines (ExilePact2's list), and the boss lines of Beira,
Blackjaw and Ignagduk. Expected to stay unprovable: Valley altar, Servi's draught,
Tribal Medicine, Abandoned Prison, Sulphite Potion, the Cisterns life. Those show
**unproven** once visited.

Speaker forwarding: main's prefilter (`ipc/quest-log.ts`) must pass speaker lines for
the speakers the data uses, and never chat (`# $ % @ &` prefixes). How main learns the
speaker list is **left to the builder** (a generated shared list or the data file).

### 5.3 Data changes (1.0)

**Recheck sources, in order of trust:** the owner's 1.0 log (measured, partial); poe2db
1.0 (datamined quest, reward and area lists); ExilePact2's 1.0 area table and stand-in
measurements (one full 1.0 run); MrW's measured Act 1-4 area list
(`campaign_test.go`); ExileCompass's 1.0 guide (unverified hints only). Where sources
disagree, the log wins, then poe2db; a disagreement nothing settles is listed as open,
not guessed (Phase 4a Decision 3's rule).

- **One data set, written for 1.0** (no per-version copies). Acts 1-4 buffs keep their
  pre-1.0 reward texts beside the new `proof`, so old characters still match.
- `acts.json`: Acts 1-6; **interludes removed**. Old characters' interlude evidence is
  simply unmatched, as DESIGN §13 already allows **(designer's call)**.
- `areas.json`: add 18 `G5_*` and 8 `G6_*` codes with names (MrW, ExilePact2 and poe2db
  agree); add Act 3 `G3_2_1` and others where the owner's log shows a reward landing.
  `G_Endgame_Town` is where the last Act 6 points land: let Act 6's final buff list it,
  without making it a campaign area for the route.
- `buffs.json`: a `proof` field per buff: `points`, `reward-line` (pre-1.0 only),
  `stand-in`, or `none`. Add the Act 4 Sulphite Potion (+10% Lightning Resistance,
  Isle of Kin), Act 5 Cisterns life, Blighted Crypt spirit, Thrax and Armando points,
  Act 6 Oriana and Beast points. Fix the Act 3 points areas. Every buff's `areas` list
  complete enough for "missed" to be safe (§5.1).
- `quests.json`, `route.json`: Acts 5-6 from poe2db's quest list, with zone order from
  MrW / ExilePact2 codes and ExileCompass's objectives as hints. Route objectives link
  to the new buffs.
- Weapon-set and passive points sum to 24 each over Acts 1-6 (validator check;
  measured: 12 pairs per campaign).
- Every `_source`: date 2026-12-14, `game_version` `1.0.0`, sources named.

### 5.4 Engine and log fixes

- **Version compare:** 1.0.0 must count as newer than 4.5.3. The version line restarted
  at 1.0, so compare on a known era order (designer's call: treat any `4.x` as pre-1.0
  and any `0.x`/`1.x` after it; builder may find a cleaner rule).
- **Points outside campaign areas:** a points line in a non-campaign area resolves only
  to a buff that lists that exact area (e.g. `G_Endgame_Town` for the last Act 6
  reward); everywhere else the "ignore outside campaign" rule stands **(designer's
  call)**.
- **Stand-ins reach the engine as `npc` events** (already parsed and handled for quest
  signals); a matching stand-in collects its buff like a points line does.
- **Character attribution:** 1.0 has no reward line to name the character; level-ups
  remain. Measure on the owner's 1.0 log that attribution still lands (2 characters
  seen; one has no route position — check why) before changing anything.

### 5.5 UI (minimal, until the UI step)

- The **unproven** status in the Buffs view and totals ("?" plus "log can't confirm").
- A short **limits notice**, always reachable (an info line or tooltip in the Buffs
  view): which kinds the log proves (skill points, some bosses), which it can't (named
  list), and "for a complete check, see poe.ninja" as a clickable link to
  `https://poe.ninja`. Links open in the system browser already
  (`main/src/windowing/OverlayWindow.ts`).
- **README (owner, 2026-12-14):** a short paragraph in the "Campaign quest tracker"
  section now, not at §15: since 1.0 the log no longer names most rewards; GGG's API
  would know, but only registered apps may use it and this tool doesn't; so unproven
  buffs are marked as such; poe.ninja for a complete read. Concise. Owner-approved text,
  use verbatim:

  > Since the PoE2 1.0 release, the game log no longer records most quest rewards; only
  > passive skill points are still logged. Grinding Gear Games' API holds the complete
  > record of each character's rewards, but access is limited to applications registered
  > with GGG, and this tool does not use it. Buffs that the log cannot confirm are
  > therefore marked as unconfirmed. For a complete overview, one can optionally see the
  > character's page on [poe.ninja](https://poe.ninja) by logging in.

  The widget's label for the unproven status is therefore "unconfirmed". The guide's
  "Limitations" (`guides/quest-tracker.md`) gets the same facts, and its stale
  "Acts 1–4, 4.5.3" line is updated.

### 5.6 Tests

- Scenarios for Acts 5-6 and a 1.0 run (points pairs, stand-ins, unproven, missed),
  shaped on the owner's log by counts and codes only, invented names.
- Status tests for the new ladder; validator for `proof`, stand-in fields, the 24-point
  sums.
- Local replay prints per act: collected / unproven / missed counts and stand-ins fired.
- Privacy tripwire unchanged and passing.

## 6. Left to the builder

- How main gets the speaker allowlist.
- The exact stand-in matching window, from the measurement.
- Whether interlude data stays for pre-1.0 characters or is removed.
- Field names in the data, within the shape above.
- Exact wording of the limits notice (owner reviews it).
