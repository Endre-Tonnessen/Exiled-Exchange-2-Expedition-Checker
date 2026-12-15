# Leaving Electron — or not: a native sidecar first

Moved out of `ROADMAP.md` §20 on 2026-12-15 to keep that file a short plan. The section keeps its number there, with its status and the owner's decisions; this file holds the detail. `§N` below means a ROADMAP section.

**The pain:** Electron makes the UI easy (Vue + Tailwind) but OS-level work awkward
and slow. OCR goes through a spawned PowerShell script: a scan costs ~300 ms of wall
time, of which the OCR engine is ~18 ms (`notes/expedition/EXPEDITION_OCR_PERFORMANCE.md`
§1). Screen capture can't take a region (same doc, option D). Electron alone is
~290 MB of the 379 MB app (§19).

**What the analysed tools use** (`notes/prior-art/README.md`):

| Stack | Tools |
| --- | --- |
| C# / .NET, WPF + Windows.Media.Ocr + OpenCvSharp | PoeAncientsPriceHelper, RuneshapePriceChecker, poe2pricer, poe2-ritual-checker |
| Tauri 2 (Rust) + Svelte | ExileCompass, ExilePact2 |
| Go + Wails + Svelte | MrW Overlay (Windows.Media.Ocr) |
| C++20 + Dear ImGui | RuneHelper |
| Electron + TypeScript | XileHUD, us |

Small OCR/vision tools go C#; tools with a rich UI keep a web UI on a native back end.

**Alternatives, if the host were replaced:**

- **Tauri 2 (Rust + WebView2): the best fit.** The Vue/Tailwind renderer moves over
  nearly unchanged; only IPC changes. The `windows` crate calls `Windows.Media.Ocr`,
  `Windows.Graphics.Capture` (region capture) and keyboard hooks directly, without
  PowerShell. It uses the system WebView2 instead of bundling Chromium. Costs: learning
  Rust, and WebView2 quirks with transparent click-through windows (ExileCompass and
  ExilePact2 show they can be handled).
- **C# / .NET (WPF, WinUI 3, Avalonia):** the best Windows integration and the most
  PoE2 prior art, but the UI becomes XAML, which is slower to build than Tailwind.
- **Go + Wails:** the same model as Tauri with an easier language; reaching WinRT
  from Go (COM wrappers) is clunkier.
- **C++ or Rust with ImGui/egui:** the fastest, but rich panels (trade results,
  settings, the quest tracker) are painful to build. Suits a HUD, not this app.
- **Python (Qt):** prototypes only.

**Hard limit, any stack:** an external transparent window only. No DirectX hooks and
no memory reading: GGG treats injection as cheating.

**Why not rewrite:** most of the app is upstream's item parser, stat translations,
trade-query builder and per-league data, which upstream keeps current every league. A
rewrite means porting all of that and then maintaining it alone, losing the cheap
release-tag merges (`LOCAL_DIVERGENCE.md`). For a one-player tool that upkeep costs
more than the port.

**Rough plan, cheapest first:**

1. **Measure.** Time the Electron-side crop/encode/write separately from the
   PowerShell call (the unmeasured half in the performance doc §1).
2. **Native OCR sidecar.** A small resident exe (Rust or C#) that main starts once
   and talks to over stdin/stdout with framed JSON plus raw Gray8 bytes. It calls
   WinRT OCR directly. This is the performance doc's options B + C in one, without
   PowerShell; the doc estimates ~30–50 ms per call. It needs crash restart, shutdown
   with the app and a timeout, and must keep the price check's behaviour identical
   (`CLAUDE.md`, the hard constraint). It replaces `WindowsOcr.ts` and the `.ps1`; it
   ships unpacked like the script does today.
3. **Move capture into the sidecar.** `Windows.Graphics.Capture` can take a region,
   which unblocks option D without patching `electron-overlay-window`.
4. **Maybe later, vision too.** The rune vision could move from the worker's OpenCV
   into the sidecar. Only worth it if step 2 proves the model; the worker works.
5. **Only then reconsider Tauri.** Once OS-level work lives in the sidecar, main is a
   thin shell (windows, tray, hotkeys, IPC), and swapping it for Tauri is a contained
   job that keeps the Vue UI. It still needs a home for upstream's main-side code;
   judge it then, not now.

**Language for the sidecar:** Rust if Tauri is the likely end point (the code moves
straight in); C# if not (the closest to the prior art, and WinRT OCR is simplest
there). Either adds a toolchain to the build and the release pipeline (§12).

**Not decided:** nothing here is started. Step 1 needs no decision; step 2 needs the
owner's language choice.
