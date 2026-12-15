# poe2pricer
https://github.com/saxe78/poe2pricer · analysed at 5e5c53c (2026-12-08)
License: MIT (original code only; `data/` is game art and text extracted from the game files, not reusable) → ideas only unless the owner agrees otherwise
Stack: C# / .NET 10, WPF + DirectComposition overlay, Windows.Graphics.Capture, in-process Windows.Media.Ocr, OpenCvSharp template matching, Velopack updater

Scope: read in two halves (screen reading, Expedition, Ritual and stash; Rumours,
trade prices, app shell, data and release), about 24k lines in all. Paths are relative to
`src/Poe2Pricer.Core/` unless they start with `src/`, `data/`, `tools/` or `.github/`
(theirs) or `main/`, `renderer/`, `notes/` (ours). No agent-instruction files in the
repo. Nothing was built or run, so their accuracy claims are unverified here.

## In one paragraph

A continuous, hotkey-free Windows overlay, at release 1.5.1 against game 0.5.5f. It
watches the game window and puts poe.ninja prices next to what it recognises: the
Expedition remnant list (with rune chain tracking), the Ritual favour grid, special
stash tabs, the Island Rumours panel (community ratings, collected over re-rolls), and
a live trade price on waystone and tablet tooltips. Every panel is found by a piece of
the game's own artwork. Text isn't used for that, and nothing needs calibrating. All
measures are constants at a 1440-px reference height. It is the most mature of the
tools analysed so far: every threshold in `Tuning.cs` carries its measured reason, as
our comments do. Two findings matter most for us. Its gilding test uses a different
gold band from ours and drops the both-edges rule we rely on. And it shows that the
client log gives a usable "new map" signal, which our mechanic doc says does not exist.

## Features

### Expedition price check (remnant list)
- How they do it: finds the list by a corner of the parchment page
  (`RemnantReader.cs:30-47`), OCRs the full row width and keeps only lines ending at
  the right edge, so rune glyphs read as noise (`:96-110`). Counts tolerate OCR slips
  such as "lx" (`:99`). A row's identity is its grey-level picture, not its text, since
  OCR text varies with scroll position (`RowPicture.cs:6-60`). Scrolled views are
  stitched so an arrow can point at a best reward that is out of view
  (`RemnantList.cs:25-95`). Fuzzy name matching forgives about one edit per 8 letters
  but never a changed number (`Market/PriceBook.cs:16, 80-85`).
- How we do it today / what we lack: hotkey, one screenshot of a calibrated region, one
  OCR pass through a PowerShell subprocess. No scroll memory, no off-screen arrow.
  They have no calibration. We do, and calibration is the source of our "over-wide
  region gives zero rune rows" failure.
- Proposed verdict: skip scroll memory and the arrow, which need continuous scanning.
  Take the "numbers must agree" matching rule, which is trivial. Picture-based row
  identity is a possible way to do C1 if we ever need rows to keep their identity
  across frames.
- Owner's verdict:

### Gilded ("crowned") rune detection
- How they do it: tiles sit on a fixed grid from the located list (`Tuning.cs:783-786`).
  The tile row is slid ±12 px to the best rune fit, because OCR y-centres drift
  about 7 px (`Runes/RuneBook.cs:174-176, 222-250`). A tile is crowned when the gold
  share of its 4-px frame ring, searched within ±3×±6 px through an integral image,
  is ≥ 0.14 (`RuneBook.cs:420-470`). Gold is hue 12–28 and saturation ≥ 125. Their
  measurements: crowned 0.19–0.60, plain ≤ 0.09, brown frame hue 9–11, and the glow a
  crowned tile casts on its neighbour is pale gold at saturation 115–129, against
  134–179 for the painted frame (`Tuning.cs:812-823`). They tried "gold on both
  sides" and dropped it, because it lost real crowns on the first tile of a controller
  row (`Tuning.cs:824-828`, `RuneBook.cs:416-419`). They handle a row with no crown, a
  crown on the relic's fixed-rune tile, and two crowns from "Double or Nothing".
- How we do it today / what we lack: `main/src/vision/expedition-runes/panel-detector.ts:120-160`
  uses gold hue 20–32 and gold saturation ≥ 100, plus a both-edges cage rule. It scores
  87/87 on our fixtures, yet in play gilding works only "sometimes" (`notes/expedition/README.md`). Three
  divergences are worth measuring:
  - Our hue floor of 20 would miss their measured gold at 12–19.
  - Our saturation floor of 100 sits below their neighbour-glow band, and our notes
    record a neighbour-bleed false positive.
  - Our both-edges rule is the one they abandoned.

  The capture paths differ, so these are leads, not facts.
- Proposed verdict: take, as a measurement under C2 / ROADMAP §2, not a port. Plot hue and
  saturation for real crowned frames, plain frames and neighbour glow (hovered rows
  included) on our fixtures. Test sat ≥ 125, a hue floor near 12 and a single-ring
  share with offset search against the both-edges rule. Change nothing until failing
  fixtures exist.
- Owner's verdict:

### Rune identity per tile
- How they do it: normalised correlation of each tile against the game's own 33 rune
  sprites. The "ink" is distance from the tile's median parchment colour, boosted by
  saturation for gold runes. A match needs ≥ 0.40 and a lead of ≥ 0.06
  (`RuneBook.cs:174-195, 372`, `Tuning.cs:830-847`).
- How we do it today / what we lack: identity from the recipe table via OCR text
  (37/52 against the playground's dHash at 3/52). Theirs isn't dHash and apparently works,
  but it needs extracted game sprites, which we can't ship.
- Proposed verdict: skip; cross-ref ROADMAP §9. Revisit only if a recipe ever fails to
  name the crowned rune, since tile matching gives an answer that doesn't depend on OCR.
- Owner's verdict:

### Rune chain and "already carried"
- How they do it: each chosen remnant adds a link: the runes on its crowned tiles.
  The choice is the row under the mouse or controller cursor when the list closed. Esc
  (through a keyboard hook that only reports it, `src/Poe2Pricer.App/KeyboardHook.cs:9-12, 52`)
  or the gamepad cancel button marks a cancel. A link is "provisional" without a
  readable cancel (`Windows/RemnantGameWindow.cs:76-160`). A crowned tile already in
  the chain gets a ✗ (`:651-665`), and each rune has a user-set class with a coloured
  dot. **The chain resets on a new map instance** taken from the client log's
  `Generating level N area "X" with seed S`. The same area and seed keeps it, and
  hideouts, towns and Kingsmarch don't break it. A logbook is one expedition
  (`Runes/RuneChain.cs:131-165`). Maps with several expeditions are split by reading the
  explosives counter with template-matched digits, because Windows OCR misreads its "/"
  about a third of the time (`Runes/ExplosivesReader.cs`, `Runes/CounterDigits.cs:6-17`).
- How we do it today / what we lack: not built (C5). `notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md:333`
  calls a run's start signal "an open problem". That is wrong for maps: we already
  parse area level and seed (`renderer/src/web/client-log/client-log-parser.ts:226-227`).
  A map instance isn't quite an expedition, though; the counter covers the gap. We
  scan only on a hotkey, so "which row was chosen" needs another way. Options: a
  marking hotkey, or, after the hotkey, a cheap pixel poll until the panel closes,
  taking the last hovered row and treating Esc (uiohook-napi, which we already carry)
  as a cancel.
- Proposed verdict: take into C5: reset on map instance, the hideout/town rule, the
  logbook case, and the ✗ on already-carried crowned runes. Skip the counter reader,
  which only serves multi-expedition maps; a manual reset will do. Rune classes are
  C6 in spirit. Correct the mechanic doc's point 5.
- Owner's verdict:

### Ritual (Favours) window
- How they do it: located by the tribute-bar frame art, with the keyboard and controller
  layouts 55 px apart (`FavoursLocator.cs:6-32`). It's a fixed 12×10 grid; each cell is
  template-matched against a 42 MB catalogue of item art from poe.ninja / the CDN
  (`Recognizer.cs:62-110`, adapted from poe2-ritual-checker, MIT). Greyed omens that
  share art are named from their tooltip (`OmenGroups.cs`). A re-roll is spotted by the
  reroll counter changing (`RerollCount.cs`), cells are remembered across frames
  (`CellMemory.cs`), and cells under a popup are skipped (`OccluderDetector.cs`).
- How we do it today / what we lack: nothing. ROADMAP §13 asks how to name icon-only
  items. This tool answers: image matching plus a lot of state handling.
- Proposed verdict: cross-ref ROADMAP §13. Record the answer and its cost (asset set,
  per-patch catalogue refresh, grey omens, occlusion). See also
  [poe2-ritual-checker](poe2-ritual-checker.md), the original.
- Owner's verdict:

### Special stash tabs
- How they do it: each special tab (orbs, essence, breach, delirium, expedition, ritual,
  abyss, tablets, socketables) has a fixed slot table (`data/ui/stash-tabs.json`), so
  position names tiered currency with identical art. The tab is recognised by its
  background art, filled slots by icon comparison (`StashTab.cs`,
  `Windows/StashGameWindow.cs`, `StashIdentifier.cs`). Prices are per unit.
- How we do it today / what we lack: nothing. We price one hovered item at a time.
- Proposed verdict: skip. It's a new product area; the slot tables need re-measuring
  every patch (ROADMAP §6), and it isn't a stated goal.
- Owner's verdict:

### Island Rumours: reading the lines
- How they do it: the panel is found by two title-bar art pieces, not its text
  (`Rumours.cs:512-586`). Lines are matched **as pictures first**: ink
  intersection-over-union at a few pixels of shift. Same line scores 0.86–1.00 and
  different lines 0.14–0.27 (`RumourShapes.cs:7-37`). References are every known text
  pre-rendered in the game's hand, plus lines the game actually showed, remembered once
  named (`:40-49`). OCR is only a fallback (several scales, LCS similarity ≥ 0.5 with a
  lead ≥ 0.1, `Rumours.cs:447-465, 692-698`), skipped in non-English clients where it
  produced wrong rumours. The 20 texts and their islands are built in, from the game's
  tables (`RumourTexts.cs:14-36`).
- How we do it today / what we lack: nothing built. ROADMAP §5 frames the spike as
  "can Windows OCR read the handwriting?" and sketches it renderer-only, with no
  OpenCV. Their comments, and the earlier notes, say OCR can't read it reliably. A closed
  set matched by shape can, and that needs pixels, so it belongs in the worker.
- Proposed verdict: cross-ref ROADMAP §5. Reframe the spike to "does ink overlap against
  a remembered or rendered line separate cleanly?". A cheaper first step is OCR
  with a closed-set fuzzy match. Cross-check our 19 staged texts against their 20.
- Owner's verdict:

### Island Rumours: ratings, own notes, expedition tier, collecting over rolls
- How they do it: ratings are fetched at runtime, never shipped: a community page
  scraped by regex, with a public sheet CSV as fallback (`Rumours.cs:39-43, 162-192`).
  Own ratings and notes sit in a separate file laid over the community table, and an
  unreadable file is backed up, never overwritten (`:250-353`). A correction map fixes
  two island names the sheet swaps (`:219-233`). The **expedition tier** is the mean of
  editable tier weights over the island's rumours (`Islands.cs:204-236`). The panel
  shows three rumours, and moving an inventory item re-rolls them. They fingerprint the island
  by the sea-chart dots around the ship marker (`IslandMarks.cs`, the largest piece), count
  a roll only when the three lines change, and call the island probably complete
  once a miss-probability bound falls to 5% (`Islands.cs:44-91`). The README admits
  that dragging the Atlas can split one island into two.
- How we do it today / what we lack: nothing. ROADMAP §5 already separates facts from
  opinion so ratings stay editable, which matches their overlay file.
- Proposed verdict: take the design inside §5 (own-overlay file, weight-mean tier,
  name-correction table, roll counting and completeness maths). Check our staged names
  against the swap they found. Island fingerprinting comes later, if at all; a manual
  "new island" reset is the light first cut. Skip the HTML scrape.
- Owner's verdict:

### Live trade price on waystone and tablet tooltips
- How they do it: a cheap title read decides whether a tooltip is a waystone or tablet;
  only then is the body OCR'd (three variants, merged; `Windows/TooltipGameWindow.cs:9-21, 140-149`).
  It is priced only while the inventory is open and the item is identified. The query
  uses the closest saved profile's vocabulary with the item's values lowered by a
  **percentage** tolerance (`Waystones/TradeQuery.cs:14-58`, `Market/Tolerance.cs:3-13`).
  Alt+D asks for the exact item. Instant-buyout listings only, never "any" status,
  because offline listings dragged prices down. The price is the **second cheapest when
  four or more are priced** (`Market/TradeClient.cs:34-44, 211`). Rate limits are learned
  from headers with one slot kept spare. A 4xx pauses that query only (a stale stat id
  after a patch); a 5xx, 405 or network error pauses everything for 60 s, doubling to
  10 min (`:113-128, 274-343`). Only complete answers are cached. The status line tells
  "no listing" apart from "not asked: busy" (`Market/ITradePrices.cs:17-21`).
- How we do it today / what we lack: our hotkey price check works from the real item text,
  which is exact where theirs is heuristic. It has a header-driven rate limiter
  and a 300 s cache. Not seen in ours: the per-query versus site-wide failure split
  with backoff, an outlier rule, and the busy versus no-listing wording. Not verified
  how we behave under repeated 5xx or 405.
- Proposed verdict: skip the hover price, which needs a screen-reading loop. Take
  the robustness ideas next to C10: failure split and backoff, cache only complete
  answers, and say why nothing was shown. Keep the second-cheapest rule as a note.
- Owner's verdict:

### Waystone/tablet profiles and the stash-search builder
- How they do it: a profile holds tier range, minimums, corrupted state and and/or/not mod
  groups. From it they build the game's stash-search text, a trade query and the
  live-price vocabulary. The search builder takes the shortest fragment of each mod line
  that no other line contains, within the 250-character limit, with digit-wise "at
  least N" classes (`Waystones/SearchRegex.cs:10-209`). It was written clean-room, from a
  description of behaviour only. Mod lists come from the game's tables plus trade stat ids.
- How we do it today / what we lack: `renderer/src/web/stash-search/WidgetStashSearch.vue`
  holds saved strings only and has no builder. The ExilePact2 note proposed a builder.
- Proposed verdict: cross-ref CANDIDATES. This is a second source for a "waystone /
  tablet stash-search builder" entry. Skip the profile-priced trade refresh, since our
  trade UI already filters per mod.
- Owner's verdict:

### Price source handling (poe.ninja, icons)
- How they do it: ETag revalidation, 1 s spacing. A body of the wrong shape (an HTTP
  200 login page) never replaces a good cached copy, and on any failure the old copy
  is used (`Market/NinjaClient.cs:15-48, 165-227`). One exchange rate (Currency's)
  converts everything, because slower categories lag by several percent
  (`Market/PriceBook.cs:44-46`). "~" marks fewer than five offers. Downloaded art is
  header-checked and decoded by the OS, not OpenCV, which keeps network data away from
  the image parser (`Market/IconStore.cs:78-86`).
- How we do it today / what we lack: poe.ninja through our proxy (`main/src/proxy.ts`,
  `renderer/src/web/background/Prices.ts`). Not checked: ETag, keep-last-good,
  single rate.
- Proposed verdict: cross-ref C10. Add shape validation before replacing the cache,
  keep the last good copy, and use one rate for all categories.
- Owner's verdict:

### App shell and release
- How they do it: the overlay is excluded from capture so it never reads its own labels.
  It once caused flicker on Windows 10 (`src/Poe2Pricer.App/OverlayWindow.cs:11-17`).
  Foreground changes come by event hook, not polling (`ForegroundWatcher.cs`). It reads
  the game's options file for popup size, text size and language, as we do
  (`GameConfig.cs`), and the patch number from the client log to warn when it differs
  from the tested version (`tools/game_version.py`). There's a diagnostics key that
  saves the screenshot plus every reader's output with user names scrubbed from the
  paths, and a headless render of the overlay onto a stored screenshot. The release
  workflow runs on a tag, pins actions by SHA, restores packages in locked mode, checks
  the tag matches the version file, and writes SHA256SUMS into a draft release
  (`.github/workflows/release.yml:11-102`).
- How we do it today / what we lack: our release workflow is already stronger
  (separate write job, provenance attestation, fork-identity check). We have no
  game-version tripwire, no diagnostics bundle and no gamepad input.
- Proposed verdict: already-have for release. Cross-ref ROADMAP §6 for the
  game-version tripwire and ROADMAP §1/§2 for the diagnostics bundle and headless
  render, which would supply the failing gilding frames §2 lacks. Watch for
  self-capture if we ever scan continuously. Skip the rest of the shell.
- Owner's verdict:

## Ideas worth stealing (not features)

- **Anchor by artwork in a height band, normalise to one reference height**
  (`Anchor.cs:6-30`, `GameView.cs:6-12`). This could replace region calibration (C4,
  C13). The game scales art with height but re-lays text, so text anchors fail across
  sizes.
- **Slide the tile row to the best fit** instead of trusting OCR y. Our join by
  vertical position may suffer the same ~7 px drift. Worth measuring.
- **Cheap glance, expensive follow**: capture only a small area at high rate, the full
  read rarely (`OverlayEngine.cs:756, 977-985`). Relevant to C7 and ROADMAP §4.
- **In-process OCR with a one-at-a-time lock** (`TitleReader.cs:27-47`). Ours spawns
  PowerShell per call; a persistent helper is the same win (ROADMAP §4).
- **Opt-in evidence capture** that keeps the newest N per kind (`OverlayEngine.cs:388-424, 912`).
  Screenshots can show names, so mind the privacy rules.
- **Shape before text** for closed vocabularies in unreadable fonts, learning the
  exact lines once seen (`RumourShapes.cs:40-49`).
- **Refuse to decide on thin evidence** and retry once the panel rests (minimum 30
  points, `Windows/RumourGameWindow.cs:51-58`). The same shape as C9.
- **Digits from the game's own glyphs** when OCR mangles numbers
  (`NumberGlyphs.cs`, `Runes/CounterDigits.cs`).

## Not relevant to us

WPF/DirectComposition overlay, tray, Velopack, Windows.Graphics.Capture and GDI paths,
the OCR language install (DISM via UAC), German and Russian UI, gamepad polling
beyond its confirm/cancel use, the Ritual cell memory and occluder logic unless we
take that route. The `data/` catalogue, rune sprites, rumour shapes and mod lists are
the game's text and art; don't copy them.

## Safety notes

- Endpoints (all HTTPS, fixed): poe.ninja, web.poecdn.com, www.pathofexile.com
  (trade, no session), a community rumour-ratings page and a public Google Sheets CSV,
  api.github.com / github.com for updates. No telemetry, input injection or memory
  reading found.
- It holds a low-level keyboard hook that sees every key, swallows only bound keys and
  stores nothing. It reads the game's options file and `Client.txt`. It writes a per-user
  Run key for autostart, and runs `dism.exe` from System32 by full path through UAC to
  add the OCR language.
- The release workflow looks clean. `vpk` is installed by version without a hash, and
  the binaries are unsigned (as their README says). The Python tools run on the author's
  machine only and call the author's own extraction toolbox.
- The clone holds `obj/Debug` intermediates (no `bin/` output). They look like a
  design-time build by the editor's C# tooling, which runs MSBuild logic from the
  project, so they're worth checking against the read-only policy.
