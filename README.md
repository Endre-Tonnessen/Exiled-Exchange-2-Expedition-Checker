# ![Perfect Jewelers Orb](./renderer/public/images/jeweler.png) Exiled Exchange 2 (personal fork)

![Unofficial private fork](https://img.shields.io/badge/unofficial-private%20fork-orange)
![Windows](https://img.shields.io/badge/platform-Windows-blue)
[![Latest release](https://img.shields.io/github/v/release/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker?display_name=tag)](https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/releases/latest)
[![Upstream](https://img.shields.io/github/v/release/Kvan7/Exiled-Exchange-2?label=upstream)](https://github.com/Kvan7/Exiled-Exchange-2/releases/latest)
![Unreleased on main](https://img.shields.io/github/commits-since/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/latest/main)
![Downloads](https://img.shields.io/github/downloads/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/latest/total)
[![Release build](https://img.shields.io/github/actions/workflow/status/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/release.yml?label=release%20build)](https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/actions/workflows/release.yml)
[![CI](https://img.shields.io/github/actions/workflow/status/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/ci.yml?event=pull_request&label=CI)](https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/actions/workflows/ci.yml)

**A personal fork of [Kvan7/Exiled-Exchange-2](https://github.com/Kvan7/Exiled-Exchange-2),
the Path of Exile 2 price-check overlay.** It adds and combines a number of
community PoE2 tools into one tool for my own use.

## Features

What this fork adds:

| Feature | What it does |
| --- | --- |
| [Expedition price check](#expedition-price-check) | Prices every row of the Expedition reward panel, on a hotkey. |
| [Rune detection](#rune-detection-experimental) (experimental) | Names each row's runes and flags the good and dangerous ones. |
| [Campaign quest tracker](#campaign-quest-tracker) | Tracks each character's permanent campaign buffs from the game log: collected, missed, and where to get the rest. |
| [Smaller changes](#smaller-changes) | Drag widgets by their background; better trade matching for some mods and magic tablets. |

Everything else is upstream's: see [What upstream already does](#what-upstream-already-does).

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

| Buffs | Full guide |
| --- | --- |
| ![Quest tracker, Buffs view](./docs/reference-images/QuestTrackerBuffs.png) | ![Quest tracker, Full guide view](./docs/reference-images/QuestTrackerGuide.png) |

- **Three views,** switchable at any time: **Compact**, **Buffs** and **Full guide**
  (route, quests and buffs).
- **Per character:** follows whoever is playing, or pick one from the header.
- **Missed buffs** are shown with where they're still reachable.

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

- **Not the official project, and not distributed.** Build from source; see
  [Development](#development). Official releases are at
  <https://kvan7.github.io/Exiled-Exchange-2/download> and
  <https://github.com/Kvan7/Exiled-Exchange-2/releases>; other sources may be
  malicious.
- **The fork's features need an English client.** The Expedition features are also
  Windows-only. Each guide lists its own limits:
  [Expedition](./guides/expedition-price-check.md#limitations),
  [quest tracker](./guides/quest-tracker.md#limitations).

## Development

Two parts, run in two shells, both of which stay running:

```shell
# Shell 1, from the repo root
cd renderer
npm ci
npm run make-index-files
npm run dev
```

```shell
# Shell 2, from the repo root
cd main
npm ci
npm run dev
```

`main` launches the Electron window once built, and loads the UI from the
`renderer` dev server (`http://localhost:5173`) rather than from built files, so
that server must already be running. Editing `renderer/` hot-reloads; editing
`main/` rebuilds and restarts Electron, which resets in-memory state such as
unsaved widget configuration.

[DEVELOPING.md](./DEVELOPING.md) covers the test suites, formatting, production
builds, releasing, and dependency installation.

Each widget's guide in [`guides/`](./guides/) links to its design notes.
[LOCAL_DIVERGENCE.md](./LOCAL_DIVERGENCE.md) lists every change this fork makes to
upstream's files; read it before merging upstream in.

## Acknowledgments

- [awakened-poe-trade](https://github.com/SnosMe/awakened-poe-trade)
- [libuiohook](https://github.com/kwhat/libuiohook)
- [RePoE](https://github.com/brather1ng/RePoE)
- [poeprices.info](https://www.poeprices.info/)
- [poe.ninja](https://poe.ninja/)
- [poe2db](https://poe2db.tw/us/): quest, reward and area data.
- [ExilePact2](https://github.com/S-Borkowski/ExilePact2),
  [ExileCompass](https://github.com/juddisjudd/exilecompass) and
  [XileHUD](https://github.com/XileHUD/poe_overlay) 

<!-- ![graph](https://i.imgur.com/MATqhv7.png) -->
