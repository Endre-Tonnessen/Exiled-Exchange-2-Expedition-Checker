# Expedition price check

Puts a poe.ninja price next to every reward row of the Expedition "Runeshape
Combinations" panel, on a hotkey. An experimental layer flags good and dangerous
runes. [Back to the README](../README.md#expedition-price-check)

## Setup

1. In the widget bar, open **⋯** → **Add widget...** → **Expedition Price Check**.

   ![Add widget menu](../docs/reference-images/ExpeditionSetupStep1.png)

2. The settings open. Drag the green box loosely over the reward column and **Save**.

   ![Place the region, check the hotkey, save](../docs/reference-images/ExpeditionSetupStep3.png)

   Rune tracking also needs plain background right of the panel inside the box.

3. Open a Runeshape Combinations panel in game and press the hotkey (`Shift + M`).

## Settings

Hover the widget and click **Edit**. Each visual option shows a preview; pick the one you like.

![Reward names and Price colours settings](../docs/reference-images/ExpeditionSettings.png)

Worth knowing:

- **Reward names** are hidden by default. Turn on **Full** if a price looks wrong, to see what was read.
- **Show automatically when the panel opens** (experimental) needs no hotkey, but scans the screen all the time.
- **Track runes** (experimental) is off by default; while off, no rune analysis runs.
- **Troubleshooting** (collapsed) can list the raw text OCR read.

## Rune markers

![Rune display modes and marker legend](../docs/reference-images/ExpeditionRuneDisplay.png)

| Marker | Meaning |
| --- | --- |
| Filled red `⚠` | Gilded trap (currently Oath). It carries on to later encounters. |
| Filled green `★` | Gilded great rune, e.g. Opulent (higher monster rarity for the rest of the chain). |
| Dimmed | Notable, but not gilded: affects this pick only. |
| Gold underline | Gilded, in the two-line modes. |

Ratings are community opinion, in
[`rune-ratings.json`](../renderer/public/data/expedition/rune-ratings.json); most runes are unrated.

## Limitations

- **Windows and English clients only** (Windows OCR, English recipe table).
- **Gilding is sometimes missed** (about 4 in 5 found). It answers nothing rather than guess.
- **Ambiguous text gives no answer** rather than a wrong price or rune.

When a scan finds nothing, the widget says why.

## Design notes

| Doc | Contents |
| --- | --- |
| [EXPEDITION_LEAGUE_MECHANIC.md](../notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md) | How the mechanic works, including what published guides get wrong about gilded runes. |
| [EXPEDITION_CHECK.md](../notes/expedition/EXPEDITION_CHECK.md) | Architecture of the price check, the layout problem, and constraints on future work. |
| [EXPEDITION_OCR_PERFORMANCE.md](../notes/expedition/EXPEDITION_OCR_PERFORMANCE.md) | Where the ~300 ms per scan goes, what has been tried, and the ranked options. |
| [EXPEDITION_RUNE_TRACKING.md](../notes/expedition/EXPEDITION_RUNE_TRACKING.md) | Scoping for the rune layer, and the features not yet built. |
| [EXPEDITION_STRATEGY.md](../notes/expedition/EXPEDITION_STRATEGY.md) | How to actually run Expeditions: measured findings on tablets, node mods and runes. |
| [FINDINGS.md](../notes/expedition/FINDINGS.md) | Open bugs and risks. |
