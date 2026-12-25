# PoeAncientsPriceHelper
https://github.com/pedro-quiterio/PoeAncientsPriceHelper · analysed at acbff64 (2026-12-08)
License: MIT, Steve Jungman, on the owner's word (2026-12-10). Upstream has no LICENSE; the untracked one in the clone was created locally. See README.md.
Stack: C# / .NET 10, WPF settings + WinForms click-through overlay, in-process Windows.Media.Ocr, Windows Graphics Capture with GDI fallback, poe.ninja, SharpHook, Velopack

Scope: only the headline features were read (entry points and core logic), not the
whole codebase. Paths below are relative to `src/PoeAncientsPriceHelper/` in the
clone unless they start with `renderer/`, `main/` or `notes/` (ours).

## In one paragraph

A standalone Windows overlay that OCRs a calibrated region with in-process
Windows.Media.Ocr and draws poe.ninja prices beside each row of the Expedition
reward panel. It is the closest prior art to our price check, and very likely the
"prior C# price-check tool" that `renderer/src/web/expedition-check/price-match.ts` (replaced by `price-key.ts`, 2026-12-25)
says its matching ladder was ported from. Where it is ahead is around the OCR: a
pixel gate that decides "panel open?" without OCR, per-row stabilisation across
scans, localised clients and an Island Rumours overlay. It has no rune identity or
gilding, so nothing overlaps our succession-rune tracking. Its rumour reader is
direct evidence for the open question in ROADMAP §5.

## Features

### Expedition price overlay
- How they do it: `ScanEngine.RunLoopAsync` (ScanEngine.cs:91) captures, then
  `OcrScanner.Scan` (OcrScanner.cs:156-170) crops off the left 30% icon column,
  inverts to dark-on-light (`Preprocess`, OcrScanner.cs:437) and integer-upscales
  (`GetSafeUpscaleFactor`, OcrScanner.cs:249) before OCR. Lines are cleaned of
  stack/quantity noise by regex (OcrScanner.cs:37-82) and resolved exact → prefix →
  fuzzy 0.84 (`BuildPriceRows`, ScanEngine.cs:604). Five poe.ninja categories are
  fetched in parallel every 30 min; a failed fetch keeps the last good snapshot and
  retries every 30 s (PriceRepository.cs:32-45, 95-110); a user JSON can override
  prices (PriceRepository.cs:231).
- How we do it today / what we lack: same matching ladder (`price-match.ts`, since replaced by `price-key.ts`) and
  much the same cleanup (`parsing.ts`), minus Cyrillic/CJK. We OCR the crop raw
  (`main/src/vision/WindowsOcr.ts` → `windows-ocr-recognize.ps1`); `notes/expedition/EXPEDITION_CHECK.md`
  says no preprocessing is needed, but that was validated on our English test
  captures only. We lack the keep-last-good/fast-retry price fetch (we ride on
  upstream's `Prices.ts`) and a price override. Core is on par; theirs is more
  defensive on edge inputs.
- Proposed verdict: already-have for the core. An invert+upscale A/B on our fixtures
  is a cheap hypothesis test, but the price check "must keep working" and works
  now, so only if a real misread shows up. Skip the override file
  (`EXPEDITION_PRICE_SOURCES.md` already plans poe2scout).
- Owner's verdict:

### Panel-open detection without OCR
- How they do it: `ListDetector.SampleAverage` (ListDetector.cs:19) averages a 12×5
  pixel grid in the right part of the region; the gate opens above brightness 100 and
  closes below 80 (hysteresis, ScanEngine.cs:~170-180). OCR only runs while open, and
  a confirmed panel also closes after ~3 passes with no priced row, for closes into
  bright scenes. Idle poll 300 ms. Their own comments record ambient light reaching
  105 vs a real panel's 101, so OCR confirmation is still required.
- How we do it today / what we lack: we detect the panel only through OCR
  (`confirmsPanel` and empty-poll counting in `WidgetExpedition.vue`), idle poll 3 s,
  each tick a screenshot plus ~300 ms PowerShell OCR. A pixel pre-filter would react
  faster and cost less; whether our panel separates by brightness is unmeasured, and
  their 101-vs-105 number says it can be marginal.
- Proposed verdict: cross-ref ROADMAP §4 (option A, skip OCR when pixels are
  unchanged) — prior art for a cheap pre-OCR check, measured first, not new work.
- Owner's verdict:

### Row stability (slot locking, stack memory)
- How they do it: `MergeReads` (ScanEngine.cs:872) keeps one slot per screen row,
  matched by Y within 20 px. An exact read locks a slot at once; a fuzzy one needs
  two agreeing reads. Locked slots survive OCR misses, stack counts are remembered
  1.5 s so a dropped "Nx" doesn't flip to unit price, two or more locked slots
  changing at once means a new panel (reset just those), and slots evict after 3
  unmatched passes.
- How we do it today / what we lack: nothing equivalent — every poll re-parses and
  re-prices from scratch, so one bad read can briefly show a wrong or missing price.
  How often that happens is unmeasured. It would be renderer-only logic keyed on the
  `y`/`height` fractions we already carry per line.
- Proposed verdict: take — the idea most directly hardening the feature that must
  keep working. Reproduce the flicker on recorded OCR sequences first.
- Owner's verdict: take (2026-12-08) → [CANDIDATES.md C1](CANDIDATES.md#c1-row-stability-for-the-price-check)

### Localised clients
- How they do it: per-language JSON maps item names to English price keys
  (`NameTranslator.ForLanguage`, NameTranslator.cs:56); the OCR language follows the
  game language (OcrScanner.cs:140); Cyrillic/CJK OCR fixes; six community locales
  and a how-to (`docs/adding-a-language.md`).
- How we do it today / what we lack: OCR language follows the user's installed
  packs; matching is English-only.
- Proposed verdict: skip for now — large, not our audience. If ever wanted, start
  from upstream EE2's own item translation data.
- Owner's verdict:

### Uncut gem pricing
- How they do it: `TryResolveGemKey` (ScanEngine.cs:813) builds a type+level key and
  shows "?" when the level is unreadable rather than guessing; "Skill Level N:" rows
  priced by level (ScanEngine.cs:762).
- How we do it today / what we lack: same logic in `parsing.ts`
  (`resolveGemKey`, `looksLikeGemReward`), and ours also uses the gem form as a
  panel-open signal.
- Proposed verdict: already-have.
- Owner's verdict:

### Island Rumours overlay
- How they do it: separate loop (`RumourScanEngine`). About once a second it OCRs a
  small magnified region around the Atlas "WORLD"/"ATLAS" label and only then OCRs
  the full frame. `RumourPanelDetector.Detect` (RumourPanelDetector.cs:42) finds the
  panel by its text signature (header "Island Rumours", footer "Requires …
  Expedition Logbook"). `RumourRepository.Resolve` (RumourRepository.cs:106) matches
  exact → prefix (names are truncated with "…") → fuzzy 0.84, then a "skeleton"
  fallback that collapses glyphs the stylised font confuses (n/m/u/w, r/v, i/l/j/t,
  o/e/c, a/4; `NameNormalizer.Skeleton`, NameNormalizer.cs:111), accepting a weak
  match only with a clear margin over the runner-up. A stabiliser changes a row only
  after two consecutive different reads. ~19 bundled rumours, optional refresh from a
  community sheet (RumourRefresher.cs).
- How we do it today / what we lack: nothing built. ROADMAP §5 plans exactly this and
  names "can Windows OCR read the handwritten rumour font?" as the deciding spike.
  This tool answers it as far as prior art can: readable with the same engine, but
  lossy enough to need the glyph-confusion fallback. §5's sketch assumes the small
  closed vocabulary lets thresholds loosen; their experience is that garbling defeats
  plain edit distance first. Their bundled data has the §6 staleness problem.
- Proposed verdict: cross-ref ROADMAP §5 — feed in the spike evidence, the
  panel-signature detection, the cheap Atlas gate and the skeleton matcher. §5's
  "spike on our own captures first" step still stands.
- Owner's verdict:

### Ritual chime
- How they do it: OCRs a user-drawn region for the tribute counter "N/M"
  (`RitualCounter.TryParse`, RitualCounter.cs:27), arms at 0/M and plays a sound once
  at M/M (RitualCounter.cs:62).
- How we do it today / what we lack: no ritual feature.
- Proposed verdict: skip — different mechanic, not on the roadmap; trivial to add
  later on the same OCR-region shape.
- Owner's verdict:

### Scroll-following (experimental, opt-in)
- How they do it: fingerprints rows between passes and estimates vertical scroll
  (`VerticalScrollMatcher.Match`, ScrollTracking.cs:60; `ScrollTrackingSession`,
  ScrollTracking.cs:87) so prices follow a scrolling list.
- How we do it today / what we lack: no scroll handling; whether our panel scrolls
  often enough to matter is unmeasured.
- Proposed verdict: skip — large and experimental even there; row stability gets
  most of the benefit.
- Owner's verdict:

## Ideas worth stealing (not features)

- A cheap pixel gate before OCR, plus a "panel gone" signal that doesn't depend on it.
- Treat a missed OCR read as "no information", not "different item": a miss doesn't
  reset a pending match streak (end of `MergeReads`).
- A dismiss latch that releases on content (the dismissed items disappear, or a new
  priced item appears) rather than on a timer (ScanEngine.cs:~190-230).
- Pause on focus loss with a 1 s grace, distinguishing "game closed" from a transient
  window miss (changelog 3.7.0, 3.12.0). Compare with our foreground gate in
  `Shortcuts.ts` before acting.
- Keep-last-good price snapshot, published atomically, with a short retry on failure.

## Not relevant to us

Velopack installer/auto-update, themes, tray, credits; the WGC capture backend (we
capture through electron-overlay-window); the IPv4/IPv6 connection race and the .NET
mouse-hook stutter fix; their calibration overlay (we have our own region UI).
