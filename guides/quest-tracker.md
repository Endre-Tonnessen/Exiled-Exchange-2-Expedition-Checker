# Campaign quest tracker

Tracks each character's permanent campaign buffs from the game's `Client.txt`: which were
collected, which were missed, and where to get the rest.
[Back to the README](../README.md#campaign-quest-tracker)

## Setup

1. In the widget bar, open **⋯** → **Add widget...** → **Quest tracker**.
2. If the game isn't in its default install folder, set the path to `Client.txt` in
   **Settings > General**. The defaults checked are
   `C:\Program Files (x86)\Grinding Gear Games\Path of Exile 2\logs\Client.txt` and
   `C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2\logs\Client.txt`. For a
   Steam library on another drive, enter its `logs` folder or `Client.txt`.
3. Play: the widget picks up the character from the log, including progress made before
   it was added.

## Views

Switch at any time with the tabs in the header, or a hotkey.

| View | Shows |
| --- | --- |
| Compact | The next step, totals per buff kind, missed buffs and the next buff coming up. |
| Buffs | Every buff per act: collected, missed (with where it's still reachable), here, ahead. |
| Full guide | The route through the current act, the quest list and the buffs. |

The header names the character (pick another from its list), class, act, zone and level.
The level turns red when it is below the zone's recommended level.

## Settings

In the widget's settings (**Edit**).

| Setting | Default | Effect |
| --- | --- | --- |
| Default view | Compact | The view shown at start. |
| Always show | Off | Shows the widget over the game; otherwise only while the overlay is open. |
| Show optional quests | On | Includes optional steps. |
| Show league mechanic steps | Off | Includes league content steps. |
| Collapse finished acts | On | Folds acts with every buff collected. |
| Cycle view, Tick next objective | Unbound | Hotkeys. |

## Limitations

- **Since 1.0 the log records only skill points.** Most other rewards leave no line.
  Seven are confirmed by what the game says when you finish them: the King in the Mists,
  Beira, Blackjaw, Ignagduk and Hinekora's three trials.
- **The rest show `unconfirmed`** once you have been to the zone where you can take
  them: the log can't prove them either way. A buff whose zone you never entered before
  moving on to a later act shows as missed. For a complete check, see your character's
  page on [poe.ninja](https://poe.ninja) (log in there).
- **Tick by hand** what the log can't show; the undo button in the header takes back your
  last tick.
- **English clients only.** The log lines are matched in English.
- **Quest data covers Acts 1–6,** as of game version 1.0.0.

## Design notes

[DESIGN.md](../notes/quest-tracker/DESIGN.md) covers how the tracker reads the log,
credits characters and updates after a patch. [SOURCES.md](../notes/quest-tracker/SOURCES.md)
lists where each data file comes from.
