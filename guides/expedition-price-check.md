# Expedition price check

Puts a poe.ninja price next to every reward row of the Expedition "Runeshape
Combinations" panel, on a hotkey. An experimental layer flags good and dangerous
runes, rated [as you choose](#rating-runes). [Back to the README](../README.md#expedition-price-check)

## Setup

1. In the widget bar, open **⋯** → **Add widget...** → **Expedition Price Check**.

   ![Add widget menu](../docs/reference-images/ExpeditionSetupStep1.png)

2. The settings open. Fit the green box tightly around the reward rows and **Save**.

   ![Place the region, check the hotkey, save](../docs/reference-images/ExpeditionSetupStep3.png)

   **Rune tracking is fiddly about this box**; prices are more forgiving. While you drag, the
   app shows how it should sit:

   ![The green box around the reward rows, with a right and a wrong example beside it](../docs/reference-images/ExpeditionFitBox.png)

   - Start just before the first rune.
   - Stop where the rows end, without cutting the names.
   - Leave room below, as some lists are longer.

3. Open a Runeshape Combinations panel in game and press the hotkey (`Shift + M`).

## Settings

Hover the widget and click **Edit**, then click the example row you want to see in game.

![Settings for the reward name and the price colours](../docs/reference-images/ExpeditionSettings.png)

Worth knowing:

- **Deleting the widget only turns it off.** Its hotkey and scanning stop. Add it again from the widget bar and every setting is back. If you gave its hotkey to something else meanwhile, neither works until you change one.
- **With name** adds the reward's name at the end of the row, to check what was read when a price looks wrong.
- **Show automatically when the panel opens** (experimental) needs no hotkey, but scans the screen all the time.
- **Off** is the default for rune tracking; while chosen, no rune analysis runs. The rune choices are experimental.
- **Rune preset** picks the ratings that colour the runes, and **Edit rune ratings** opens the [Rune ratings tab](#rating-runes). Both show while rune tracking is on.
- **Troubleshooting** (collapsed) can list the raw text OCR read.

## Rune markers

A rune in a gold frame affects the Remnant you pick it on **and every later one** in the
explosion chain. The others affect only their own Remnant. So **Gold-framed runes**
names just the gold-framed ones; **Every rune** names all of them, in the game's order.

![Rune tracking choices and the preset menu](../docs/reference-images/ExpeditionRuneDisplay.png)

| Look | Meaning |
| --- | --- |
| Gold underline | Gold frame in the game: stays for the rest of the chain. |
| Filled green | Worth taking a lower price for (currently Opulent and Power). |
| Red outline and `!` | Pays well, but dangerous (currently Oath). |
| Filled red and `!` | Ruins the run for your character. Only in presets of your own. |
| Green text | A plus. |
| Orange text | A small minus (currently Bloodletting and Toxic). |
| White text | Makes no difference, or not rated. |
| Grey | Affects this Remnant only. |
| `runes ?` | The frames could not be read, so check the game. |

While the overlay has the mouse, point at a rune's name to see what it does and how you rated it.

The "currently" runes are those of **Default**, the ratings shipped with the app. They are
opinion, in [`rune-ratings.json`](../renderer/public/data/expedition/rune-ratings.json).

## Rating runes

What makes a rune bad depends on your character, so you can rate every rune yourself. A set of
ratings is a **preset**. Open the Expedition widget's settings and pick **Rune ratings** in the
menu. To see the ratings in game, choose **Gold-framed runes** or **Every rune** under
**Rune tracking**.

![The Rune ratings tab with an example preset](../docs/reference-images/ExpeditionRuneRatings.webp)

- **Drag a rune** to another row: Great, Good, Risky, Poor, Avoid or Neutral. The rows are the
  looks in the table above; Neutral is white in game and grey here.
- **Point at or click a rune** to read what it does, normally and with a Power rune. Point at a
  row's name to see what the group means.
- **new** marks a rune added by an update, until you click or move it.
- **Save** keeps your changes; **Cancel** drops them. "Not saved yet" shows while your
  presets have changes to save. Save before you go back to playing: a price check on an item closes
  the settings and drops what isn't saved.

### Presets

- **Default** can't be changed. Moving a rune while it is selected makes a preset, "My preset",
  from Default plus your change.
- **New** copies the selected preset. **Rename**, **Delete** and **Reset** (back to today's
  Default) work on your own presets; Delete and Reset ask first.
- Pick the preset that fits the character you play, here or under **Rune tracking**. The app
  doesn't switch by itself, and the in-game box has no menu for it.
- **An app update never changes your presets.** A rune added by an update is Neutral in them.
  Default users get our new ratings.

### Share and Import

**Share** copies the selected preset as text, to paste into a chat:

```
#RateMyRunes v1: Storm sorcerer
Great: opulent, power
Good: bond, death, rebirth, soul, time
Risky: oath
Poor: bloodletting, toxic
Avoid: tempest, vision
// Made with https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
```

A rune not listed is Neutral, and `-` means an empty row. To use someone's text, press
**Import**, paste it, chat around it and all, and press **Import** again. It becomes a new preset
(with a number if the name is taken), and the app lists any runes it skipped. **Save** to keep it.
The text is also a good backup of a preset.

## Limitations

- **Windows and English clients only** (Windows OCR, English recipe table).
- **Gold frames cannot always be read**, mostly when the green box runs past the reward rows, or on small or unusually bright or dark panels. The row then says `runes ?` rather than guess. If it keeps happening, [fit the box again](#setup).
- **Ambiguous text gives no answer** rather than a wrong price or rune.

When a scan finds nothing, the widget says why.

## Design notes

| Doc | Contents |
| --- | --- |
| [EXPEDITION_LEAGUE_MECHANIC.md](../notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md) | How the mechanic works, including what published guides get wrong about gilded runes. |
| [EXPEDITION_CHECK.md](../notes/expedition/EXPEDITION_CHECK.md) | Architecture of the price check, the layout problem, and constraints on future work. |
| [EXPEDITION_OCR_PERFORMANCE.md](../notes/expedition/EXPEDITION_OCR_PERFORMANCE.md) | Where the ~300 ms per scan goes, what has been tried, and the ranked options. |
| [EXPEDITION_RUNE_TRACKING.md](../notes/expedition/EXPEDITION_RUNE_TRACKING.md) | Scoping for the rune layer, and the features not yet built. |
| [EXPEDITION_STRATEGY.md](../notes/expedition/EXPEDITION_STRATEGY.md) | How to run Expeditions in patch 1.0: hard and easy setup, tablets and runes. |
| [FINDINGS.md](../notes/expedition/FINDINGS.md) | Open bugs and risks. |
