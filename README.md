# ![Perfect Jewelers Orb](./renderer/public/images/jeweler.png) Exiled Exchange 2 (personal fork)

![Unofficial private fork](https://img.shields.io/badge/unofficial-private%20fork-orange)
[![Latest release](https://img.shields.io/github/v/release/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker?display_name=tag)](https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/releases/latest)
[![Upstream](https://img.shields.io/github/v/release/Kvan7/Exiled-Exchange-2?label=upstream)](https://github.com/Kvan7/Exiled-Exchange-2/releases/latest)
![Unreleased on main](https://img.shields.io/github/commits-since/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/latest/main)
![Downloads](https://img.shields.io/github/downloads/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/total)
[![Release build](https://img.shields.io/github/actions/workflow/status/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/release.yml?label=release%20build)](https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/actions/workflows/release.yml)
[![CI](https://img.shields.io/github/actions/workflow/status/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/ci.yml?event=pull_request&label=CI)](https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/actions/workflows/ci.yml)

**A personal fork of [Kvan7/Exiled-Exchange-2](https://github.com/Kvan7/Exiled-Exchange-2),
the Path of Exile 2 price-check overlay.** It adds and combines a number of
community PoE2 tools into one tool for my own use.

## Added Features

| Feature | What it does |
| --- | --- |
| [Expedition price check](#expedition-price-check) | Prices every row of the Expedition reward panel, on a hotkey. |
| [Rune detection](#rune-detection-experimental) (experimental) | Names each row's runes and flags the good and dangerous ones. |
| [Campaign quest tracker](#campaign-quest-tracker) | Tracks each character's permanent campaign buffs from the game log: collected, missed, and where to get the rest. Incomplete by necessity: since 1.0 the log confirms only some buffs. |
| [Smaller changes](#smaller-changes) | Drag widgets by their background; better trade matching for some mods and magic tablets. |

## Expedition price check

OCRs the reward rows of the Expedition "Runeshape Combinations" panel and shows a live
poe.ninja price beside each one. Prices are coloured by rank among the rows on screen:
highest green, lowest red, the rest yellow.

| | | |
| --- | --- | --- |
| ![Expedition Price Check example 1](./docs/reference-images/ExpeditionPriceCheck1.png) | ![Expedition Price Check example 2](./docs/reference-images/ExpeditionPriceCheck2.png) | ![Expedition Price Check example 3](./docs/reference-images/ExpeditionPriceCheck3.png) |

**Setup and settings:** [Expedition price check guide](./guides/expedition-price-check.md).
The widget's region must be calibrated once.

## Rune detection (experimental)

Names the runes in each reward row and warns about good or dangerous ones. Off by
default: turn on **Track succession runes** in the Expedition widget's settings.

| | |
| --- | --- |
| ![Oath Rune flagged as a gilded trap](./docs/reference-images/OathRuneInGildedWarning.png) | ![Opulent Rune flagged as a gilded standout](./docs/reference-images/OpulentRuneInGilded.png) |

**What the markers mean:** [Rune markers](./guides/expedition-price-check.md#rune-markers).

## Campaign quest tracker

PoE2 barely signals which side quests give permanent buffs: resistances, spirit, passive
points, life, charm slots. The tracker reads the game's `Client.txt` and shows, per
character, which buffs were collected, which were missed, and where to get the rest.

**The tracker cannot be fully complete.** Since the PoE2 1.0 release, the game log no
longer records most quest rewards: only passive skill points and seven buffs the game
announces are still confirmed. The rest are assumed taken once you have been to their
zone and marked `?` until you correct them. Grinding Gear Games' API holds the complete
record, but only applications registered with GGG may use it, and this tool does not.
For a full check, log in and link you account to [poe.ninja](https://poe.ninja) and open your character's page.

<p align="center">
  <img src="./docs/reference-images/QuestTracker.png" alt="Quest tracker with a missed buff">
  <img src="./docs/reference-images/QuestTracker2.png" alt="Quest tracker with nothing missed">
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

