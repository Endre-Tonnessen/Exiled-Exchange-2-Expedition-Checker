# Trim the dependencies — less code is safer code

Moved out of `ROADMAP.md` §19 on 2026-12-15 to keep that file a short plan. The section keeps its number there, with its status and the owner's decisions; this file holds the detail. `§N` below means a ROADMAP section.

Owner's request (2026-12-10): check whether every package is actually needed, and drop
what isn't. Each package is code that runs on the owner's PC or in the build, and a
supply-chain risk on every bump.

**Audited 2026-12-11: `notes/DEPENDENCIES.md`** holds the per-package record (why,
ships or not, how far behind, advisories and when they would apply). Outcome:

1. **Done:** eslint no longer ships (`app.asar` 59.4 → 37.4 MB; LOCAL_DIVERGENCE row
   15), and the two unused packages are removed. Everything else is used.
2. **Not now (owner):** replacing single-use packages (`dot-prop`, `object-hash`,
   `animate.css`, `fast-deep-equal`, `sockette`) edits upstream files.
3. **Size:** packages aren't the size (all under 2 MB of a 379 MB app; Electron is
   ~290 MB). Tried and reverted (owner): Chromium translations en-US only (−45 MB) and
   dropping the source map (−5.4 MB); neither was worth a fork-only packaging
   difference. Kept: game data for all languages, `electron-devtools-installer`.
4. **Next: bump Electron** (40 → 45; 40 most likely gets no security fixes since
   2026-06-30). The weightiest security item and the riskiest change: check
   `electron-overlay-window` (5.x needs Electron ≥ 35), `uiohook-napi`, the vision
   worker and the packaged build, then a play test. Its own plan and branch.
5. **Watch:** Vue 3.2.37 and vue-i18n 10 carry advisories that don't apply to how the
   app uses them (DEPENDENCIES.md lists the conditions); bump with upstream.

**Not worth it:** swapping large frameworks (Vue, Tailwind, Electron) or the native
hook modules; the overlay needs them. A smaller runtime (Tauri/WebView2) would rewrite
upstream's whole host side. §20 weighs that properly.
