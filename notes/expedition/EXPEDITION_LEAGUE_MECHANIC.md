# Expedition / Runes of Aldur — how the mechanic works

Game knowledge, not code documentation, checked against patch 1.0 on 2026-12-27. The widget is
in [EXPEDITION_CHECK.md](./EXPEDITION_CHECK.md), how to play for profit in
[EXPEDITION_STRATEGY.md](./EXPEDITION_STRATEGY.md), and the evidence per claim in
[AUDIT.md](./AUDIT.md) (the `M-` and `R-` numbers below).

**Which source wins:** what the owner saw in play and what our captures measure, then game text
(poe2db, patch notes), then guides. **[P mm:ss]** is a time in Palsteron's
[1.0 video](https://www.youtube.com/watch?v=LWTuJyAirXg). The Gnejs site is a short player guide:
useful as a cross-check, wrong in places. Code comments cite §4 and §5.1, so keep the section
numbers.

## 1. Two different things are both called "runes" in PoE2

1. **Socketable runes** go into weapons and armour (Lesser, Normal, Greater, Perfect). Not
   what this project reads.
2. **Ezomyte Runeshapes** (Adaptive, Bond, Opulent, Oath, ... 34 in all) are the glyphs on
   Expedition Remnants. They come in blue, purple and gold. This doc is about these.

## 2. The core loop: Verisium Remnants

- **Place explosives, then detonate.** An ordinary Expedition has about 5, a Grand Expedition 15
  or more **[P 02:48]**. Each charge goes off once most of the last one's monsters are dead.
- **A Remnant has 2–10 slots, one already filled.** That one decides which recipes you can
  choose from. More slots are rarer and unlock rarer rewards (poe2db; our table's recipes have
  2–10 runes).
- **You choose a recipe, the monsters come, you get the reward.** Recipes are public:
  [poe2db.tw/Runeshape_Combinations](https://poe2db.tw/Runeshape_Combinations).
- **Waves = runes minus one.** The first wave carries the first two runes' modifiers, and each
  further rune, left to right, adds a wave and its modifier (our reading of poe2db's text, not
  counted in play, M-36). A 5-rune recipe then gives four waves. Raid Relay's guide agrees: ten
  slots, nine waves.
- **Remnant modifiers reach monsters *and* chests** dug up by the same explosive or any later
  one (poe2db).
- **Liquid Verisium** rerolls a Remnant while you plan, before you detonate. It doesn't keep the
  slot count and you can't undo it **[P 10:48]**, but it does follow the map's own modifiers
  **[P 31:20]**. Buy it on the currency exchange, or from Farrow for Verisium after the *Feeling
  Lucky?* notable (M-39).

## 3. The reward panel

Each row of the **Runeshape Combinations** panel pairs one reward with the strip of runes its
recipe uses. A strip shows every rune of the recipe, so up to 10. With few runes and a short
name they share a line; otherwise the row grows taller and the name drops below the strip.

## 4. Succession / "gilded" runes — the carry-forward mechanic

- **A gilded frame marks a rune that carries forward.** It affects the Remnant it is picked on
  **and** every later one in the chain (owner, from play, 2026-12-26). A plain rune affects only
  its own Remnant. So the last explosion has the most modifiers and can pay the most.
- **A row can have several gilded runes, and all of them carry forward.** The owner has seen it
  (2026-12-10), fixtures RS 1080p-1, 1440p-4 and 1440p-6 show it, the video says so
  **[P 10:11]**, and game text explains it: the *Double or Nothing* notable and an Expedition
  Tablet modifier each give a chance of an additional Runic Modifier. Guides that say one per
  Remnant are wrong. Tooling must handle a set.
- **A panel can also have none.** *Double or Nothing* has a "Will not add Runic Modifiers"
  option (poe2db; **[P 09:58]**), the usual choice on an easy setup. No gilding is then a
  correct reading, not a missed one.
- **The gilded slot is the same column on every row of a panel.** "Remnants now randomly choose
  which Rune slot will propagate" ([0.5.4 patch notes](https://www.pathofexile.com/forum/view-thread/3975218)).
  All our captures agree. A row too short to have that slot has no gilded rune there.
- **It is random per Remnant,** so no fixed "this reward's gilded rune is X" table can exist. It
  has to be read from each panel.
- **The same rune doesn't stack.** Picking one you already carry wastes the slot (R-8;
  **[P 17:20]**).
- **Order matters.** A rune that raises rewards belongs early, one your build struggles with
  late.
- **Oath is profitable but dangerous,** like most purple runes (owner, 2026-12-27; M-47,
  R-17). Game text says only that a monster may summon allies. "Immortal waves, no
  loot" is unconfirmed; Palsteron counts it among the good ones **[P 20:20]**.

## 5. Rune tiers: blue / purple / gold, and known effects

Gold is best, purple in the middle, blue the baseline. Purple mostly adds rewards *and* a lot of
difficulty, blue only difficulty **[P 08:53]**. The colour is the rune symbol's, checked against
poe2db's symbols; Opulent's is blue there and gold on the reward panel (§5.1). The effects are our
plain wording of poe2db's text, fetched 2026-12-29. Both come from
[`rune-texts.json`](../../renderer/public/data/expedition/rune-texts.json); the game's own text is in
[`runes.json`](../../renderer/public/data/expedition/runes.json). Bait has neither a colour nor a text
on poe2db.

| Colour | Rune | Effect | With a Power rune |
|---|---|---|---|
| Gold | Opulent | Monsters have a higher rarity. | Stronger, but by how much isn't listed. |
| Purple | Bond | More Rare monsters, with more modifiers. A slain Rare may pass one modifier on (25%). | Chance to pass a modifier on: 50%. |
| Purple | Death | Slain monsters may merge into stronger ones. | No difference listed. |
| Purple | Life | Monsters share their life and are 25% tougher. Regenerate life 80% slower. | 50% tougher. Regenerate life 60% slower. |
| Purple | Oath | May spawn a monster that spends its ward to summon allies. | No difference listed. |
| Purple | Power | Makes the other runes on the same Remnant stronger, and the reward better. | Doesn't apply: this is the Power rune. |
| Purple | Soul | A slain monster's soul passes to a packmate: 6% tougher, 2% more damage. | No difference listed. |
| Purple | Time | Slain monsters may come back at a higher rarity. | No difference listed. |
| Blue | Adaptive | Adapts to the element that hits hardest: 30% less damage from it. | Twice as strong. |
| Blue | Arcane | Extra energy shield, 30% of maximum life. A stunning nova when it breaks. | Energy shield: 60% of maximum life. |
| Blue | Bloodletting | Leeches life, and hits cause Corrupted Blood equal to 40% of the hit's damage. You can't leech from them. | Leeches more: 260% of physical attack damage, up from 190%. |
| Blue | Celestial | May explode on death with fire, cold or lightning. | No difference listed. |
| Blue | Cold | 10% extra cold damage. | 20% extra cold damage. |
| Blue | Cyclonic | Hits break your armour, wither you and may lower your resistances. | No difference listed. |
| Blue | Earth | The Remnant raises spires from the ground. | No difference listed. |
| Blue | Electrocuting | 10% extra lightning damage, which builds up electrocution. Leaves shocked ground. | 20% extra lightning damage. Electrocutes you faster. |
| Blue | Fire | 10% extra fire damage. | 20% extra fire damage. |
| Blue | Lightning | 10% extra lightning damage. | 20% extra lightning damage. |
| Blue | Momentum | 15% faster. Slowing them works half as well. | 30% faster, and can't be slowed below normal speed. |
| Blue | Moon | The Remnant calls down moon beams. | No difference listed. |
| Blue | Prismatic | +15% to elemental resistances. Any of their hits can ignite, chill and shock you. | +30% to elemental resistances, and 20% extra damage of a random element. |
| Blue | Protective | From time to time, gains a shield that blocks direct damage from outside it. | No difference listed. |
| Blue | Rage | Enrages from time to time. | No difference listed. |
| Blue | Rebirth | Slain monsters may come back to life. | No difference listed. |
| Blue | Sky | The Remnant creates elemental tornados. | No difference listed. |
| Blue | Stone | Armoured, with 100% increased stun threshold. Uses Earthly Prison. | 200% increased stun threshold, and twice the extra armour. |
| Blue | Tempest | 60% chance to avoid being shocked or chilled. Any of their hits can shock and chill you. | Can't be shocked or chilled at all. Shocks and chills you much more easily. |
| Blue | Tidal | The Remnant sends out tidal waves. | No difference listed. |
| Blue | Toxic | 35% chance to poison you, and all damage from their hits makes the poison stronger. May leave toxic bombs on death. | 70% chance to poison you. |
| Blue | Vision | Reflects curses. 20% chance to reflect shock and chill. | 60% chance to reflect shock and chill. |
| Blue | Volcanic | 15% extra fire damage. Any hit can ignite you. Leaves burning ground. | 30% extra fire damage. |
| Blue | Ward | Runic Ward worth 35% of maximum life. While it holds: +20% damage, +15% speed. | Ward 70%, damage +40%, speed +30%. |
| Blue | Wisdom | Monsters give +100% experience. | +200% experience. |
| None | Bait | No known effect. Only used for Krillson's Bay Key. | No known effect. |

### 5.1 Where the tier actually appears on screen — measured, 2026-09-17

*(Source: this repo's own fixtures. 11 real captures, 78 gradeable cells, measured
with a raw HSV dump rather than read off a guide. This supersedes the assumption
that the tier is a coloured **border**, which is what the detector and the fixture
schema were both built around.)*

**A rune cell carries three independent visual channels, not one.** Reading them
as one collapses them, which is exactly what went wrong.

| Channel | What it looks like | Varies with |
| --- | --- | --- |
| **Glyph ink** | The rune sigil itself, drawn in dark brown, purple, or gold | **The rune shape. Fixed.** |
| **Plate frame** | The thin square around the plate: plain dark brown, or blue with corner rivets | The panel. **Not** the rune. |
| **Succession cage** | A bright gilded frame with crown tabs, drawn *outside* the plate frame | The slot, per Remnant (§4) |

**The tier is the glyph ink.** Over all 11 captures, every rune identity has
exactly one ink colour — 23 identities, 78 observations, **zero conflicts** —
including seven identities that appear in two or three unrelated captures
(`life` in three, `oath` in two, `power`, `soul`, `vision`, `celestial`,
`adaptive`). And it agrees with the table §5 then had, which was compiled independently
from in-game tooltips, on **all eight of its entries that these captures contained**
(`Time` and `Sky` were in no fixture then), under this mapping:

| That table said | Ink measured | Runes |
| --- | --- | --- |
| Gold | gold ink | Opulent |
| Purple | purple ink | Oath, Bond |
| Blue | plain dark ink | Rage, Stone, Vision, Volcanic, Ward |

So **blue is the baseline tier and gets no special colouring at all** — a blue
rune is simply an uncoloured one. There is no blue ink: every "black" glyph
measures at hue 11–15, one single population, with no dark-blue subgroup hiding
in it. **Death, Life, Power and Soul** also measure as purple ink, which matches
their symbols on poe2db.

**The plate frame is not a tier.** `oath` is blue-framed in `Basic_test_1` and
plain-framed in both `full_live_images` and `opulent_rune_example` — same rune,
same glyph, different frame — so the frame cannot be a property of the rune. In
each capture **exactly one** rune identity carries the blue frame, and it appears
in every row of that panel. What it means is **not established**: candidates are
the runeshape you have selected or already placed, or a highlight-all-matching
hover. Distinguishing them needs one deliberate in-game observation, not more
pixels. It is independent of both other channels — `power` is blue-framed *and*
purple-inked, `stone` is blue-framed with plain ink, and `oath` in
`Basic_test_1` is blue-framed, purple-inked **and** caged, all three at once.

**Opulent has no gold frame.** This one mattered, because "opulent runes are
gold-tiered AND caged" was the stated justification for a detector fallback that
read a cage's gold as the rune's own tier. An HSV column scan across a caged
opulent cell reads, outside-in: cage gold (H 20–24, S 110–120, V 170–200), then a
dark brown frame (H 11–15, S 94–107, V 136–139), then parchment. That brown frame
is the same population as a caged `protective` cell's (H 10–11, S 123–144,
V 117–120) and a plain `bloodletting` cell's (H 11, S 122, V 117). Opulent's gold
is its cage and its *glyph*; its frame is the ordinary brown one.

**Consequence for tooling.** The tier is a static property of the rune shape, and
identity is already resolved in the renderer from the reward text
(`EXPEDITION_RUNE_TRACKING.md`). So the tier does not need to be read from pixels
**at all** — it can come from a lookup table keyed by rune id (`colour` in
`rune-texts.json` is one). The only
genuinely per-instance thing in a cell is the **cage**, which is randomised per
Remnant (§4) and must be read from the panel. `ROADMAP.md` item 8 has that entry.

## 6. The outer loop: Logbooks, Uncharted Waters, Island Rumours and Sagas

- **Getting there:** a quest from Act 4 leads to Plunder's Point and a first free Grand
  Expedition, then the Ruins of Kingsmarch on the atlas and the sea **[P 01:02–02:05]**.
- **Two kinds of sea map [P 02:23]:** ordinary ones, each with a guaranteed small Expedition,
  and **Grand Expeditions**, far larger, found only in ocean biomes opened with a logbook.
- **A Logbook opens one ocean biome.** It drops from Runic Monsters in ordinary maps, not in
  Grand Expeditions **[P 27:13]**.
- **Grand Expeditions carry modifiers**, up to three with *The Quest Continues* (poe2db):
  - every Remnant has at least 5, 6 or 7 slots;
  - one more Remnant with at least 7, 8 or 9 slots;
  - Remnants are lucky (rolled twice and the better kept **[P 31:13]**; poe2db's text: "rolled 1
    times, keeping the rarest outcome");
  - one Remnant contains a Power Rune;
  - 1–3 more Remnants; 25–50% more explosives, radius, placement range or Verisium.

  The Gnejs site also lists "at least 8 everywhere"; game data doesn't have it (M-23).
- **Island Rumours** hint at the islands in an unopened biome. You see them on the atlas by
  hovering or clicking that biome **[P 03:05, 04:12]**. They belong to the area, not the logbook.
  At most three show at once, so there may be more islands than rumours; fewer than three is the
  whole set. Moving an inventory item or toggling a Saga is reported to redraw them (M-2).
- **The game never says which rumours are good.** There are 20, one per island: the list is on
  [poe2db](https://poe2db.tw/us/Island_Rumours), the ratings in
  [ISLAND_RUMOURS.md](./ISLAND_RUMOURS.md). The best is *Fallen Stars* (Moor of Fallen Skies),
  where you choose your reward **[P 04:16]**.
- **Boss Sagas** (Olroth, Uhtred, Medved, Vorana): right-click to make one active, and the next
  Logbook guarantees that boss (poe2db item text).
- **Aldur's Saga** added the modifiers above to the next Logbook's Grand Expeditions. In 0.5.5 it
  dropped only in the Runes of Aldur league, which has ended. In 1.0 the modifiers appear by
  chance and the item is gone (owner, 2026-12-27; **[P 30:52]**). poe2db still has its page and
  recipe, with no trades (M-26).
- **Expedition Tablets**, per number used on one map (0.5.5 patch notes; 1.0's notes don't change
  it): 1 adds an Expedition; 2 add a Remnant and 35% more density; 3 add another Expedition;
  4 add another Remnant and another 35%.

**For OCR:** rumour lines are in a handwritten italic font. Whether Windows OCR reads it is
untested; see [ROADMAP §5](../../ROADMAP.md).

## Sources

- poe2db: [Expedition](https://poe2db.tw/us/Expedition), [Verisium Remnant](https://poe2db.tw/us/Verisium_Remnant),
  [Grand Expedition](https://poe2db.tw/us/Grand_Expedition), [Expedition Tablet](https://poe2db.tw/us/Expedition_Tablet),
  [Masters of the Atlas](https://poe2db.tw/us/Atlas_Masters), read 2026-12-27. Its Expedition
  page still says the league is off in Standard; that is out of date (M-27).
- Patch notes: [0.5.4](https://www.pathofexile.com/forum/view-thread/3975218),
  [0.5.5](https://www.pathofexile.com/forum/view-thread/4000864), and 1.0.0 to 1.0.1 through
  [a mirror](https://guidesofexile.com/poe2/patch-notes-1-0).
- Palsteron, [Ultimate PoE2 Expedition Guide for Patch 1.0](https://www.youtube.com/watch?v=LWTuJyAirXg).
- [Gnejs Expedition pages](https://poe.gnejs.app/poe2/expedition), compared in
  [poe-gnejs-expedition.md](../prior-art/poe-gnejs-expedition.md).
- §5: poe2db for effects and colours; RuneshapePriceChecker's rune catalog (MIT) for Time's first tier.
