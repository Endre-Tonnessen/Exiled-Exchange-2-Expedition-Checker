# Succession-rune tracking — the rune layer

What the rune layer is for, why it's shaped the way it is, and what is still open.
Read [EXPEDITION_LEAGUE_MECHANIC.md](./EXPEDITION_LEAGUE_MECHANIC.md) first: this doc
assumes the gilded/succession-rune mechanic it describes. Measured accuracy lives in
`main/specs/fixtures/README.md`, open bugs in [FINDINGS.md](./FINDINGS.md).

| # | Feature | Status (2026-12-29) |
| --- | --- | --- |
| 1 | Gilded cell highlight | **Built.** `main/src/vision/expedition-runes/` finds the panel, rows, cells and the gilded rune slots, one answer per panel column (`README.md` here). |
| 2 | Rune identity | **Built, name-first:** `rune-identity.ts` resolves the recipe from the OCR text; no pixels. |
| 3 | Glossary pop-up | **Built.** Pointing at a rune's name while the overlay has the mouse opens the box of the Rune ratings tab (`RunePopup.vue`), with the group and what the frame means. |
| 4 | Per-run carried set | Not started (CANDIDATES C5). |
| 5 | Weighted row recommendation | Not started. Rows are ranked on price alone. |

## Why this gap exists

The price check prices the *reward* on each Combinations-panel row. It has no view of
the *second* axis of the same decision: which gilded runes each row carries forward,
whether they already propagate in this chain, and how valuable they are next to the
alternatives on screen. Early in a chain that second axis is often the higher-value
half, so pricing only the reward optimises half the problem.

## The constraint that drives every decision

**The reward-text OCR works, and must keep working identically**: its behaviour,
timing and accuracy unchanged whether rune tracking is on, off, or broken. So rune
tracking is not a mode of the price check; it is a second feature that happens to read
the same screenshot, with its own setting.

When the setting is off, **no detection code runs at all**, not "runs and hides the
result". The off-switch is upstream of the work, in the request itself.

The OCR stays one capture, one Windows OCR call, many lines back. A first draft in
`own/ocr-playground` made one OCR call per detected row instead, which was slower
(repeated subprocess spawns); one whole-panel call with each line matched to a row band
by vertical position fixed it. Rune tracking consumes the *result* of that call, never
triggers a second one.

## How it's built, and why

The renderer **never receives pixels**:

```
Shortcuts.ts  GameWindow.screenshot()         → full-window BGRA ImageData
              OcrWorker.ocrExpeditionPanel()  → direct call, NOT via the worker
              → crop → PNG → powershell → Windows.Media.Ocr → text lines
              → IPC "MAIN->CLIENT::ocr-text" { paragraphs, rows[{text,y,height}] }
```

Rune detection needs the pixels, so it can't live in the widget. It runs on the vision
**worker thread**, where OpenCV is already bound; the shipped detector needs only
`cvtColor`, `Mat`, `Rect` and `roi`/`clone`. That placement gives the isolation for free:

```
                    ┌─ ocrExpeditionPanel()  → subprocess  → "ocr-text"
  one screenshot ───┤   (main thread, unchanged)
                    └─ detectExpeditionRunes() → worker thread → "expedition-runes"
                        (only when detectRunes: true)
```

One capture, two independent paths and replies on different threads, so detection
cannot delay the OCR reply even when both are on. Sharing the one screenshot also stops
the two layers seeing *different frames*. The worker call deliberately does **not**
transfer the image buffer: the same screenshot is in use by `ocrExpeditionPanel` on the
main thread, and transferring would detach it. Detection failures are logged and
dropped, so a detector that breaks on an odd panel costs the rune hints and nothing else.

**Identity lives in the renderer.** It needs the OCR text and no pixels, and the
renderer already has the text; in main it would have made vision wait for OCR. The two
results are joined by vertical position (`row-join.ts`, `README.md` here).

**dHash and template matching were not ported.** Identity from the recipe table
measured far better (37/52 vs 3/52 on the playground's fixtures; not re-run here,
ROADMAP §18 R-25) and needs no sprite library, so no image assets ship. Revisit only if
generic currency rows ever need naming. Also not ported: the playground's browser UI,
dev server, OCR experiments and capture tooling.

**A wrong label is worse than none.** An unresolved rune shows `?` rather than
vanishing, so the count on screen matches the game panel, and ambiguous text gives no
runes.

**How a row shows its runes** (`rune-display.ts`; owner's design, 2026-12-26):

- **One line per row, always:** price, runes, reward name. At 4K the game's rows are about
  95 px apart and a one-line box is about 90, so a second line covers the row below
  (FINDINGS R62). Rune icons were considered and dropped.
- **Two choices, both naming gilded runes in full:** only the gilded ones (the default, and
  what the owner plays with), or every rune in the game's order. Few players want all ten
  read out.
- **A plain Oath is not shown in the gilded choice.** It is dangerous but affects only its own
  Remnant, and the choice promises "only the runes that stay".
- **`runes ?` when the frames could not be read,** because gilding is the least reliable step
  and "no gilding found" must not look like "missed it".
- **One group per rune** (`rune-groups.ts`; owner, 2026-12-29): Great, Good, Risky, Poor, Avoid,
  Neutral. The selected preset decides (`rune-presets.ts`); without one, the shipped Default.

## Ratings and presets

The player's side is in the [guide](../../guides/expedition-price-check.md#rating-runes), the
four data files in [their README](../../renderer/public/data/expedition/README.md).

| File (`renderer/src/web/expedition-check/`) | Job |
| --- | --- |
| `rune-groups.ts` | group ids and which carry `!` |
| `rune-presets.ts` | read, resolve and edit the stored presets; pure |
| `rune-share.ts` | the `#RateMyRunes` text, both ways; pure |
| `rune-info.ts`, `RuneCard.vue` | our wording and the symbols, and how both look, for the tab and the pop-up |
| `RunePopup.vue`, `pointed-rune.ts` | the pop-up: one per widget, for the name the mouse is on |
| `settings-rune-ratings.vue`, `PresetBar.vue`, `PresetMenu.vue`, `RuneChip.vue`, `rune-drag.ts` | the tab |

- **A preset lists every rune it rates** and never falls back to Default, so changing Default
  can't change a preset or its export (owner, 2026-12-29).
- **Presets are in the app's config** (`runePresets`), not on the widget, so they outlive it.
  Only Save writes them.
- **Reading never throws and never drops what it doesn't know,** so an older app version loses
  nothing. A newer `version` shows Default and locks editing.
- **A renamed rune is read through `renamed`** in `rune-ratings.json`. Moving a rune also removes
  the entries under its old ids, or the old choice would come back.
- **An update that adds a rune** leaves it Neutral in every preset, with a "new" tag until it is
  clicked or moved. A removed rune's choice stays stored and applies again if the rune returns.
- **The labels in `#RateMyRunes v1` are frozen.** Renaming a group in the app must not change them,
  or texts already shared stop working. A changed format needs `v2`.
- **Import takes only what the player pastes;** the app never reads the clipboard.
- **Rune data ships with each release** (owner). Reading poe2db live would use unchecked data and
  load their site; a download from GitHub is possible later.
- **Runes move by dragging only** (owner).
- **Not chosen:** storing only the differences from Default (a change to Default would change every
  preset and export); JSON or base64 as the shared text (nobody can read it in a chat).

## Still open

### 4. Per-run carried set ("don't double-dip")

Track which runes already propagate in this chain and flag a row whose gilded rune is
already carried as a wasted pick: the one piece of advice every source agrees on.
`ResolvedRune` carries `runeId`, so a carried set is a `Set<string>`, and the row
renderer has room for one more marker.

**There is no reliable game signal for "a new chain started"**, so start/end is a
manual control (buttons or keybinds are fine with the owner). Nothing observes *which
row was taken* either: the panel closes on selection. The options: (a) the user presses
a key on the row they took; (b) infer it from the panel disappearing, which is fragile;
(c) detect the already-propagating rune, which the game highlights (patch notes: "Added
a highlight to the Rune that will be propagated"; the version is unsourced, AUDIT R-24).
(c) is the most promising and the least investigated. **Difficulty: M.**

### 5. Weighted row recommendation

One blended score per row: the reward price plus the weights of the new, not-yet-carried
gilded runes in it, so the "take worse currency now for a better rune" trade-off is one
signal. No authoritative rune-value source exists (the source project shipped
hand-authored, user-editable weights too); the selected preset's groups are the place to
start, tuned from play. **Ships last:** it reads gilding through Feature 4, and gilding is the
weak point, so a blended score on an unreliable flag would recommend exactly the wrong
row. **Difficulty: M.**

### Not recommended now

- **Community-sourced weight data.** None exists.
- **Automatic chain-boundary detection** from the log: a manual reset is far cheaper.
