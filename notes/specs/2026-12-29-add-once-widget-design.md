# Widgets you add once, which keep their settings — design

Working paper for [ROADMAP §30](../../ROADMAP.md#30-widgets-you-add-once-which-keep-their-settings).
Built before the [rune presets](2026-12-29-rune-presets-design.md). Direction chosen by the
owner on 2026-12-29; tried in a spike the same day (below).

## Why

In this app a widget's existence is both its on/off switch and the place its settings live, so
removing the Expedition widget loses its hotkey, box, and every choice. Future tools of ours
will have the same need, so this is one widget kind, not an Expedition fix.

**Goals:** at most one copy; Remove, restart and "+" give the same widget back with every
setting; no work at all while off; a new tool gets this by declaring it.

**Not goals:** converting the quest tracker (its hand ticks are forgotten on removal on
purpose); autosave (ROADMAP §32); changing upstream's own widgets.

## What the user sees

- **Remove** (hold the button) turns the widget off. Its hotkey and scanning stop at once.
- **"+"** turns it on again as it was. Settings don't open, since the box is already placed.
- **"+" the first time** creates it with defaults and opens settings, as today.
- **"+" while it is on** opens its settings, as today. No second copy.

## How it works

- `WidgetSpec` gets `addOnce?: boolean`. `instances` stays `"multi"`, which is what lists a
  widget under "+".
- Off is a flag on the widget, `widget::off`, plus upstream's `menu::skip` so the menu shows no
  button for it. The settings stay where they are: nothing is copied, nothing needs migrating.
- An off widget is **not mounted**, so its timers and listeners can't run.
- `getConfigForHost` skips off widgets, which drops the hotkeys of every widget of this kind.
  Work in `main/` that looks for a widget by itself must check the flag too.
- Turning on or off sends the host config and saves, on the next tick.

| File | Change |
|---|---|
| `overlay/add-once.ts` (ours, new) | `isOff`, `turnOff`, `turnOn`: pure functions on the widget list |
| `overlay/OverlayWindow.vue` (upstream) | `remove` and `create` ask the module first; off widgets left out of the rendered list. About 25 lines |
| `overlay/widgets.ts`, `Config.ts` (upstream) | the option; one skip and its import |
| `expedition-check/WidgetExpedition.vue` (ours) | `addOnce: true`; stop both `Host.onEvent` listeners on unmount |
| `settings/SettingsWindow.vue` (upstream) | the Save fix, below |

**Extra copies are really deleted.** `keepOneCopy` removes a newer copy through the same
`remove`; turning that one off instead would leave two. So `turnOff` applies only to the last
widget of its type. `keepOneCopy` stays, for old files that hold two.

**Going back to an older app version:** it doesn't know the flag, so it loads the widget and
clears its flags. It comes back hidden, with its hotkey active and its settings intact.

## Save fix (its own PR, first)

Save writes nothing today: `saveConfig` refuses while the settings window is shown, and Save
calls it before hiding the window. The file is written at the next blur; quitting or crashing
before that can lose the change. New order: `updateConfig`, `pushHostConfig`, `wm.hide`, then
`saveConfig` on the next tick. Without the tick, the file gets the results box's old position
after a region change, and the broadcast moves the box back.

## Spike, 2026-12-29

The real `OverlayWindow`, `SettingsWindow`, `WidgetExpedition` and `Config.ts` with these
changes, in a copy outside the repo, happy-dom, a faked host. Each test run on its own:

| Test | App today | Prototype |
|---|---|---|
| remove by its button, restart, "+": same settings, unknown fields too; no hotkey or scans while off | fails | passes |
| "+" while on: settings open, one copy | fails | passes |
| Save writes once, box keeps its new position | fails | passes |
| first "+": defaults, settings open | passes | passes |
| old file with two copies: the oldest stays | passes | passes |
| other widgets are really deleted | passes | passes |
| Cancel writes nothing | passes | passes |

Typecheck passes. **Not tested:** Electron, the real hotkey, the game, browser mode.

## Tests

The seven above, plus: `add-once.ts` alone; removal with a late scan reply in continuous mode;
a widget with a cleared hotkey; a config broadcast while off; an off widget in browser mode;
every `addOnce` widget in the registry is checked for being declared right. A future tool
still needs its own test that its timers and listeners stop. These need the real `Config.ts`, which `specs/vitest.setup.ts`
mocks, so they get a vitest config of their own.

## Approaches considered

| Approach | Why not |
|---|---|
| Copy the settings out on removal and back on "+" | a second place for the same data, and work per widget |
| Upstream's `single` (XP tracker) | exists for everyone, not under "+", needs its own switch and adding to existing files |
| All settings in the top-level config | touches every reader, needs a migration |

## Left to the builder

`openWidgetSettings` sits in `expedition-check/`; move it to `overlay/`, as it is now shared.
