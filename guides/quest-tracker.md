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

## The screen

One screen, shown while the overlay is open. From the top:

- **Header:** the character (pick another from its list), class, act, zone and level.
  The level turns red when it is below the zone's recommended level. **↶** takes back
  your last click.
- **Missed:** each buff you can no longer get where you are, with where to go back for
  it. "Nothing missed" when there is none.
- **Next:** the buff in the zone you are in, else the next one on the route, and the
  few after it.
- **Every buff by act,** with how many are done. Done buffs are faded green (✔); a `?`
  means assumed taken (unconfirmed, see below); 📍 is the zone you are in; ○ is still
  ahead; ✘ is missed.

**Click a buff to correct it:** taken becomes not taken and back. A choice (one of
several rewards) asks which one you took.

## Settings

In the widget's settings (**Edit**).

| Setting | Default | Effect |
| --- | --- | --- |
| Collapse finished acts | On | Folds acts where every buff is done. An act with a miss stays open. |
| Dev mode | Off | Replays a test scenario instead of the game log. |

## Limitations

- **Since 1.0 the log records only skill points.** Most other rewards leave no line.
  Seven are confirmed by what the game says when you finish them: the King in the Mists,
  Beira, Blackjaw, Ignagduk and Hinekora's three trials.
- **The rest are assumed taken** once you have been to the zone where you can take
  them, and marked `?` (unconfirmed): the log can't prove them either way. Click one
  you skipped; it then counts as missed once you have moved on. A buff whose zone you
  never entered before moving on to a later act shows as missed. For a complete check,
  see your character's page on [poe.ninja](https://poe.ninja) (log in there).
- **No GGG API.** Grinding Gear Games' API holds the complete record, but only
  applications registered with GGG may use it, and this tool does not.
- **English clients only.** The log lines are matched in English.
- **Buff data covers Acts 1–6,** as of game version 1.0.0.

## Design notes

[DESIGN.md](../notes/quest-tracker/DESIGN.md) covers how the tracker reads the log,
credits characters and updates after a patch. [SOURCES.md](../notes/quest-tracker/SOURCES.md)
lists where each data file comes from.
