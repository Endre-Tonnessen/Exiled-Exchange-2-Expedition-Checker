# Stat-group presets for the price check — design

Working paper for [ROADMAP §23](../../ROADMAP.md#23-price-check-stat-group-presets).
Owner's decisions are marked with a date; everything else is a proposal.

## The problem

The price check searches the exact mods an item has. For some mods buyers accept
alternatives, so the search misses comparable items and the price is off:

- Gloves with fire and cold "Adds # to # damage to Attacks" compete with any mix of fire,
  cold, lightning and physical.
- A wand with "+3 to Level of all Fire Spell Skills" competes with "+3 to Level of all
  Spell Skills": a fire-spell build can use either. It does **not** compete with +3 cold
  spell levels (owner, 2026-12-16: skill levels are build-specific; only the specific mod
  and its broader versions are interchangeable).

## The presets (owner-approved, 2026-12-16)

**Only mods that magic and rare items can roll count** (owner, 2026-12-16): the price check
restricts every search to the item's own class, so a member that can't roll on that class
never matches. Membership comes from poe2db's per-class mod lists (normal + desecrated).

| # | Preset | Items | Trigger → members | Search |
|---|---|---|---|---|
| 1 | Spell levels | wand, staff | the item's Fire / Cold / Lightning / Chaos / Physical Spell level → that one, all Spell | any one, each ≥ item value |
| 2 | Flat attack damage | gloves, ring, quiver | Adds # to # fire / cold / lightning / physical damage to Attacks | weighted sum of averages |
| 3 | Extra damage as | wand, staff | Gain #% of Damage as Extra fire / cold / lightning | weighted sum |

**Every preset row starts switched off** (owner, 2026-12-15; #3 explicitly, 2026-12-16).

Ruled out by the class lists (2026-12-16):
- **Other skill levels.** Every class rolls only one kind outside wands and staves:
  Melee on gloves, maces, quarterstaves, talismans; Projectile on bows, crossbows,
  quivers; Minion on sceptres; Spell on foci. Spears and amulets roll several, but each is
  a different build (melee vs projectile; melee/minion/projectile/spell/trap), so there is
  no alternative a buyer would accept. "+all Skills", "+all Attack Skills" and
  "+Fire/Cold/Chaos Skills" (e.g. the unique Fireflower) never roll on magic or rare items.
- **An item with "+all Spell" levels** gets no group (owner, 2026-12-16): its buyers come
  from every element, so other all-spell items set its price.

**Spell-level ceilings** (poe2db, 2026-12-16): the specific element levels go one higher
than all Spell, wand +4 vs +3, staff +5 vs +4 (owner: that makes them the better endgame
roll). No special case needed: "each member ≥ item value" means a top-tier specific item
finds no all-spell match, as it should.
- **Chaos damage to attacks:** not rollable on gloves, rings or quivers.
- Martial weapons' local flat damage (the DPS filters cover it); "#% increased
  Fire/Cold/... Damage" on rings (build-specific, no broader version);
  resistances/attributes/life/mana/ES (trade's pseudo totals already do it).

## Facts that shape the design

**Mod families (poe2db item-class pages, fetched 2026-12-16).** Mods in one family exclude
each other on an item.
Classes checked: Wands, Staves, Foci, Sceptres, Amulets, Rings, Gloves (str, dex, int),
Quivers, Bows, Crossbows, Spears, One- and Two-Hand Maces, Quarterstaves, Talismans.
- Skill levels are one family (`IncreaseSocketedGemLevel`) on every class. So an item
  carries at most one, and "fire spell ≥ 2 **or** all spell ≥ 2" is exact: a `count`
  group, min 1, each member's min = the item's value. It works logged out.
- Flat attack damage and "Gain #% as Extra X" are one family **per element**, so they
  coexist and add up: a sum is the right comparison.

**Trade API (measured 2026-12-15, `/api/trade2`, league Conquerors of Wraeclast):**
- No pseudo stat exists for added damage (trade2 has 36 pseudos: resistances, attributes,
  life, mana, ES, movement speed, mod counts).
- "Adds # to #" filters compare the **average**: a fire filter of exactly 30 returned
  24-36; the weighted-sum "Sum" column matched hand-computed averages on five listings.
- **Logged out, `count` works and `weight`/`weight2` are refused** (400 "Query is too
  complex … Logging in will increase this limit"), even with one filter.
- **A switched-off weighted group (`"disabled": true`) is accepted logged out** and
  ignored. In the owner's signed-in browser the same link shows the group unchecked,
  ready to tick (owner, 2026-12-15).
- Element averages are comparable: top tier fire ~34, lightning ~34, cold ~28.5,
  physical ~21 (poe2db). Lightning's 1-71 spread doesn't skew a sum.

**Consequence:** no login in the app is needed. The Trade button builds its link locally
(`CheckedItem.vue`, `makeTradeLink`: `…/trade2/search/poe2/<league>?q=<request JSON>`), so
it can carry any group; the app's own search runs logged out.

| Search type | In the app's own search | In the Trade link |
|---|---|---|
| any one (count, min 1) | yes | yes, as set |
| weighted sum | never sent (would fail logged out) | always sent, `disabled` unless switched on in the app |

A sum row switched on in the app says "applies on the trade site".

## The preset file

Presets are data, so adding or changing one edits no code:
`renderer/src/web/price-check/filters/stat-presets.json` (proposed name).

```json
{ "id": "fire-spell-levels",
  "label": "Fire spell levels (or all spell / all skills)",
  "search": "any",
  "triggers": ["# to Level of all Fire Spell Skills"],
  "members": ["# to Level of all Fire Spell Skills", "# to Level of all Spell Skills"],
  "categories": ["Wand", "Staff"] }
```

- `search`: `"any"` (count, min 1, each member ≥ item value) or `"sum"` (weight group,
  min = the item's weighted total). Sum members take `{ "ref", "weight" }`, default 1.
- Members are **stat refs** (the `ref` text in `renderer/public/data/<lang>/stats.ndjson`),
  never trade ids: ids are resolved at runtime from upstream's data, so a data update
  needs no edit here.
- A row appears when the item has a trigger mod and its category is listed.
- A test resolves every ref against the current data, so a mod renamed in an upstream
  data update fails the test instead of silently dropping out.

Code touch points: building the rows (`filters/create-stat-filters.ts`, beside the pseudo
rules in `filters/pseudo/index.ts`) and emitting the groups (`trade/pathofexile-trade.ts`,
which already emits `count` groups; the `TradeRequest` type union needs `"weight"`). A new
file plus two hooks: one `LOCAL_DIVERGENCE.md` row.

**Later, maybe:** presets editable in Settings, merged over the file.

## Prior art and history

- **MrW Overlay** (MIT, [notes/prior-art/mrw-overlay-poe2.md](../prior-art/mrw-overlay-poe2.md))
  sums fire/cold/lightning attack damage as `weight2`, weight 1 each
  (`internal/overlay/pseudo.go`), pre-selected only when signed in, and records the same
  logged-out refusal (`internal/app/overlay_service.go`). Ideas reusable; code only with the
  notice kept, after the owner agrees.
- **Upstream removed its weighted sums** (resistances only) in `f3497619`, 2025-09-09,
  "fixes #654". Read upstream issue #654 before building, to know why.
- No other clone in `external/` uses weighted sums (survey 2026-12-15).

## Open

- Re-check the class lists on poe2db after a game patch (a new mod family or a new class
  can add a member).
- Whether level presets ("any", which work in the app's own search) should later default on.
- Read upstream issue #654.

## Release

Not released before the owner has played with it (owner, 2026-12-16).
