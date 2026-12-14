# Quest tracker on PoE2 1.0: research (2026-12-14)

Input for the 1.0 rework plan. Order of work set by the owner: judge the external
projects first, then poe2db, then plan. Nothing here is built yet.

Sources read on 2026-12-14:
- the owner's partial 1.0 log (private, `own/`; counts and codes only below);
- `external/ExilePact2` at `e5a0785`, `external/exilecompass` at `75ff8cd`,
  `external/fresh-2026-12-14/mrw-overlay-poe2` at `2d1b7cc` (read-only, nothing run);
- poe2db `https://poe2db.tw/us/Quest`, `/us/Act_5`, `/us/Act_6`, `/us/Sulphite_Potion`,
  `/us/Grand_Expedition`, fetched 2026-12-14. The page footer says its wiki content
  (the per-act zone/action/reward tables) is CC BY-NC-SA 3.0 "unless otherwise noted";
  MrW and ExilePact2 both flag this. The owner's standing call is that poe2db data is free
  to reuse; noted here so it's a conscious one.

## 1. What 1.0 changed in the log (measured)

Local replay over the owner's 1.0 log (`real-log.local.test.ts`, `EE2_QT_LOG`):

- **No `has received` line at all.** 0 in the whole log, through Act 6. ExilePact2 saw
  the same on its 1.0 run; their last such line is from client 0.5.5 (2026-10-28,
  `docs/quest-tracker/quest-tracker-research.md:222-240`). This kills the trigger of **22
  of our 38 buffs**: every resistance, spirit, life, mana, charm, defence and choice
  reward. Only the 16 skill-point buffs still detect.
- **Skill points still log, always as a pair:** every grant writes "2 Passive Skill
  Points" and "2 Weapon Set Passive Skill Points" together. 11 pairs in the owner's
  log; ExilePact2 counts 12 pairs for a full campaign (= 24 + 24). So "Thrax gives
  weapon-set points" (MrW) and "Thrax gives passive points" (poe2db, ExileCompass) are
  both half right.
- **Parser:** every marker line parses (0 failures). All G1-G4 codes are in `areas.json`.
- **New codes:** 18 `G5_*`, 8 `G6_*` (names agree across MrW, ExilePact2 and poe2db),
  `G_Endgame_Town`, about 20 `Conquerors_*`, `Abyss_Hub`, hideouts, maps.
  **No `P1_*`-`P3_*`**: the interludes are gone.
- **Version check bug:** the client version restarted at `1.0.0`, which compares lower
  than our data's `4.5.3`, so the "game updated" warning never fires.
- **Points landing outside our area lists:** Act 3 points in `G3_2_1`, and one pair in
  `G_Endgame_Town` (the last Act 6 reward, after which the game drops you in the
  endgame town). Our engine ignores points outside campaign areas, so that pair is lost.

## 2. The permanent buffs on 1.0 (poe2db, judged)

poe2db's "Quest Choice Passive" list (34 rows, datamined) plus its per-act tables:

- **Acts 1-4: unchanged in kind**, with one addition: **The Blind Beast (Isle of Kin,
  Act 4) gives a Sulphite Potion: +10% Lightning Resistance** (poe2db item page;
  ExileCompass has it as `res_sulphite`). Missing from our data and from poe2db's
  choice-passive list, because it's an item, not a choice.
- **Act 5:** The Cisterns, Waterwheel → **5% increased maximum Life** (Mysterious Vial);
  Blighted Crypt → **+40 Spirit** (Gemcrust Skull); The Grand Arena, Thrax → 2+2 points;
  Den of Pleasure, Armando → 2+2 points. Book of Specialisation from "Dear Veronica".
- **Act 6:** Oriana's Dream → 2+2 points; Nexus of Nightmare, The Beast → 2+2 points.
  No resistance, spirit or charm buffs. The three dreams must be done to open Oriana's.
- **Gone:** the interlude buffs (Seven Pillars, interlude spirit/life).
- **Not campaign:** "Grand Expedition" Boons (Olroth +1 point, Vorana +5% all res, Uhtred
  +10 spirit, Medved +5% life and mana) are endgame Atlas content (Logbooks). Act 7 is
  three optional Ritual quests with no buffs listed.
- **Unknown:** what the `Conquerors_*` zones are. No source has them; ExileCompass only
  mentions Conquerors as league tips.

## 3. What the other projects did for 1.0

| | ExilePact2 | ExileCompass | MrW overlay |
|---|---|---|---|
| Noticed the missing line | **yes**, measured | no; regexes re-pointed, never tested on a 1.0 log | never relied on it |
| Acts 5-6 data | measured codes on one 1.0 run; most step signals empty | scene names, "unconfirmed", no 1.0 log | codes + prose notes, no structure |
| Buff detection on 1.0 | NPC-line stand-ins (`done_inferred`), OCR gates, else manual | dead except points | none (shows notes per zone) |
| Keys zones by | area code | scene name (breaks on duplicate names) | area code |

**ExilePact2's 1.0 stand-ins** (research.md:1371-1397): seven Acts 1-4 quests marked done
by an NPC line, each checked against every pre-1.0 run. On the owner's log six of the
seven lines appear once each (King in the Mists, Hinekora's four test lines, Countess);
Jamanra's line appears under the speaker "Jamanra, the Risen King", not the name ExilePact2
lists. Beira, Blackjaw and Tribal Vengeance need a boss-bar OCR gate; Slithering Dead and
Tribal Medicine a QUEST COMPLETE banner OCR gate; Abandoned Prison and Ancient Vows stay
manual. OCR is out of scope for us (DESIGN §2).

**Pitfalls they solved that we should not relearn:**
- **Never use an area entry as a `done` gate:** it completes a quest the player skipped
  (ExilePact2, research.md:1414).
- **Stand-in lines are labelled as inferred**, not as done, so a wrong one is visible.
- **Points arrive wherever the player is**, often a town or the next act's town.
  ExileCompass's fallback (next unmarked id in a fixed order) marks the wrong quest; ours
  already avoids that (DESIGN §7).
- **Character inference on 1.0** loses its best evidence (the reward line named the
  character). Left: level-up names, minus party names. ExilePact2 lists this as open
  (research.md:877-883); it affects our §6 attribution too.
- **Class field turns into the ascendancy name** after ascending (ExilePact2 `classes`
  table).
- **Relog vs new character in Riverbank:** ExilePact2 uses the instance seed and the
  `Character <name> has unknown build` WARN line. Ours uses "entered any other area" or a
  lower level; heavier logic judged overbuilt for one player.
- **Steam log path** via `libraryfolders.vdf` (ExileCompass `src-tauri/src/lib.rs:1014-1312`,
  ExilePact2 `discover.rs`), or from the running game's exe dir (MrW
  `gamewindow_windows.go:108-116`). Ours relies on the `clientLog` setting.
- **Towns by substring** (`*town*`) misfire on `G_Endgame_Town` (MrW tests it); ours looks
  codes up in `areas.json`, which is safer.

**Worth taking** (all three are MIT; the owner handles licences):
- ExilePact2's Act 5-6 area table (`apps/quest-tracker/data/quests.json` ~536-665),
  its stand-in table with exact lines, and the fixture `fixtures/sessions/act5_6.txt`
  as a model.
- ExilePact2's `classes` table.
- MrW's `campaign_test.go:8-17` measured area list, to diff against ours.
- ExileCompass's Act 5-6 objective text and boss tips, as unverified hints.

## 3a. New 1.0 log lines that can stand in (measured 2026-12-14)

- **Steam achievements are logged:** `Achivement stored: <id>` (the game's spelling), each
  written twice, then `Steam stats stored`. None in the owner's pre-1.0 log (0 lines), so
  they're new with 1.0 or with the Steam client. In the owner's 1.0 log:
  - `FRGemSkull1` in `G1_12` (Freythorn, +30 Spirit), `FRGemSkull2` in `G3_town`
    (Ignagduk's skull used in town, +30 Spirit), `FRGemSkull3` in `G5_8_2` (Blighted Crypt,
    +40 Spirit): the three Spirit buffs.
  - `FRAct1Complete` to `FRAct6Complete`, `FRAscend1/2`, `FRKalguuranTombAct4Entered`,
    `FRAbyssHubEntered` and a few counters.
  - **Limit:** achievements are per Steam account, so likely only the first character
    that earns one logs it. Not yet seen on a second character.
- **`Successfully allocated passive skill id: <id>, name: <name>`** is the player's own
  tree clicks. No quest buff appears in it (0 matches on the poe2db buff names), so it's
  no stand-in.
- **Boss lines in buff zones:** Beira, the King in the Mists, Geonor and the Countess,
  Jamanra, Blackjaw and Ignagduk all speak in their zones on 1.0. Whether a line is the
  last before the reward can be checked on the owner's pre-1.0 log, which has both
  speaker and reward lines (ExilePact2's control method).

## 4. Questions for the plan

1. **How to mark the 22 undetectable buffs.** Options: NPC-line stand-ins where a line
   exists (labelled inferred), hand ticks for the rest, and a prompt when leaving a buff's
   zone without evidence.
2. **Conquerors zones:** campaign, league or endgame? Ignore them until known?
3. **Old characters:** pre-1.0 evidence (reward lines) stays valid for characters
   played before 1.0. Keep both paths.
