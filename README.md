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
| [Rune detection](#rune-detection-experimental) (experimental) | Names each row's runes and flags the good and dangerous ones. |
| [Campaign quest tracker](#campaign-quest-tracker) | Tracks each character's permanent campaign buffs from the game log: collected, missed, and where to get the rest. Incomplete by necessity: since 1.0 the log confirms only some buffs. |
| [Smaller changes](#smaller-changes) | Drag widgets by their background; better trade matching for some mods and magic tablets. |

## Expedition price check

OCRs the reward rows of the Expedition "Runeshape Combinations" panel and shows a live
poe.ninja price beside each one. Only the price shows by default; the reward's name is
optional (**With name** in the settings). Prices are coloured by rank among the rows on
screen: highest green, lowest red, the rest yellow.

| | |
| --- | --- |
| ![Expedition Price Check example 1](./docs/reference-images/ExpeditionPriceCheck1.png) | ![Expedition Price Check example 2](./docs/reference-images/ExpeditionPriceCheck2.png) |

**Setup and settings:** [Expedition price check guide](./guides/expedition-price-check.md).
Adding the widget opens its settings, where you place the capture region.

## Rune detection (experimental)

Names the runes that stay with you for the rest of the explosion chain, and warns about
good or dangerous ones. Off by default: pick what to show under **Rune tracking** in the
Expedition widget's settings.

> **Fiddly:** for best results,
> [fit the green box tightly around the rewards](./guides/expedition-price-check.md#setup).

| Gold-framed runes | Every rune |
| --- | --- |
| <img src="./docs/reference-images/ExpeditionRunesThatStay.webp" width="314" alt="Three reward rows: beside each price, only the runes in gold frames are named"> | <img src="./docs/reference-images/ExpeditionRunesEvery.webp" width="477" alt="The same rows with every rune named, in the order the game shows them"> |

Underlined runes are in a gold frame and stay. **Green** ones pay well, **filled green** ones are
worth taking a lower price for, and a **red outline with `!`** means dangerous.

What is dangerous depends on your character, so you can
[rate every rune yourself](./guides/expedition-price-check.md#rating-runes), keep presets and
share them as `#RateMyRunes` text.

**All markers:** [Rune markers](./guides/expedition-price-check.md#rune-markers).

## Campaign quest tracker

Shows, per character, which permanent campaign buffs (resistances, spirit, passive
points, life, charm slots) you collected, which you missed, and where to get the rest.

**It cannot be complete.** Since 1.0 the game log confirms only passive points and a few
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

