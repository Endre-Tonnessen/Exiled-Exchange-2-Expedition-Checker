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
the Path of Exile 2 price-check overlay.** It aims to combine the best features of many
community PoE2 tools into one tool for one player. It isn't distributed; the repo is
public only for GitHub's features.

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

**Turn it on:** add the widget and calibrate its region once; see
[Setting up Expedition Price Check](#setting-up-expedition-price-check).

## Rune detection (experimental)

Names the runes in each reward row and warns about good or dangerous ones. Off by
default. The ratings are editable in
[`rune-ratings.json`](./renderer/public/data/expedition/rune-ratings.json).

| | |
| --- | --- |
| ![Oath Rune flagged as a gilded trap](./docs/reference-images/OathRuneInGildedWarning.png) | ![Opulent Rune flagged as a gilded standout](./docs/reference-images/OpulentRuneInGilded.png) |

<!-- Still unpictured: the dimmed marker (rated but not gilded) and the gold
     underline, neither of which appears in the two captures above. -->

| Marker | Meaning |
| --- | --- |
| Filled red, `⚠` | A rune rated *trap*, detected as gilded. Example: the Oath Rune adds waves that are immortal until cleared and drop no loot, in every later encounter. |
| Filled green, `★` | A rune rated *great*, detected as gilded. Example: the Opulent Rune raises monster rarity for the rest of the chain. |
| Dimmed | Rated notable but not detected as gilded, so it affects the single pick only. |
| Gold underline | A gilded rune, in the two-line display mode. |

**Turn it on:** in the Expedition widget's settings, **Track succession runes (experimental)**.

## Campaign quest tracker

PoE2 barely signals which side quests give permanent buffs: resistances, spirit, passive
points, life, charm slots. The tracker reads the game's `Client.txt` and shows, per
character, which buffs were collected, which were missed, and where to get the rest.

| Buffs | Full guide |
| --- | --- |
| ![Quest tracker, Buffs view](./docs/reference-images/QuestTrackerBuffs.png) | ![Quest tracker, Full guide view](./docs/reference-images/QuestTrackerGuide.png) |

*Generated from invented data (`npm run readme-images` in `renderer/`).*

- **Three views,** switchable at any time: **Compact** (next step, totals, missed buffs),
  **Buffs** (every buff per act) and **Full guide** (route, quests and buffs).
- **Per character:** follows whoever is playing, or pick one from the header.
- **Missed buffs** are shown with where they're still reachable.
- **Hand ticks** for what the log can't show (talking to an NPC, +skill-level rewards),
  with an undo button.

**Turn it on:** **⋯** → **Add widget...** → **Quest tracker**. If the game isn't in its
default install folder, set the path to `Client.txt` in **Settings > General**. In the
widget's settings (**Edit**):

| Setting | Default | Effect |
| --- | --- | --- |
| Default view | Compact | The view shown at start. |
| Always show | Off | Shows the widget over the game; otherwise only while the overlay is open. |
| Show optional quests | On | Includes optional steps. |
| Show league mechanic steps | Off | Includes league content steps. |
| Collapse finished acts | On | Folds acts with every buff collected. |
| Cycle view, Tick next objective | Unbound | Hotkeys. |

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

## Setting up Expedition Price Check

1. In the widget bar, open **⋯** → **Add widget...** → **Expedition Price Check**.

   ![Add widget menu](./docs/reference-images/ExpeditionSetupStep1.png)

2. Hover the widget and click **Edit**.

   ![Edit the widget](./docs/reference-images/ExpeditionSetupStep2.png)

3. Drag the green box over the reward list, confirm the hotkey (`Shift + M` by default),
   and **Save**. The box must cover **both the rune glyph column and the reward text
   beside it**. The default region doesn't match every resolution and UI scale, so this
   step is required.

   Rune detection reads the glyphs: a box around the text alone still prices every row
   but finds no runes. A box much wider than the reward list drops back to prices only
   the same way.

   ![Calibrate region, set hotkey, save](./docs/reference-images/ExpeditionSetupStep3.png)

4. Open a Runeshape Combinations panel in game and press the hotkey.

### Settings

In the widget's settings panel (**Edit**, per step 2).

| Setting | Default | Effect |
| --- | --- | --- |
| Hotkey | `Shift + M` | Runs a single scan of the calibrated region. |
| Region | per-user | The area passed to OCR. Drag the green box, or enter x/y/width/height fractions. |
| Watch for the panel automatically (experimental) | Off | Shows the widget whenever the panel opens, without a keypress. Scans every interval for the whole session. |
| Scan every (seconds) | 3 | Interval between scans while watching for the panel. Clamped to 1–30 s. |
| Color-code prices by rank | On | Colours prices by rank among the rows on screen. A single row, or rows tied at one value, show green. |
| Show full names (uncapped width) | On | Lets the widget widen to show the full recognised name, so a misread is visible. Off gives a narrower widget. |
| Show raw OCR text (debug) | Off | Lists every recognised line below the parsed rows, to diagnose a layout or matching problem. |
| Track succession runes (experimental) | Off | Turns on rune detection. While off, no rune analysis runs at all. |
| Show (rune detail) | Only runes worth reacting to | How much rune information is shown with the price. |

<!-- ### Scan timing

One scan is a full game-window screenshot, cropped to the region and passed to
`Windows.Media.Ocr`. It costs roughly 300 ms, of which about 18 ms is the OCR
engine; the remainder is process startup and marshalling. Measurements and
optimisation options are in
[EXPEDITION_OCR_PERFORMANCE.md](./notes/expedition/EXPEDITION_OCR_PERFORMANCE.md).

| State | Scans |
| --- | --- |
| Panel closed, automatic watching off *(default)* | None. No timer runs. |
| Hotkey pressed | One. |
| Panel open | One every 700 ms. |
| Panel closed again | Two to confirm, then scanning stops. |
| Panel closed, automatic watching on | One per interval, for the whole session. |

Only one scan runs at a time; a tick arriving while a scan is outstanding is
skipped. No screenshot or OCR is performed while the game is not the foreground
window. Rune tracking adds per-scan image analysis when enabled. -->

## Scope and known limitations

- **Not the official project, and not distributed.** Build from source; see
  [Development](#development). Official releases are at
  <https://kvan7.github.io/Exiled-Exchange-2/download> and
  <https://github.com/Kvan7/Exiled-Exchange-2/releases>; other sources may be
  malicious.
- **The Expedition features are Windows-only.** They depend on
  `Windows.Media.Ocr`. The rest of the application is unaffected.
- **English clients only** for the Expedition reward text and the quest tracker's log
  lines. Other locales show `?` for runes; border and gilding detection are unaffected.
- **Rune ratings.** Six runes are rated from community write-ups; the rest report as
  *unrated*. Edit them in
  [`rune-ratings.json`](./renderer/public/data/expedition/rune-ratings.json).
- **Gilding detection is unreliable.** Gilded cells, which carry modifiers to later
  Remnant encounters, are often missed. Classification is by hue, so HDR and f.lux may
  degrade it.
- **`?` marks a rune that wasn't read.** Rows with no detected cells show no runes;
  prices still resolve.
- **Quest data covers Acts 1–4,** as of game version 4.5.3. The interludes and the PoE2
  1.0 acts follow as a data update.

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

The fork's own notes:

| Doc | Contents |
| --- | --- |
| [EXPEDITION_CHECK.md](./notes/expedition/EXPEDITION_CHECK.md) | Architecture of the price check, the layout problem, and constraints on future work. |
| [EXPEDITION_OCR_PERFORMANCE.md](./notes/expedition/EXPEDITION_OCR_PERFORMANCE.md) | Where the ~300 ms goes, what has been tried, and the ranked options. |
| [EXPEDITION_RUNE_TRACKING.md](./notes/expedition/EXPEDITION_RUNE_TRACKING.md) | Scoping for the rune layer, and the features not yet built. |
| [EXPEDITION_STRATEGY.md](./notes/expedition/EXPEDITION_STRATEGY.md) | How to actually run Expeditions: measured findings on tablets, node mods and runes. |
| [Quest tracker design](./notes/quest-tracker/DESIGN.md) | How the tracker reads the log, credits characters and updates after a patch. |
| [LOCAL_DIVERGENCE.md](./LOCAL_DIVERGENCE.md) | Every change this fork makes to upstream's files, and the condition under which each stops being needed. Read before merging upstream in. |

## Acknowledgments

- [awakened-poe-trade](https://github.com/SnosMe/awakened-poe-trade)
- [libuiohook](https://github.com/kwhat/libuiohook)
- [RePoE](https://github.com/brather1ng/RePoE)
- [poeprices.info](https://www.poeprices.info/)
- [poe.ninja](https://poe.ninja/)
- [poe2db](https://poe2db.tw/us/): quest, reward and area data.
- [ExilePact2](https://github.com/S-Borkowski/ExilePact2),
  [ExileCompass](https://github.com/juddisjudd/exilecompass) and
  [XileHUD](https://github.com/XileHUD/poe_overlay) (all MIT): the quest tracker's
  design, and quest data derived from ExilePact2's. Sources per file:
  [SOURCES.md](./notes/quest-tracker/SOURCES.md).

<!-- ![graph](https://i.imgur.com/MATqhv7.png) -->
