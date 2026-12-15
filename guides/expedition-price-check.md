# Expedition price check

Prices every reward row of the Expedition "Runeshape Combinations" panel with a
poe.ninja-based price (served through the upstream app's price mirror), on a hotkey. An experimental layer names each row's runes and flags the
good and dangerous ones. [Back to the README](../README.md#expedition-price-check)

## Setup

1. In the widget bar, open **⋯** → **Add widget...** → **Expedition Price Check**.

   ![Add widget menu](../docs/reference-images/ExpeditionSetupStep1.png)

2. Adding the widget opens its settings. Drag the green box over the reward list,
   confirm the hotkey (`Shift + M` by default), and **Save**. Draw the box loosely around
   the panel's reward column, glyphs and text both; extra room is fine. The default
   region doesn't match every resolution and UI scale, so this step is required.

   ![Calibrate region, set hotkey, save](../docs/reference-images/ExpeditionSetupStep3.png)

   Prices and rune names come from the text alone. Which runes are gilded comes from
   the glyphs, and rune detection finds them only when it can see the panel's edge:
   keep plain, dark or bright background to the right of the panel inside the box. A
   box that is much too wide, or busy scenery there, still prices and names every row
   but can't tell which runes are gilded. These tips, and a line showing the last OCR
   result, are under "Region tips and exact values" in the settings.

3. Open a Runeshape Combinations panel in game and press the hotkey.

## Settings

They open when you add the widget. Later, hover the widget and click **Edit**. The
screen has five sections.

![Reward names and Price colours settings](../docs/reference-images/ExpeditionSettings.png)

**Setup**

| Setting | Default | Effect |
| --- | --- | --- |
| Scan hotkey | `Shift + M` | Runs a single scan of the calibrated region. |
| Region (green box) | per-user | The area passed to OCR. Drag the green box, or open "Region tips and exact values" for x/y/width/height. **Reset region** puts it back to the default. |
| Status | - | Green when OCR works, red with the error when it fails. |

**Display**

| Setting | Default | Effect |
| --- | --- | --- |
| Reward names | Hidden | Hidden shows the price alone. Short adds the recognised name, cut to fit a narrow widget. Full widens the widget to show the whole name, so a misread is visible. |
| Price colours | By rank | By rank colours prices by rank among the rows on screen (a single row, or rows tied at one value, show green). Plain shows them all white. |

**Scanning**

| Setting | Default | Effect |
| --- | --- | --- |
| Show automatically when the panel opens (experimental) | Off | Shows the widget whenever the panel opens, without a keypress. Scans every interval for the whole session. |
| Scan every (seconds) | 3 | Interval between scans. Clamped to 1-30 s. |

**Succession runes** (experimental)

| Setting | Default | Effect |
| --- | --- | --- |
| Track runes | Off | Turns on rune detection. While off, no rune analysis runs at all. |
| Show | Worth reacting to | Worth reacting to is one line; Gilded runes and All runes add a second line. Shown only while Track runes is on. |

**Troubleshooting** (collapsed)

| Setting | Default | Effect |
| --- | --- | --- |
| Show the text OCR read | Off | Lists every recognised line below the parsed rows, to diagnose a layout or matching problem. |

## Rune markers

The settings show each display mode with sample rows, and a legend of the markers.

![Rune display modes and marker legend](../docs/reference-images/ExpeditionRuneDisplay.png)

| Marker | Meaning |
| --- | --- |
| Filled red, `⚠` | A rune rated *trap*, detected as gilded: currently Oath. It is dangerous but potentially high loot value: game text only says a monster summons allies, and "immortal waves, no loot" is unconfirmed. |
| Filled green, `★` | A rune rated *great*, detected as gilded. Example: the Opulent Rune raises monster rarity for the rest of the chain. |
| Dimmed | Rated notable but not detected as gilded, so it affects the single pick only. |
| Gold underline | A gilded rune, in the two-line display mode. |

The ratings live in
[`rune-ratings.json`](../renderer/public/data/expedition/rune-ratings.json). Ten runes are
rated from community opinion; the rest report as *unrated*. An installed build packs the
file inside the app, so changing a rating needs a rebuild.

## Limitations

- **Windows only.** It depends on `Windows.Media.Ocr`.
- **English clients only.** Runes are named by matching the reward text against an
  English recipe table, so other locales show no runes.
- **Gilding detection is the weak part.** Gilded cells, which carry modifiers to later
  Remnant encounters, are sometimes missed (about 4 in 5 found on the test captures).
  Classification is by hue, so HDR and f.lux may degrade it. When unsure it gives no
  answer rather than a guess.
- **Ambiguous text gives no answer.** A row whose text fits two recipes (an L0/L20 skill
  pair, say) shows no runes unless the detected cell count tells them apart. Likewise a
  truncated or misread name that fits more than one item gets no price rather than a
  guess.

When a scan finds nothing, the widget says why: no text in the region, text but no
reward rows, prices but no rune rows (usually a box that's too wide), or the OCR error.
A widget you drag stays where you put it.

## Design notes

| Doc | Contents |
| --- | --- |
| [EXPEDITION_LEAGUE_MECHANIC.md](../notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md) | How the mechanic works, including what published guides get wrong about gilded runes. |
| [EXPEDITION_CHECK.md](../notes/expedition/EXPEDITION_CHECK.md) | Architecture of the price check, the layout problem, and constraints on future work. |
| [EXPEDITION_OCR_PERFORMANCE.md](../notes/expedition/EXPEDITION_OCR_PERFORMANCE.md) | Where the ~300 ms per scan goes, what has been tried, and the ranked options. |
| [EXPEDITION_RUNE_TRACKING.md](../notes/expedition/EXPEDITION_RUNE_TRACKING.md) | Scoping for the rune layer, and the features not yet built. |
| [EXPEDITION_STRATEGY.md](../notes/expedition/EXPEDITION_STRATEGY.md) | How to actually run Expeditions: measured findings on tablets, node mods and runes. |
| [FINDINGS.md](../notes/expedition/FINDINGS.md) | Open bugs and risks. |
