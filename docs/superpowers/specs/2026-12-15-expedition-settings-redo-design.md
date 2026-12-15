# Expedition widget: price-only rows, settings redo, region prompt on add

Owner-approved 2026-12-15. Mock-up: `2026-12-15-expedition-settings-mockup.html`
(next to this file; open it in a browser - the "Proposed" column is the target).

## Why

- The reward rows cover the game. The name after each price ("1x rune of wisdom") is
  only needed when a read goes wrong, so by default it should not be drawn.
- The settings screen is hard to read: help text is `text-gray-500` on `bg-gray-800`
  (contrast about 3:1, below the usual 4.5:1), the explanations are long, and only
  the rune display has a preview. Text that matters looks like it doesn't.
- A newly added widget sits on a default region the user has to go and find the
  settings for. Adding the widget should go straight to placing the region.

## Goals

1. **Reward names** setting with three values, replacing `uncapNameWidth`:
   - `hidden` (default, for new AND existing widgets) - price, then rune markers.
   - `short` - today's look with `uncapNameWidth` off: name truncates in a fixed width.
   - `full` - today's look with `uncapNameWidth` on: width grows to fit the name.
   Works with every rune display mode; in `hidden`, the second rune line (caged/all)
   still shows and the width accounts for it.
2. **Settings screen redo** per the mock-up: sections Setup, Display, Scanning,
   Succession runes, Troubleshooting (collapsible). Every setting that changes the
   look gets a rendered example; options are clickable cards drawn by `ExpeditionRow`.
3. **Region prompt on add**: adding the Expedition widget from the widget menu opens
   its settings on the Expedition tab, where the green region box is already shown.
   Adding it while one exists opens the existing widget's settings instead.

## Non-goals

- How long rows stay after the panel closes (deferred to the PowerShell/scan rework).
- Shared settings components for other widgets (would touch upstream settings code
  and the quest tracker's UI work).
- Any change to scanning, OCR, pricing or rune detection.

## UI rules (apply to the whole screen)

- Help text at least `text-gray-300` on the settings background; never `text-gray-500`
  for anything the user should read. Section headings white and semibold.
- One short line of help per setting at most. Long explanations already live in code
  comments and notes; shorten, don't move them into tooltips.
- "Experimental" is an amber pill, not words in a label. Errors red, OK status green.
- Every visual setting shows each option as a card with a rendered example; the
  selected card has a ring. Clicking a card selects it.

## Approaches

- **A (picked):** rewrite `settings-expedition.vue` in place with two local helper
  components (section, card picker). Fork-only file, so upstream merges stay cheap.
- B: shared settings components for every widget - rejected, edits upstream code and
  collides with the quest tracker session.
- C: only fix colours and trim text - rejected, leaves most visual settings without
  a preview.

## Decided details

- Config: `rewardNames: "hidden" | "short" | "full"` on `ExpeditionWidget`. Migration:
  unset -> `"hidden"`, whatever `uncapNameWidth` held (owner: default off, also for the
  existing widget). `uncapNameWidth` is no longer read; drop it from the type.
- Price colours stay a boolean (`colorCodeValues`), shown as two cards: By rank / Plain.
- Rune display (`runeDisplay`) shown as three cards, each with a preview; the marker
  legend below them replaces the long legend and display notice.
- Region: the green box shows whenever the tab is open (unchanged). The mock-up's
  "Place region" button becomes **Reset region** (back to `DEFAULT_REGION`). Region
  tips and the x/y/width/height inputs go in a collapsed "Region tips and exact values".
- Scan status moves into Setup, green when OK, red on failure.
- Raw OCR text and the rune-ratings note go under Troubleshooting.

## Left to the builder

- Exact wording of the shortened strings (English only; `en/app_i18n.json` is the
  only locale with `expedition_check` keys). Remove keys that are no longer used.
- Card widths: cards must not clip their preview badly; wrapping to fewer columns on
  a narrow window is fine.
- Pure logic goes in `.ts` modules with vitest tests (the renderer has no Vue test
  utils): the names migration, the widget width, and the "which widget's settings to
  open on add" choice.
