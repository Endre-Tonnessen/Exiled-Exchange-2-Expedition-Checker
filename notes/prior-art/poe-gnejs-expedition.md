# Gnejs PoE Tools: Expedition pages
https://poe.gnejs.app/poe2/expedition · snapshot 2026-12-08 (`external/poe-gnejs-expedition/`, gitignored; `SNAPSHOT.md` there lists every URL)
License: none stated on the site. Owner decision 2026-12-10: the site's data is free to use however we like. Keep a source note with anything taken.
Stack: a website (server-rendered Next.js), not a code repo

Six pages: basics, logbook planner, rumours, sagas, rune proliferation, liquid verisium.
About 9 KB of text. The ratings are credited to community spreadsheets. The site cites
patch 0.5.4b, so its ratings may predate 0.5.5. The rune tier list is images, which
weren't downloaded.

The owner named this site the definitive Expedition source (ROADMAP §14). In practice
it's a short player guide, so it serves as a cross-check. Where it disagrees with a
fact measured in play, both are kept and the owner decides.

## In one paragraph

A community guide plus a rumour-tracking planner. Its value for us is the 20-rumour table
(name, island, mod, rating, with notes), the way rumours behave (per area, at most three
shown, re-rolled), the Saga rules and the Liquid Verisium rules. Comparing it with our
docs found real errors on our side: the rumour count and categories, two swapped rumour
labels, and how rumours relate to logbooks. It also carries one error that our staged data
shares: the "Somethin' fishy" / "Bleak and awful" pairing, which game text shows is swapped
(item 2). The claim-by-claim check is in `notes/expedition/AUDIT.md`.

## What the site teaches

### Rumours: how they behave
- A rumour hints at a special island. Rumours belong to the **area**, not the logbook.
  The game shows at most three, drawn at random from the area's fixed set.
- Moving any inventory item, or activating a Saga, redraws them. The union of rumours seen
  over the redraws is a lower bound on the area's special islands. Fewer than three
  shown means that is the whole set, so redrawing is pointless.
- One rumour can mean several copies of that island, so a confirmed count is a minimum.
- A logbook then reveals the islands.
- Ours: not covered. Our mechanic doc says each logbook carries up to three rumours. That
  changes ROADMAP §5, which needs roll counting rather than a fixed list (poe2pricer
  already counts rolls).

### Rumours: the table (as printed on the site)
GE = Grand Expedition.

| Rumour | Island | Mod | Rating | Site's note |
| --- | --- | --- | --- | --- |
| Unknown Ruins | Exhumed Ruins | Precursor Leylines | B | can spawn where another logbook can't be placed |
| Cold as ice | Frigid Bluffs | Old Expedition | A+ | |
| Nothing to drink | Stagnant Basin | Oil | A | |
| Endless Cliffs | Craggy Peninsula | Rarity / Rogue Exiles | A | |
| Sulphite! | Scorched Cay | Increased Rarity | A | |
| Something Fishy | Bleached Shoals | Gold | B+ | name swap confirmed by game text: "Somethin' fishy" is Barren Atoll, see list item 2 |
| Warm but risky | Grazed Prairie | Azmeri Spirits | D | fewer explosives |
| It's dry at least | Sloughed Gully | Monster effectiveness | D | layout can strand monsters out of reach |
| Wild Roaming Free | Lush Island | Exp / Beyond / Hoards | B | |
| Bleak and Awful | Barren Atoll | Strongbox | D | enemy bug said fixed in 0.5.4b; name swap confirmed by game text: "Bleak and awful" is Bleached Shoals |
| Fallen Stars | Moor (unique) | Runestone 8–10 | S+ | Visions of Paradise can replay it |
| Reflective Waters | Lake of Kalandra (unique) | Ring bases | A | |
| Almost Paradise | Untainted Paradise (unique) | Exp | C | |
| A good fellow | Moment of Zen (unique) | Seer | C | |
| All that Glitters | Castaway (unique) | Gold | A | |
| Crazed Chieftain | Jade Isles (boss, not an expedition) | boss can drop Rakiata's Flow | S+ | |
| Origin of the Fall | Obscure Island | Olroth | A | |
| Stardrinker | Secluded Temple | Uhtred | A | can drop the Depleted Mana Rune (Runeseeker's Call) |
| Last To Fall | Mournful Cliffside | Vorana | B | |
| End of the Circle | Sprawling Jungle | Medved | B | |

### Sagas
- **Boss Sagas** (Olroth, Uhtred, Medved, Vorana) are activated before a logbook and force
  that boss onto an island. They can be stacked. Since 0.5.4b they should replace regular
  islands before GEs, but stacking many in a GE-rich area can still lose GEs. *(community
  numbers, unverified: single source, audit M-20.)*
- **Aldur's Saga** adds one modifier to each GE in the area. The possible modifiers:
  - all remnants at least 5, 6, 7 (rare) or 8 (very rare) runes;
  - one remnant at least 7, 8 (rare) or 9 (very rare);
  - remnants lucky (the rune roll happens twice and the better is kept).

  It's a gamble worth using on areas with 4–5+ GEs; otherwise sell it. *(community
  numbers, unverified, audit M-24.)*
- **Visions of Paradise** replays a GE but clears its special mods, so it's mostly
  useless. Fallen Stars is the exception.
- Ours: partly in `EXPEDITION_STRATEGY.md`, which has measured profits the site lacks.
  Missing on our side: the 1× +8, 1× +9 and all +8 modifiers, the Depleted Mana Rune, the
  0.5.4b replacement rule and the Visions caveat.

### Rune proliferation
Some rune slots have a golden frame. That rune passes on to later explosions, so all
later monsters carry it. A good one early raises returns, so plan the chain around it.
The same rune doesn't stack. This matches our "gilded runes propagate" facts. The site's
wording doesn't settle how many gilded slots a row can have, so our observation of
several per row stands.

### Rune tier list
Best first: Opulent, Bond, Power, Time, Death, Rebirth. The explanations are images and
weren't captured.

### Liquid Verisium
- Bought from Farrow after taking the "Feeling Lucky?" expedition notable. While it's held
  in the inventory, it shows as an option on runestones.
- On a lone runestone in a normal map it randomises the result and starts the encounter.
- In an expedition it rerolls the shown reward before an explosive is spent, and the
  reroll is final.
- When to reroll:
  - Keep a good reward.
  - Keep a weak reward with a good proliferating rune, unless the run is late or the rune
    is already carried.
  - Reroll a weak reward with no useful rune near the path.
  - Under Aldur's "all at least N", rerolling far-off weak stones is safe.
  - A high rune count means more waves, which can outweigh the reward late in a chain.
- Ours: a reroll rule in `EXPEDITION_STRATEGY.md`, but it never names Liquid Verisium or
  says how to get it.

## Inconsistencies with our side

Each line gives: our location, the problem, the class, the confidence, the fix.
"Staged data" is `own/ocr-playground/rumours/data.json` (gitignored, in the owner's
playground repo).

**Status (2026-12-08):** the high-confidence items are corrected in this repo's docs:
3, 5 and 6 (docs only), 9, 10, 11, 16 and 18. The staged data for 5 and 6 is not yet
corrected. Everything else is open. The process for the open items is in
`notes/plans/session-prompts.md`. The 2026-12-10 audit re-checked these claims against
ranked sources: see `notes/expedition/AUDIT.md` (items 1 and 2 are confirmed there, rows
M-9 and M-10).

1. **Warm but risky / Wild Roaming Free labels swapped** in the staged data. It has "It's
   Warm" (alias Warm but risky) on Lush Island and "Wild, Roaming Free" on Grazed Prairie.
   `EXPEDITION_LEAGUE_MECHANIC.md:280`, `ROADMAP.md` §5 and
   [runeshape-price-checker.md](runeshape-price-checker.md) repeat it. The site and
   poe2pricer's game-text table both pair Warm but risky with Grazed Prairie.
   - Class: conflict, leaning our error; medium-high confidence.
   - Fix: swap the labels, drop the alias, fix the three mentions, confirm in game.
2. **Somethin' fishy / Bleak and awful.** The site and our staged data agree, but
   poe2db's rumour page and poe2pricer's game-text table (game files) say the names are
   swapped, and poe2pricer's author saw Barren Atoll in play (strongboxes, no gold):
   "Somethin' fishy" is Barren Atoll (strongboxes), and "Bleak and awful" is Bleached
   Shoals (gold). The mod, rating and notes belong to the island. The site and the staged
   data share one origin, so they count as one source (ledger row M-10).
   - Class: conflict, resolved by game text; high confidence.
   - Fix: swap names, not islands. An in-game look at Barren Atoll is optional.
3. **ROADMAP §14 wording** treated the site's pairing as a confirmation.
   - Class: our error; high confidence.
   - Fixed in the same change as this note.
4. **Ratings differ.** Ours rates Barren Atoll B; the site says D, but its D rests on a bug
   said fixed. Ours rates Bleached Shoals B; the site says B+.
   - Class: opinion; medium confidence.
   - Fix: record the site rating and note; the owner decides.
5. **Fallen Stars** is filed as standard with mod "Runestones" in the staged data.
   - Class: our error; high confidence.
   - Fix: category unique, mod "Runestone 8–10". The standard set is 10, not 11.
6. **Crazed Chieftain missing.** The staged data, `EXPEDITION_LEAGUE_MECHANIC.md:298` and
   ROADMAP §5 count 19 rumours.
   - Class: missing on our side; high confidence.
   - Fix: add it as a boss rumour, making 20.
7. **Rune order.** Our `rune-ratings.json` rates Bond "neutral" and leaves Power, Time,
   Death and Rebirth unrated. Its `_suggestedLadder` and `EXPEDITION_STRATEGY.md:119`
   order the runes differently from the site's list.
   - Class: opinion, needs owner; medium confidence.
   - Fix: consider rating Bond, Power, Time, Death and Rebirth as good, citing the site.
   - **Decided (owner 2026-12-10):** all five rated good, citing the site's top list;
     Opulent first, the rest an unordered group.
8. **Oath** is "trap" in `rune-ratings.json` and the mechanic doc §4, but "genuinely
   strong" in `EXPEDITION_STRATEGY.md:121`. The site's top six omits it.
   - Class: our internal contradiction; medium confidence.
   - Fix: the owner decides, and both docs say the same.
   - **Decided (owner 2026-12-10):** disputed; recorded everywhere as dangerous but
     potentially high loot value, rated neutral. Game text only says a monster summons
     allies; "immortal waves, no loot" is unconfirmed.
9. **"Each logbook carries up to three rumours"** (`EXPEDITION_LEAGUE_MECHANIC.md:277`).
   - Class: our error; high confidence.
   - Fix: rumours belong to the area, at most three shown, redrawn as described above.
10. **"Saga on waters with three good rumours"** (`EXPEDITION_LEAGUE_MECHANIC.md:289`).
    Only three are ever shown.
    - Class: our error; medium-high confidence.
    - Fix: "areas with 4+ GEs", as `EXPEDITION_STRATEGY.md:86` already says.
11. **Aldur's Saga effect** is vague in `EXPEDITION_LEAGUE_MECHANIC.md:287-289`, and
    `EXPEDITION_STRATEGY.md`'s modifier table lacks all +8, 1× +8 and 1× +9 (rare, so
    plausibly unseen).
    - Class: our error; high confidence.
    - Fix: list the modifiers above.
12. **Boss Sagas "on an unexplored area"** (`EXPEDITION_LEAGUE_MECHANIC.md:285`). They're
    used before the logbook and stack, with a GE-loss risk.
    - Class: our error, minor; medium confidence.
13. **Moment of Zen mod.** The mechanic doc (:302) says travelling merchant; the staged
    data and the site say Seer.
    - Class: conflict; low confidence.
    - Fix: check poe2db or in game.
14. **"Two poe2db islands we lack"** (`EXPEDITION_LEAGUE_MECHANIC.md:306`, ROADMAP §5).
    Jade Isles is Crazed Chieftain's island (item 6). "The Fractured Lake" is probably
    Reflective Waters' island under another name.
    - Class: probably our error; low-medium confidence.
15. **Names and spelling.**
    - Site typos we should not copy: Praire, effectivenss, Medhed. The sagas page also
      says "Strange Jungle" where the rumours page says Sprawling Jungle.
    - Ours: "Almost paradise" should be capitalised; "Wild, Roaming Free" has a comma that
      the site and poe2pricer's table don't.
    - Check in game: "Last To Fall" (poe2pricer has "The last to fall…") and "Moor" versus
      "Moor of Fallen Skies".
    - Terms: our "propagate / gilded" is the site's "proliferate / golden frame".
16. **"Opulent alone is worth stacking"** (`EXPEDITION_RUNE_TRACKING.md:99`). The same
    rune doesn't stack.
    - Class: our error, trivial.
    - Fix: "worth prioritising".
17. **Gilded runes per row.** No conflict: the site's wording doesn't settle it, so our
    in-play observation stands.
18. **"34-rune catalog"** (`EXPEDITION_RUNE_TRACKING.md:101`). `rune-combinations.json`
    has 33.
    - Class: our error, minor, not from the site.

Not verified in game or against poe2db: items 1, 2, 13 and 14. Items 1 and 2 rest on
poe2pricer's built-in game-text table and its author's play, read as data. The site and
our staged file may share an upstream sheet.
