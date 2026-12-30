<h1 align="center">
  <img src="./renderer/public/images/jeweler.png" alt="Perfect Jewelers Orb">
  Exiled Exchange 2: Expedition Checker
</h1>

<div align="center">

![Unofficial private fork](https://img.shields.io/badge/unofficial-private%20fork-orange)
[![Latest release](https://img.shields.io/github/v/release/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker?display_name=tag)](https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/releases/latest)
[![Upstream](https://img.shields.io/github/v/release/Kvan7/Exiled-Exchange-2?label=upstream)](https://github.com/Kvan7/Exiled-Exchange-2/releases/latest)
![Downloads](https://img.shields.io/github/downloads/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/total)

Reads the rewards on the Expedition panel from the screen and shows a price beside each one.

<div align="left">

A personal fork of [Kvan7/Exiled-Exchange-2](https://github.com/Kvan7/Exiled-Exchange-2),
the Path of Exile 2 price-check overlay. It adds and combines a number of
community PoE2 tools into one tool for my own use.

</div>

<img src="./docs/reference-images/ExpeditionGildedRunes.webp" width="780" alt="The Expedition reward panel with a price beside every row, and the runes in gold frames named after it">

<br>

[Download the latest release](https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/releases/latest) · Windows, English game client

</div>


## Added Features

| Feature | What it does |
| --- | --- |
| [Expedition price check](#expedition-price-check) | Prices every row of the Expedition reward panel, on a hotkey. |
| [Rune tracking](#rune-tracking-experimental) (experimental) | Names each row's runes and marks them as good or bad [for your character](#rate-runes-for-your-character). |
| [Campaign quest tracker](#campaign-quest-tracker) | Tracks each character's permanent campaign buffs from the game log: collected, missed, and where to get the rest. Incomplete by necessity: since 1.0 the log confirms only some buffs. |
| [Smaller changes](#smaller-changes) | Drag widgets by their background; better trade matching for some mods and magic tablets. |

## Expedition price check

Press a hotkey with the reward panel open, and rewards get their live
[poe.ninja](https://poe.ninja) price: the best in green, the worst in red, the rest
in yellow.

| Prices only | With name |
| --- | --- |
| ![A list of rewards from 3.5 exalted to 1.6 divine, the best price in green and the worst in red](./docs/reference-images/ExpeditionPriceRange.webp) | ![Two rewards, 1 divine and 8.8 exalted, each price followed by the reward's name](./docs/reference-images/ExpeditionPriceNames.webp) |

**Setup and settings:** [Expedition price check guide](./guides/expedition-price-check.md).
Adding the widget opens its settings, where you place the green box over the rewards.

## Rune tracking (experimental)

Runes in gold frames affect the current and all upcoming Remnants in the explosion chain. The overlay names them
beside the price, or names every rune if you prefer. Off by default: turn it on under
**Rune tracking** in the Expedition widget's settings, and
[fit the green box tightly around the rewards](./guides/expedition-price-check.md#setup).

<div align="center">

| Gold-framed runes | Every rune |
| --- | --- |
| <img src="./docs/reference-images/ExpeditionRunesThatStay.webp" width="314" alt="Three reward rows: beside each price, only the runes in gold frames are named"> | <img src="./docs/reference-images/ExpeditionRunesEvery.webp" width="477" alt="The same rows with every rune named, in the order the game shows them"> |

</div>

### Rate runes for your character

**The best price can be the wrong pick.** Below, Uhtred's Saga is worth the most, but it comes with
Vision, which reflects ailments you inflict (shock and chill). Annoying for any Cast on Ailment build since you get hit and slowed by your own chill effect... Other builds may not care.

![Uhtred's Saga at 1.6 divine, the best price, with its gold-framed Vision marked in red; a box says what Vision does and that it is rated Avoid](./docs/reference-images/ExpeditionRuneAvoid.webp)

Customize the rune labels for your own build:

- **Drag it** to Great, Good, Risky, Poor, Avoid or Neutral, and the overlay marks it that way.
- **Point at a rune**, in the settings or in the overlay, to see what each rune does.
- **Keep a profile per character.** Different builds have different needs, swap between profiles as needed. 

Default ratings come with the app as a starting point, but are completely subjective.

<p align="center">
  <img src="./docs/reference-images/ExpeditionRuneRatings.webp" width="700" alt="The Rune ratings tab: every rune in one of six rows from Great to Neutral, and a box that explains Tempest">
</p>

**Share your ratings** as text, in a chat or anywhere else. This is the preset above; copy it and
press **Import** to try it:

```
#RateMyRunes v1: Cast on Ailment
Great: opulent, power
Good: bond, death, rebirth, soul, time
Risky: oath
Poor: bloodletting, toxic
Avoid: tempest, vision
```

**More:** [rating runes and presets](./guides/expedition-price-check.md#rating-runes),
[what each marker means](./guides/expedition-price-check.md#rune-markers).

## Campaign quest tracker

Shows, per character, some permanent campaign buffs (resistances, spirit, passive
points, life, charm slots) you collected, which you missed, and where to get the rest.

**Incomplete feature.** Since 1.0 the game log confirms only passive points and a few
buffs; the rest are assumed taken and marked `?`. For the full record, link your account
on [poe.ninja](https://poe.ninja) and open your character's page.

<p align="center">
  <img src="./docs/reference-images/QuestTrackerMissed.png" alt="Quest tracker with a missed buff">
  <img src="./docs/reference-images/QuestTrackerClean.png" alt="Quest tracker with nothing missed">
</p>

- **One screen, opened with the overlay:** what you missed and where to go back for it,
  the next buff on your way, then every buff by act.
- **Done buffs fade out** in green, so what is left stands out. A `?` marks a buff
  assumed taken; click any buff to correct it.
- **Per character:** follows whoever is playing, or pick one from the header.

**Setup and settings:** [Quest tracker guide](./guides/quest-tracker.md).

## Smaller changes

- **Drag widgets by their background.** Press on an empty part of a widget and drag it,
  like a window. The **Move** button is no longer needed for that.
- **Mods with a `+` mid-line match on trade.** Some mods, including two Expedition tablet
  suffixes, were read as "Not recognized modifier".
- **Magic tablets can be narrowed to magic-only.** A price check on a magic tablet offers
  a chip that excludes rares from the search.

## What upstream already does

The rest of the application is the standard Exiled Exchange 2.

| Gem                                                | Rare                                                 | Unique                                                   | Currency                                                     |
| -------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------ |
| ![Gem Check](./docs/reference-images/GemCheck.png) | ![Rare Check](./docs/reference-images/RareCheck.png) | ![Unique Check](./docs/reference-images/UniqueCheck.png) | ![Currency Check](./docs/reference-images/CurrencyCheck.png) |

Upstream's FAQ: <https://kvan7.github.io/Exiled-Exchange-2/faq>

## Scope and known limitations

- **Not the official project.** Official releases are at
  <https://kvan7.github.io/Exiled-Exchange-2/download> and
  <https://github.com/Kvan7/Exiled-Exchange-2/releases>; other sources may be
  malicious.
- **The fork's features need an English client.** The Expedition features are also
  Windows-only. Each guide lists its own limits:
  [Expedition](./guides/expedition-price-check.md#limitations),
  [quest tracker](./guides/quest-tracker.md#limitations).

## Development

[DEVELOPING.md](./DEVELOPING.md) covers installing, running the app from source, the
tests, formatting and builds. [RELEASING.md](./RELEASING.md) covers releases.

Each widget's guide in [`guides/`](./guides/) links to its design notes.
[LOCAL_DIVERGENCE.md](./LOCAL_DIVERGENCE.md) lists every change this fork makes to
upstream's files; read it before merging upstream in.

## Acknowledgments

- [awakened-poe-trade](https://github.com/SnosMe/awakened-poe-trade)
- [libuiohook](https://github.com/kwhat/libuiohook)
- [RePoE](https://github.com/brather1ng/RePoE)
- [poeprices.info](https://www.poeprices.info/)
- [poe.ninja](https://poe.ninja/)
- [poe2db](https://poe2db.tw/us/)
- [ExilePact2](https://github.com/S-Borkowski/ExilePact2),
  [ExileCompass](https://github.com/juddisjudd/exilecompass) and
  [XileHUD](https://github.com/XileHUD/poe_overlay)

