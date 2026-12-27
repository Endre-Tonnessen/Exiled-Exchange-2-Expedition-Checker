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
(M-10). The claim-by-claim check is in `notes/expedition/AUDIT.md`.

## What the site teaches

### Rumours: how they behave
- A rumour hints at a special island. Rumours belong to the **area**, not the logbook.
  The game shows at most three, drawn at random from the area's fixed set.
- Moving any inventory item, or activating a Saga, redraws them. The union of rumours seen
  over the redraws is a lower bound on the area's special islands. Fewer than three
  shown means that is the whole set, so redrawing is pointless.
- One rumour can mean several copies of that island, so a confirmed count is a minimum.
- A logbook then reveals the islands.
- For ROADMAP §5 this means counting rolls, as poe2pricer does, not reading a fixed list.

### Rumours: the table (as printed on the site)
GE = Grand Expedition.

| Rumour | Island | Mod | Rating | Site's note |
| --- | --- | --- | --- | --- |
| Unknown Ruins | Exhumed Ruins | Precursor Leylines | B | can spawn where another logbook can't be placed |
| Cold as ice | Frigid Bluffs | Old Expedition | A+ | |
| Nothing to drink | Stagnant Basin | Oil | A | |
| Endless Cliffs | Craggy Peninsula | Rarity / Rogue Exiles | A | |
| Sulphite! | Scorched Cay | Increased Rarity | A | |
| Something Fishy | Bleached Shoals | Gold | B+ | name swap confirmed by game text: "Somethin' fishy" is Barren Atoll (M-10) |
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
- Since 1.0 Aldur's Saga looks removed and its modifiers appear by chance (audit M-26).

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

## Inconsistencies with our side

The 2026-12-08 comparison listed 18. All are settled except the two below; the evidence is in
[AUDIT.md](../expedition/AUDIT.md) and the full list is in git before 2026-12-27. Two of the
errors were the site's: it swaps the names "Somethin' fishy" and "Bleak and awful" (M-10), and
its "all remnants at least 8" isn't in game data (M-23).

1. **Staged rumour data** (`own/ocr-playground/rumours/data.json`, the owner's separate repo)
   still has two swapped name pairs, lacks Crazed Chieftain and files Fallen Stars as standard.
   Ask the owner before fixing it.
2. **Ratings differ** for Barren Atoll (ours B, the site D, resting on a bug said fixed) and
   Bleached Shoals (ours B, the site B+). Opinion; the owner decides.

Don't copy the site's typos: Praire, effectivenss, Medhed, "Strange Jungle".
