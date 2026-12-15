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

Answered 2026-12-14: log-only detection, no required ticks (DESIGN_1_0.md); Conquerors is
the league mechanic, ignored; old reward lines stay valid.

## 5. Log facts for the builders (owner's 1.0 log, measured 2026-12-14)

Area codes in first-entry order, with the area level logged (`*` = not in `areas.json`):

- Act 1: G1_1(1) G1_town(15) G1_2(2) G1_4(4) G1_3(3) G1_5(5) G1_6(6) G1_7(7) G1_9(8) G1_8(9)
  G1_11(10) G1_12(11) G1_13_1(12) G1_13_2(13) G1_14(14) G1_15(15)
- Act 2: G2_1(16) G2_town(32) G2_3a(20) G2_10_1(17) G2_10_2(18) G2_2(19) G2_3(20) G2_6(21)
  G2_7(22) G2_4_1(23) G2_4_2(24) G2_4_3(25) G2_5_1(26) G2_5_2(27) G2_13(22) G2_8(28) G2_9_1(29)
  G2_9_2(30) G2_12(31)
- Act 3: G3_1(33) G3_town(44) G3_3(34) G3_4(35) G3_2_1(35) G3_5(36) G3_10_Airlock(38) G3_6_1(37)
  G3_6_2(38) G3_2_2(39) G3_7(40) G3_10(38) G3_8(40) G3_9(41) G3_11(41) G3_12(42) G3_14(43)
  G3_16(44) G3_17(45)
- Act 4: G4_town(53) G4_1_1(46) G4_1_2(47) G4_2_1(47) G4_2_2(48) G4_3_1(48) G4_3_2(49)
  G4_11_1a(53) G4_5_1(49) G4_5_2(50) G4_4_1(50) G4_4_2(51) G4_4_3(51) G4_7(51) G4_8b(52)
  G4_10(52) G4_13(53) G4_11_1b(53) G4_11_2(53)
- Act 5: G5_1(54)\* G5_town(60)\* G5_2(54)\* G5_3_1(55)\* G5_5(55)\* G5_7(56)\* G5_8_1(56)\*
  G5_9(57)\* G5_10(57)\* G5_11(58)\* G5_12(58)\* G5_13(59)\* G5_14(59)\* G5_15(60)\* G5_16(60)\*
  G5_4(59)\* G5_8_2(58)\*. Not entered: `G5_6` (The Grand Arena, so no Thrax reward).
- Act 6: G6_town(64)\* G6_1(61)\* G6_2(61)\* G6_4(62)\* G6_3(63)\* G6_5(63)\* G6_6_1(64)\*
  G6_6_2(64)\*
- Outside the campaign: Abyss_Intro, Abyss_Hub, Sanctum_1_Foyer_1, G_Endgame_Town, hideouts,
  maps, `Conquerors_*`.
- In `areas.json` but not entered on this log: `G2_12_1`, `G2_12_2`, `G4_8a` (partial log:
  not proof of removal).

**Where each points pair landed** (zone at the time of the line), 11 pairs: G1_11, G1_town,
G2_4_1, G2_town, G3_2_1, G3_16, G4_4_3, G4_town, G5_4, G6_3, G_Endgame_Town. ExilePact2's
full 1.0 run adds G3_3, G5_town (Thrax, via town) and G6_5. **Rewards land wherever the
player is when granted:** Oriana's pair came in `G6_3` after leaving `G6_5` (sequence G6_5,
G6_6_1, G6_3, points), and the Beast's in `G_Endgame_Town` right after Act 6 completes. So a
buff's `areas` must list every landing zone measured by either log.

**A stranger in town is not a character:** the second "character" in the replay is another
player levelling up in `G5_town` (one `is now level` line, class Deadeye, no join line:
towns don't log joins of non-party players). Fix in Task 4: a record that never received an
area event of its own is kept out of the dropdown and the `known` list.

## 6. Stand-in measurements (owner's pre-1.0 log, 2026-12-14)

Method: for each candidate, the runs where the line was said in its area (lines under 10 min
apart are one run), only after the first reward line in the log; the run's character is the
last level-up or reward name not seen in a party join/leave line. A run counts against the
line when its character never received the reward. Reward within 20 min of the line counts
as "with reward". Script output, counts only.

| Buff (id) | Speaker | Line prefix | Area | Pre-1.0 runs: with reward / other | Offset reward − last line | On 1.0 | Verdict |
|---|---|---|---|---|---|---|---|
| spirit-mists | The King in the Mists | `We will meet again`, `So long as you know me`, `This is not the end` | G1_12 | 7/7 | 8..64 s | seen | **keep** |
| res-cold-beira | Beira of the Rotten Pack | any line | G1_2 | 8/9, 1 got it later (item used later) | 9..939 s | seen | **keep** |
| res-fire-blackjaw | BlackJaw | any line | G3_6_1 | 5/5 | 8..159 s | seen | **keep** |
| spirit-ignagduk | Ignagduk, the Bog Witch | any line | G3_7 | 6/6 | −83..161 s | seen | **keep** |
| tawhoa (group) | Hinekora | `The cycle of life continues` | G4_4_2 | 6/7, 1 revisit (already had) | 5..133 s | seen | **keep** |
| tasalio (group) | Hinekora | `The sea holds many secrets` | G4_4_2 | 6/7, 1 revisit | 7..28 s | seen | **keep** |
| ngamahu (group) | Hinekora | `The warrior emerges` | G4_4_2 | 4/5, 1 revisit | 4..8 s | seen | **keep** |
| life-candlemass | The Countess | any line | G1_15 | 7/8, 1 revisit | −790..218 s | seen | **drop**: she speaks at the mandatory Geonor fight, so the line can't tell whether optional Candlemass died; no skip case measured |
| res-lightning-sisters | Jamanra, the Risen King / the Abomination | `You are relentless` | G2_9_2 | 4/10, **5 never got it** | — | seen | **drop** |
| mana-navali | Hinekora | `The Ancestors see you` | G4_4_1 | 3/7, **3 never got it** | — | seen | **drop** |

"Any line" means an empty prefix: every line of that speaker in that area. Acts 5-6 have no
pre-1.0 runs, so no Act 5-6 stand-in can pass this test; their non-points buffs show
`unconfirmed` once visited. The kept speakers go into `speakers.json` and
`QUEST_LOG_SPEAKER_MARKERS` exactly as written above (`BlackJaw` with a capital J, as logged).

## 7. Acts 1-4 recheck (game 1.0.0, 2026-12-14)

Sources, in trust order: the owner's 1.0 and pre-1.0 logs (section 5 and 6), poe2db 1.0
snapshot (`Act_1`-`Act_4`, `Sulphite_Potion`, 2026-12-14), ExilePact2 `e5a0785` (area table,
1.0 notes), MrW `campaign_test.go` and `guide.json`, ExileCompass (hints only). Verdict is
what the data files now say against what they said on 4.5.3.

**Areas** (`areas.json`)

| Area | Verdict | Source |
|---|---|---|
| Every other G1_-G4_ code (all are in `areas.json`; names equal ExilePact2's) | unchanged | owner's 1.0 log, ExilePact2 |
| `G2_12_1`, `G2_12_2`, `G4_8a` | unchanged, kept: not entered on the 1.0 log (partial log, not proof of removal); MrW omits all three | owner's 1.0 log, MrW |
| Interlude codes (`P1_*`-`P3_*`) | none were ever added; none on 1.0 | owner's 1.0 log, MrW `TestInterludesAreGone` |

**Route zones** (`route.json`): the 7 holes were codes the route had no edge for, so the marker
never moved on entering them.

| Code | Verdict | What was done |
|---|---|---|
| `G1_3` Mud Burrow | added | zone `act1_mudburrow` after the Grelwood, optional (The Devourer) |
| `G1_8` Mausoleum, `G1_9` Tomb | added | zones split out of `act1_cemetery` (objectives `cem_2`-`cem_8` moved, ids kept) with `act1_cemetery_return` for the gate; the owner entered G1_9 first, so that order offers G1_8 as skipped |
| `G2_3a` Halani Gates | added | zone `act2_halani_early` after the first caravan visit (owner's order), optional; `G2_3` stays the later zone |
| `G2_13` Trial of the Sekhemas | added | zone `act2_sekhemas` after `G2_3`, optional |
| `G2_12` Dreadnought | changed | `act2_dreadnought` was keyed `G2_12_1`; 1.0 enters `G2_12` (level 31, poe2db) |
| `G3_10_Airlock` | added | zone `act3_airlock` before the Trial of Chaos, optional |
| `act4_isle` objective `ilk_4` | changed | linked to quest `the-blind-beast` and buff `res-lightning-sulphite` |

**Buffs** (`buffs.json`): `areas` lists every zone where the buff is taken plus every landing
zone measured in section 5; towns stay (the engine ignores them for "visited").

| Buff | Verdict | Areas and stand-in |
|---|---|---|
| `spirit-mists` | changed | stand-in: King in the Mists, 3 line prefixes, `G1_12` (section 6) |
| `res-cold-beira` | changed | stand-in: Beira, any line, `G1_2` |
| `life-candlemass` | unchanged | no stand-in (section 6); unconfirmed once visited |
| `points-crowbell`, `weapon-set-crowbell` | unchanged | `G1_11` = measured landing |
| `points-lute`, `weapon-set-lute` | unchanged | `G1_13_1`, `G1_town` = measured landing |
| `points-kabala`, `weapon-set-kabala` | unchanged | `G2_4_1` = measured landing |
| `points-shambrin`, `weapon-set-shambrin` | unchanged | `G2_town` = measured landing |
| `res-lightning-sisters`, `charm-*-valley` | unchanged | no stand-in; unconfirmed once visited |
| `points-silverfist`, `weapon-set-silverfist` | changed | + `G3_2_1`: the 1.0 pair landed there after leaving Jungle Ruins |
| `res-fire-blackjaw` | changed | stand-in: BlackJaw, any line, `G3_6_1` |
| `spirit-ignagduk` | changed | stand-in: Ignagduk, any line, `G3_7` |
| `points-heart`, `weapon-set-heart` | unchanged | `G3_16`, `G3_town` = measured landing |
| `servi-*` | unchanged | `G3_town`; no stand-in |
| `res-lightning-sulphite` | added | `G4_1_1`, Sulphite Potion (poe2db: "Grants +10% to Lightning Resistance"), no stand-in; `verified: source` |
| `points-tujen`, `weapon-set-tujen` | changed | + `G4_2_1` (pre-1.0 log: 1 pair came after leaving `G4_2_2` there) |
| `points-hinekora`, `weapon-set-hinekora` | unchanged | `G4_4_3`, `G4_town` = measured landing |
| `mana-navali` | unchanged | `G4_4_1`; no stand-in (3 of 7 runs never got it) |
| `defences-tribal` | changed | + `G4_11_1b` (ExilePact2: Kaimana's reward in `G4_11_1a`, `G4_11_1b` or `G4_town`) |
| `tawhoa-*`, `tasalio-*`, `ngamahu-*` (Act 4 trials in the Halls of the Dead) | changed | + `G4_4_3` (ExilePact2's step hands in to Navali there; unmeasured, poe2db says nothing about tattoos from Navali, see SOURCES open items); the stand-in sits on each group's `-res` option: Hinekora, `G4_4_2` |
| `flask-*-prison` | unchanged | `G4_5_1`; no stand-in (not observed on 1.0) |

**Quests** (`quests.json`)

| Quest | Verdict | Source |
|---|---|---|
| `siege-of-oriath` (Act 4, Book of Specialisation) | removed | poe2db Act_5 lists "The Siege of Oriath" as an Act 5 quest on 1.0 |
| `the-blind-beast` | unchanged, note now names the buff | poe2db |
| the other 67 | unchanged | poe2db quest list |

**Not changed, listed under Open items in `SOURCES.md`:** 11 quests ExilePact2 has and we
never imported (story quests, no buffs); the order of `G4_11_1a` (Kaimana): the owner's 1.0 log entered it right after
`G4_3_2` and before `G4_5_1`, the route puts it after the prison and Hinekora zones; `G1_3` for
Beira (ExilePact2 only); "Lost Catacombs" still has no code.

## 7b. Acts 5-6 (game 1.0.0, 2026-12-14)

Sources, in trust order: the owner's 1.0 log (section 5: codes, levels, first-entry order,
landing zones), poe2db 1.0 snapshot (`Act_5`, `Act_6`, `Quest`), ExilePact2 `e5a0785` (area
table, quests, a second 1.0 run), MrW `guide.json` (notes), ExileCompass (hints only, not
used). Nothing in Acts 5-6 has a pre-1.0 log, so no stand-in could pass the section 6 test.

**Areas** (`areas.json`): 18 `G5_*` and 8 `G6_*` codes, names equal in poe2db, ExilePact2 and
MrW. Levels are poe2db's and equal the owner's 1.0 log everywhere except two dreams.

| Area | Verdict | Source |
|---|---|---|
| `G5_1` to `G5_16`, `G5_town`, `G6_1`, `G6_2`, `G6_5`, `G6_6_1`, `G6_6_2`, `G6_town` | added with level | owner's 1.0 log, poe2db |
| `G5_6` The Grand Arena | added, level 56 | poe2db; not entered on the owner's log |
| `G6_3` Doryani's, `G6_4` Tavakai's Dream | added **without a level** | poe2db says 61 for all three dreams, the owner's log shows 62 (G6_4) and 63 (G6_3): nothing settles it, so SOURCES open item |
| `G_Endgame_Town` | **not** added | not a campaign area; carried by `landsIn` (the validator rejects a campaign code there) |

**Route zones** (`route.json`): 18 Act 5 and 8 Act 6 zones in section 5's first-entry order,
`G5_6` after Plaza of Patrons (MrW and ExilePact2 order; the owner never entered it). The owner
entered the optional `G5_8_2` and `G5_4` last; they sit right after `G5_8_1` and `G5_10` instead
(game order, MrW), so optional zones do not close the act (controller's ruling, review round 1).

**Buffs** (`buffs.json`): ten added, `areas` as the controller's decision listed them.

| Buff | Verdict | Areas and detection |
|---|---|---|
| `life-cisterns` 5% increased maximum Life | added | `G5_3_1`; poe2db choice table, `verified: source`; no log line, no stand-in: unconfirmed once visited |
| `spirit-gemcrust` +40 to Spirit | added | `G5_8_2`; same |
| `points-thrax`, `weapon-set-thrax` | added | `G5_6`, `G5_town`: ExilePact2's run landed it in town; the owner never entered `G5_6` |
| `points-armando`, `weapon-set-armando` | added | `G5_4` = measured landing |
| `points-oriana`, `weapon-set-oriana` | added | `G6_5`, `G6_3`, `G6_6_1`, `G6_town`: the owner's pair came in `G6_3` after `G6_5`, `G6_6_1`; ExilePact2's in `G6_5`; the last two are unmeasured landings (late arrival) |
| `points-beast`, `weapon-set-beast` | added | `G6_6_2`, `landsIn: ["G_Endgame_Town"]`: measured landing, right after the story ends |

Totals: 12 passive and 12 weapon-set buffs of 2 over Acts 1-6, so 24 each. The real-data test
`validate-data.test.ts` checks it.

**Quests** (`quests.json`): poe2db's 11 Act 5 and 4 Act 6 quests, steps and zones from
ExilePact2 reduced to area-entry signals.

| Quest | Verdict | Detection |
|---|---|---|
| `pleasure-and-pain` | added | auto: points in `G5_4` (measured on both logs) |
| `dear-veronica` | added | partial: points in `G5_6` only; a points line in town cannot be told from another reward's (round 1 ruling) |
| `the-siege-of-oriath` | added | partial: ExilePact2 also marks it done on entering `G6_town`, which marks skipped quests done, so not used |
| `restoring-the-supply`, `the-blighted` | added | partial: reward lines not in the 1.0 log; ExilePact2's NPC-line done signals are not ours (no speaker is measured on our logs) |
| `infiltrating-oriath`, `pinned-down`, `a-call-to-arms-act5`, `eternal-servants`, `blood-beneath-the-tombs`, `the-rat-eater` | added | manual, window closes on `G6_town` |
| `saving-the-sekhema`, `-thaumaturge`, `-chieftain`, `the-edge-of-oblivion` | added | partial: area-entry steps only |
| `no-rest-for-the-blighted`, `plumbing-the-depths`, `trarthan-gladiator` | **not added** | ExilePact2 has them, poe2db's Act 5 list does not (SOURCES open item) |

**Not changed:** Act 7 (three optional Ritual quests, no buffs) and the Grand Expedition Boons
stay out of scope (section 2).

## 8. Replay after the rework (owner's 1.0 log, 2026-12-14)

`real-log.local.test.ts` with `EE2_QT_LOG`, counts only. 0 parser failures, every area code
known (no drift), 0 unassigned points, data version 1.0.0 = log version. Character #1
(level 64, Acts 1-6 played), per act collected / unconfirmed / missed (stand-ins fired):

| Act | Collected | Unconfirmed | Missed | Stand-ins |
|---|---|---|---|---|
| 1 | 6 | 1 | 0 | 2 |
| 2 | 4 | 4 | 0 | 0 |
| 3 | 6 | 3 | 0 | 2 |
| 4 | 10 | 5 | 0 | 3 |
| 5 | 2 | 2 | 2 | 0 |
| 6 | 4 | 0 | 0 | 0 |

Checked against what is known independently:
- Act 5 missed = the Thrax pair: the Grand Arena (`G5_6`) was never entered on this log.
- The owner's account page on poe.ninja (official API data) shows one missing quest
  reward, the Sisters of Garukhan's lightning resistance. The tracker shows it as
  unconfirmed: its zone was entered, and the log can't tell. That is the documented limit,
  not a wrong answer. No buff is shown collected that the character didn't get.
- The Act 5 Blighted Crypt spirit shows unconfirmed although it was taken (the
  `FRGemSkull3` achievement fired): achievements are per account, so they aren't used.

Character #2 is the stranger in `G5_town` (§5); the widget hides it.
