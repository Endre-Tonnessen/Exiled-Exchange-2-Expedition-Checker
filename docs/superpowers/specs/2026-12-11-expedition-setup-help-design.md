# Expedition widget: setup help and failure messages — design

Short design (small change). Owner-approved direction 2026-12-11.

## Why

The owner sets up and plays the Expedition price check alone, in game. Today a
misconfigured setup fails silently: an OCR failure (e.g. no Windows OCR language
pack, FINDINGS W8) is only written to the log, and every "found nothing" case shows
the same `:no_data` text. The goal is that the widget says what went wrong and what
to do, in the widget and the settings panel, without the guide.

## Goals

1. **OCR failures reach the widget.** A failed OCR press shows the error text
   (the PowerShell bridge's message already names the Windows Settings path for the
   language pack) instead of nothing. Applies to hotkey and continuous scans.
2. **"Found nothing" says why.**
   - No reward text in the region → "No reward text in the region — is it over the
     Combinations panel?"
   - Rune tracking on, prices found, zero rune rows → "Prices found but no rune rows —
     the region may be too wide; draw it loosely with plain background to its right"
     (R32 and the over-wide case in CLAUDE.md). With rune tracking off this case
     can't be detected (no detection runs); that is accepted.
3. **Static setup tips in the expedition settings**, beside the region controls:
   three short lines on drawing the region, plus an OCR status line from the last
   scan ("OCR: English" or the last error). The guide's step stays; it may later
   shrink to a link.
4. **ROADMAP §4:** add "speed up OCR" as later work (owner, 2026-12-11).

## Non-goals

- No first-run walkthrough, arrows or "?" button (ROADMAP §17 options B/C; revisit
  if the static tips prove too little).
- No OCR speed work now.
- No change to detection or pricing logic.

## Constraints

- The price check must behave identically (timing, accuracy) — messages are added
  around it, not in it.
- `trackRunes` off ⇒ no detection work (the off-switch stays on the request).
- A failing test before each fix; tests ≠ in game — state which.
- Upstream files: additive changes; update `LOCAL_DIVERGENCE.md` if one is touched.

## Approaches considered

- **A. Static tips in settings + messages in the widget** — picked: always visible,
  cheap, never in the way during play.
- B. First-run walkthrough with arrows — friendlier once, much more work, little gain
  for a single player already set up.
- C. "?" button on the widget — more overlay clutter, duplicates A.

## Decided

- OCR errors travel to the renderer as an event (new `MAIN->CLIENT::ocr-error`, or an
  `error` field on `ocr-text` — builder's call) and show as the widget's empty state,
  using the existing showScanAck timing.
- `engineLanguage`, already returned by the bridge, is passed through so settings can
  show it.

## Left to the builder

- Exact wording (short, plain), i18n keys alongside the existing `:no_data`.
- Whether the settings OCR line needs a "Test OCR" trigger or the last scan suffices
  (start with last scan; the renderer-initiated scan in `Shortcuts.ts` exists if a
  button proves needed).

## Work groups (one branch each off `feat/expedition-refactor`)

1. `fix/expedition-ocr-errors` — goal 1 (+ engineLanguage pass-through).
2. `feat/expedition-empty-reasons` — goal 2.
3. `feat/expedition-setup-tips` — goal 3, plus FINDINGS (B13/B14 verified in game,
   W8 status) and ROADMAP §4/§17 notes.

Then a portable test build in `W:\outbox` per RELEASING.md.
