# README Revamp Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rewrite `README.md` as a structured overview of the fork's features. Add two
quest tracker images, generated from dummy data by one command.

**Architecture:**
- A new dev scenario `showcase` replays an invented mid-Act-2 character through the real
  engine.
- A dev-only page, `renderer/showcase.html`, shows one quest tracker view of it per
  `?view=`.
- A Node script starts Vite and screenshots that page with a headless browser into
  `docs/reference-images/`.
- The README is then rewritten around the approved outline.

**Tech Stack:** Vue 3, TypeScript, Vite, Vitest, Firefox headless `--screenshot`
(Edge headless as fallback, see Task 3).

**Spec:** `notes/specs/2026-12-09-readme-revamp-design.md`

## Global Constraints

- Branch `feat/readme-revamp` off `feat/0.16.3-tonna.1`. Push it, but **do not merge it
  and do not open the PR until the owner has judged the README locally and approved it**
  (owner, 2026-12-09).
- No new dependencies (`package.json` gains at most one `scripts` entry).
- The showcase page must not be in the `vite build` output.
- Invented names only (`Testa`, as in the existing scenarios). No account or character
  names and no machine paths, in images or text.
- README: no mention of the .exe, checksums or the About page. Smaller changes are text
  only: drag widgets by their background, +/- stat matching on trade, magic-only tablets.
- Quest tracker images: Buffs and Full guide (Route tab) only; Compact is left out.
- No `Co-Authored-By` or agent attribution in commits or the PR (CLAUDE.md).
- Commands: `npx --no -- <tool>` only (CLAUDE.md).

## Review Focus

1. **The page renders after the load event** (data is fetched asynchronously). A
   screenshot taken at load would show "Loading…" or a blank panel. Task 3 checks the
   image content and switches browser if needed.
2. **Vite already running** on the chosen port, or a failed browser run: the script must
   fail with a clear message and always stop the Vite it started (Task 3).
3. **The scenario drifting when the data changes** (a Phase 4b data update): the
   scenario test asserts the view's shape, not fixed ids (Task 1).
4. **A view taller than the screenshot window:** the image gets cut off. Per-view sizes
   live in one table in the script, checked by looking at the output (Task 3).
5. **Privacy:** the new files must fall under the privacy tripwire (Task 1 adds
   `src/showcase` to `QUEST_TRACKER_PATHS`).

---

### Task 1: The `showcase` dev scenario

**Files:**
- Modify: `renderer/src/web/quest-tracker/dev/scenarios.ts`
- Modify: `renderer/specs/quest-tracker/support/privacy-scan.ts` (add `"src/showcase"` to
  `QUEST_TRACKER_PATHS`)
- Test: `renderer/specs/quest-tracker/scenarios-showcase.test.ts`

**Interfaces:**
- Produces: a `DevScenario` with id `"showcase"` and title `"README showcase (mid Act 2)"`
  in `DEV_SCENARIOS`. It's also usable from the widget's dev mode.

- [ ] **Step 1: Write the failing test** `scenarios-showcase.test.ts`. Load the data with
  `loadQuestDataFromDisk()`, build the scenario's lines, replay them through a
  `QuestEngine` and pass the result to `buildView` with
  `{selected: null, forgotten: [], settings: {showOptional: true, showLeague: false, collapseFinished: false}}`
  (check `ViewInput` for the exact shape). Assert:
  - `view.character === "Testa"`;
  - `view.route.act` is the name of `data.acts[1]`;
  - the route has a zone with `state === "here"` and at least one with `state === "ahead"`;
  - `view.compact.missed.length >= 1`, and every missed buff belongs to act 1;
  - Act 1's `buffActs` row has `collected >= 1`, and Act 2's has `collected >= 1` and
    `collected < total`.
- [ ] **Step 2: Run it.** `cd renderer && npx --no -- vitest run specs/quest-tracker/scenarios-showcase.test.ts`.
  Expected: FAIL, scenario not found.
- [ ] **Step 3: Implement.** Generalise the private `walkFirstAct` into
  `walkRouteAct(s, d, name, routeIndex, opts: {skip?: string; zones?: number})`, which
  walks the first `zones` zones of `d.route[routeIndex]`. Keep `walkFirstAct` callers
  working. The scenario:
  - walks all of act 1 while skipping its spirit buff (as `missed-buff` does);
  - then walks the first half of act 2's zones (`Math.ceil(n / 2)`);
  - receives each buff in its area along the way;
  - levels Testa up a few times on the way, so the header level is plausible.
- [ ] **Step 4: Run the test and the existing scenario and privacy tests.** Expected: PASS.
- [ ] **Step 5: Commit** — `Quest tracker: a mid-Act-2 showcase dev scenario`.

### Task 2: The dev-only showcase page

**Files:**
- Create: `renderer/showcase.html` (a copy of `index.html` whose script is `/src/showcase/main.ts`)
- Create: `renderer/src/showcase/main.ts`, `renderer/src/showcase/ShowcasePanel.vue`

**Interfaces:**
- Consumes: the `"showcase"` scenario (Task 1); `loadQuestData(browserFetchJson)`;
  `QuestTrackerSession` (`replay(lines)`, `engine`, `index`); `buildView`; `I18n.init("en")`.
- Produces: `http://127.0.0.1:<port>/showcase.html?view=buffs|guide`. When rendering is
  complete, it sets `document.body.dataset.ready = "1"` (the script and a human can both
  check it).

- [ ] **Step 1: `main.ts`.** Run `I18n.init("en")`, then mount `ShowcasePanel` with the
  i18n plugin. No `initConfig`, `Host` or `Data.init`.
- [ ] **Step 2: `ShowcasePanel.vue`.**
  - Builds the session from loaded data, with no-op deps, and replays the scenario.
  - Renders `QtHeader` and either `QtBuffs` or `QtGuide` (tab `"route"`), inside the same
    wrapper markup as `WidgetQuestTracker.vue`: `widget-default-style`, width `23rem`,
    no max-height.
  - Pulls in the Tailwind and font CSS the way `App.vue` does (`@tailwind` layers,
    `font.css`, fontawesome).
  - The page background is a dark neutral; that's the builder's call, but keep it the
    same for both images.
  - Header events are no-ops.
  - If a component injects something the page doesn't provide, provide a stub rather
    than editing the component.
- [ ] **Step 3: Check by hand.** `cd renderer && npx --no -- vite --host 127.0.0.1 --port 5199`,
  then open both URLs in Firefox. Expected: the panel shows Testa in Act 2, a missed buff,
  and the route with "here".
- [ ] **Step 4: Check the build.** Run `cd renderer && npx --no -- vite build`, then
  `grep -ril showcase dist/` (or the configured outDir). Expected: no match. Delete the
  build output afterwards if it isn't gitignored.
- [ ] **Step 5: Typecheck and lint** (`npx --no -- vue-tsc --noEmit`, `npm run lint`).
  Then **commit**: `README showcase: a dev-only page showing the quest tracker views`.

### Task 3: The screenshot script

**Files:**
- Create: `renderer/scripts/readme-images.mjs`
- Modify: `renderer/package.json` (add `"readme-images": "node scripts/readme-images.mjs"`)
- Create: `docs/reference-images/QuestTrackerBuffs.png`, `docs/reference-images/QuestTrackerGuide.png`

**Interfaces:**
- Consumes: the page from Task 2.
- Produces: `npm run readme-images` (run in `renderer/`) writes both PNGs.

- [ ] **Step 1: Write the script.**
  - One table `{view, file, width, height}` for the two images.
  - Fail fast if port 5199 already answers.
  - Spawn `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5199 --strictPort`.
  - Poll until it answers (timeout 30 s).
  - For each view, run the browser headless with a throwaway profile directory under
    the OS temp folder, the window size, and the output path.
  - Stop Vite in a `finally`; on Windows, kill the process tree (`taskkill /pid <pid> /T /F`).
  - Every external step gets a timeout and a non-zero exit on failure.
- [ ] **Step 2: Run it** and **look at both PNGs** (Read tool).
  - If they show "Loading…" or a blank panel, Firefox shot before the async render.
    Switch to Edge: `msedge --headless --screenshot=<path> --window-size=W,H --virtual-time-budget=10000 --hide-scrollbars --user-data-dir=<tmp>`,
    and record why in a comment.
  - Adjust the sizes until nothing is cut off and there is little empty space.
- [ ] **Step 3: Check privacy.** The images must show only `Testa`, game data and UI
  text. Run the vitest privacy test.
- [ ] **Step 4: Commit**: `README images: generate the quest tracker screenshots from the showcase page`.
  Include in the message which browser is used and why.

### Task 4: README rewrite and bookkeeping

**Files:**
- Modify: `README.md`, `ROADMAP.md` §15, `LOCAL_DIVERGENCE.md` §5

- [ ] **Step 1: Rewrite `README.md`** to the spec's outline, using the
  `concise-writing-devvm` skill:
  - badges and a one-line purpose;
  - a feature overview list linking to sections;
  - "What this fork adds": Expedition price check (existing images), rune detection
    (existing images and marker table), the campaign quest tracker (the two new images;
    what it tracks, the three views, how to add it, and that it reads `Client.txt`),
    and smaller changes (text only, the three items);
  - "What upstream already does" (the existing showcase);
  - then Setup, Settings, Limitations, Development, Acknowledgments, kept and tidied.
  - Check facts against the code: hotkey names and setting names in `settings-quest-tracker.vue`
    and the i18n file.
- [ ] **Step 2: ROADMAP §15.** "When" becomes: part of the `0.16.3-tonna.1` release
  (owner, 2026-12-09). Add a status line pointing to the spec. Images are regenerated
  with `npm run readme-images`.
- [ ] **Step 3: LOCAL_DIVERGENCE §5.**
  - README line counts.
  - The new README structure.
  - The images that are generated (`QuestTracker*.png`) and the command that makes them.
- [ ] **Step 4: Verify once.**
  - Renderer typecheck, lint and `npx --no -- vitest run`. Expected: the baseline, plus
    the new test passing.
  - Check every relative image link in the README exists (`grep -o '(\./docs/[^)]*)' README.md`
    against `ls`).
- [ ] **Step 5: Check the staged diff for personal data. Commit** with
  `README: structured overview of the fork's features, with quest tracker images`.
  **Push the branch. Don't open or merge a PR**; hand over to the owner to judge locally.
