# Expedition claim ledger

The evidence behind the game facts in the Expedition docs, and what only play can settle.
First audit 2026-12-10 (82 rows); re-checked against patch 1.0 on 2026-12-27 and shortened: the
full original rows are in git before that date. IDs never change, because other docs cite them.

**Sources, strongest first:** the owner's play and our captures; game text (poe2db, patch notes,
poe2pricer's `RumourTexts.cs`); then community. **These count as one source:** Jestra's sheet,
the Gnejs site's rumour ratings (it credits the sheet) and our staged rumour data. Palsteron
links the sheet too, so the two agreeing is not two sources.

**Short names:** P = Palsteron's 1.0 video with [mm:ss]; J = Jestra's sheet; GNJ = Gnejs site;
CX = CraftyXII's sheet, July 2026.

## Changed by the 1.0 audit (2026-12-27)

| id | Was | Now | Evidence |
|---|---|---|---|
| M-36 | One rune = one wave | **Most likely runes minus one:** "each Inscription after the first adds an additional wave", and the first wave carries the first two. A guide agrees: ten slots, nine waves. Not counted in play | poe2db Verisium Remnant; Raid Relay |
| M-33 | Three tablet mods not found | **They exist.** The first audit read the wrong page. The random-modifier one is now 1, not 1–2 | poe2db Expedition Tablet mod pool |
| M-34 | Expedition tablet mods all suffixes: unsourced | **Confirmed.** Generic mods are mixed; "1 additional random Modifiers" is a suffix too | same |
| M-23 | Aldur's modifier list disputed | All 5/6/7, one 7/8/9, lucky and a Power Rune remnant are in game data. "All 8" is GNJ only | poe2db Expedition, map mods |
| M-26 | Aldur's Saga only in Runes of Aldur | **Gone in 1.0** (owner, 2026-12-27); its modifiers appear by chance | P [30:52]; poe2db and the price feed show trades for the four boss Sagas only. poe2db still has the page and recipe |
| M-4 | Where the rumour panel appears | On the atlas, hovering or clicking an unopened biome | P [03:05], [04:12]; poe2pricer; GNJ |
| M-14 | Moment of Zen: merchant or Seer? | Both: an atlas node calls the vendor "the Nameless Seer" | poe2db atlas tree, *Greater Gifts* |
| M-17 | Rumour spelling | Use poe2db's; it is game text | poe2db Island Rumours |
| M-39 | Reroll timing and finality from one source | Rerolled while planning, can't be undone, slot count not kept | P [10:48]; GNJ |
| R-6 | Several gilded runes: play only | Also in game text and the video. A panel can have none, too | *Double or Nothing*, P [09:58–10:18] |
| R-11 | Bond with Power: fewer Rares? | No. Same text with and without Power: more Rares, more modifiers | poe2db Verisium Remnant |
| R-12 | Time's purple from one source | Second source | P [15:06] |
| — | Jestra's Jado tip taken as 1.0 | **Partly outdated:** Eastern Knowledge was removed in 1.0.0 | 1.0.0 patch notes (mirror), poe2db |
| — | Opulent pays nothing on its own Remnant (mechanic doc §5) | **Wrong**, and the same doc's §4 said so | owner's play, 2026-12-26 |

## Open conflicts

| id | Conflict | Sides |
|---|---|---|
| N-1 | Do monster rarity and effectiveness pay in Grand Expeditions? | Yes: P [12:24], J. No: CX, before 0.5.5. Game text: *Gaining Traction* and Opulent raise remnant monsters' rarity. See [the strategy doc](./EXPEDITION_STRATEGY.md#open-do-monster-rarity-and-effectiveness-pay-in-10). Owner 2026-12-27: likely yes, needs data |
| N-5 | Fallen Stars' reward range | P: "rune one to eight" [04:22]. GNJ: Runestone 8–10 (M-12) |
| M-42, R-16 | Wisdom and Opulent cancel each other | July thread only; no 1.0 source mentions it |

## Owner decisions (2026-12-10 unless dated)

- **Community numbers stay only where labelled "unverified"** (2026-12-27: cut to the few in the
  strategy doc). The rows: M-20 boss Sagas stack; M-24 use Aldur's Saga on 4+ Grand Expeditions;
  M-35 where 8–10 slots appear; M-43 Fallen Stars replayed with Visions of Paradise gives two
  Aldur's Sagas; M-44 profit per map modifier; M-45 waystone % and rune counts; M-46 about 4 maps
  per Saga, Aldur's Legacy 1 in 147 maps.
- **M-28 (0.5.5 and Forbidden Rites dates):** keep the 0.5.5 parts of the strategy doc. **Replaced 2026-12-27:** cut for 1.0.
- **M-47, R-17 (2026-12-27):** Oath is profitable but dangerous, like most purple runes. The
  widget shows it as good, with a red outline and `!`; only Oath gets that mark (owner).
- **N-2 (2026-12-27):** item rarity on gear depends on the character, so the tool ignores it. Some
  is worth having; how much is disputed.
- **N-4 (2026-12-27):** only Irradiated tablets work in Grand Expeditions. Unique ones unknown.
- **R-6:** several gilded runes per row is confirmed from play and outranks guides.
- **R-11:** `bond.why` follows poe2db's text.
- **R-18, R-19, N-3 (2026-12-27):** Opulent and Power on top, as Palsteron rates Power best [20:02];
  then Bond, Time, Death, Rebirth, Oath and Soul as an unordered good group.
- **R-21, R-22, R-27 (2026-12-27):** Soul is "good": the 1.0 guides rate it worth taking. Life
  ("poor loot reports") and Wisdom stay "poor". All community opinion; nobody published loot numbers.
  **2026-12-29:** Life and Wisdom are now Neutral, Bloodletting and Toxic Poor (owner).
- **X-3:** GNJ's data is free to use.

## Settled rows

| id | Claim | Verdict |
|---|---|---|
| X-1 | RuneshapePriceChecker's licence is MIT | confirmed |
| X-2 | `rune-combinations.json` came from that tool; since 2026-12-10 we scrape it ourselves | corrected |
| M-1 | Rumours belong to an area; at most 3 shown | confirmed |
| M-5 | A logbook opens an ocean biome | confirmed |
| M-6, M-7 | There are 20 rumours; the 10/5/5 split is a community label | confirmed |
| M-9, M-10, M-11 | Two pairs of rumour names are swapped in our staged data and the sheet: Warm but risky = Grazed Prairie, Wild roaming free = Lush Isle; Somethin' fishy = Barren Atoll, Bleak and awful = Bleached Shoals | confirmed |
| M-13 | Fallen Stars is a unique map | GNJ and P [04:16] |
| M-15, M-16 | Reflective waters = The Fractured Lake; Crazed Chieftain = The Jade Isles | confirmed |
| M-19, M-21, M-22 | A Saga is made active and applies to the next Logbook; four boss Sagas | confirmed |
| M-20 | Boss Sagas stack | GNJ only |
| M-25 | Sagas are Expedition rewards | confirmed |
| M-27 | Expedition is core since 0.5.5, from Act 4; poe2db's page is out of date on this | confirmed |
| M-29 | 0.5.0 (2026-05-29) reworked the system | confirmed |
| M-30, M-31 | Tablet count bonuses at 1, 2, 3 and 4 | confirmed (0.5.5 notes) |
| M-32 | Expedition tablet mod ranges | confirmed |
| M-35 | 2–10 slots | confirmed (poe2db); where 8–10 appear is unsourced |
| M-37, M-38 | Recipes are public; the panel lists several | confirmed |
| M-40 | Vendors: Dannig, Gwennen, Rog, Tujen | confirmed |
| M-41 | Explosives wait for most monsters to die | confirmed |
| M-48 to M-51 | Bookkeeping about our own docs | fixed |
| R-1, R-2, R-3 | Recipe table complete, correct and in panel order | confirmed; refreshed 2026-12-26 (324) |
| R-4, R-28 | 34 runeshapes; Bait only in Krillson's Bay Key | confirmed |
| R-5 | A gilded rune reaches every later Remnant, monsters and chests alike | confirmed |
| R-7 | Gilding belongs to a slot, not a rune or recipe | confirmed |
| R-8, R-9 | The same rune doesn't stack | confirmed; also P [17:20] |
| R-10 | Effect texts | confirmed |
| R-13, R-15, R-23 | Tier is the glyph's ink colour, fixed per rune, not the frame | measured |
| R-14 | Other tools' "rare" flag is not the purple tier | confirmed |
| R-20 | Opulent is the most valuable | opinion; see N-3 |
| R-25 | Recipe-table identity beats pixels, 37/52 to 3/52 | in ROADMAP §18 |
| R-26 | Gilding detection misses rather than invents | measured; figures in `main/specs/fixtures/README.md` |

## In-game checks

Ordered by how much the answer changes.

**Money**

1. **N-1, rarity and effectiveness.** Run 10 Grand Expeditions with effectiveness and rarity
   (Grass, tablets) and 10 without, on the same waystone tier. Note each map's modifier, and
   count ground drops and picked rewards separately. Ten each shows only a big difference.
2. **N-4, unique tablets.** Do any work in a Grand Expedition?
3. **R-21, Life and Soul.** Both are purple. We rate Soul good, on guides alone, and Life Neutral (owner). Does that hold?
4. **N-5, Fallen Stars.** Which slot counts can you choose from?
5. **M-42, Wisdom and Opulent.** Carry one, then the other, and read the modifiers on a later
   Remnant. Repeat in the other order.
6. **R-17, Oath.** Do the summoned allies drop loot, and can you kill them?

**The tool**

7. **Panel with no gilding** (*Double or Nothing* set to "Will not add"): screenshot it, and see
   what the widget shows (FINDINGS R67).
8. **M-18, rumour font.** One screenshot of the rumour panel, run through the OCR bridge. This
   decides ROADMAP §5.
9. **R-15, blue frame.** Hover and select rows; which rune does the blue frame follow?
10. **R-6.** An own capture with two or more gilded slots.
11. **Other client languages:** do runes show `?` while gilding is still found?

**Small facts**

12. **M-2.** Do the shown rumours change when you move an item (GNJ only) or toggle a Saga (GNJ,
    and J: the set stays, the shown ones rotate)?
13. **M-3.** Can one rumour stand for several copies of its island?
14. **M-8.** Can The Jade Isles' boss drop Rakiata's Flow?
15. **M-12.** Is Frigid Bluffs (*Cold as ice*) an "Old Expedition"? poe2db puts Vaal Relics there.
16. **R-12.** Capture a Time rune: is its ink purple?
17. **M-36.** How many waves does a 5-rune recipe give? Four, if we read the text right.
18. **R-24.** Which patch notes say "Added a highlight to the Rune that will be propagated"?

**No longer needed:** M-4, M-10, M-13, M-14, M-17, M-23, M-33, M-34, M-39, R-11.
