# Local divergence from upstream

Upstream is [Kvan7/Exiled-Exchange-2](https://github.com/Kvan7/Exiled-Exchange-2).
This fork tracks it closely and is meant to keep doing so.

**What this file is for.** When a merge from upstream conflicts, the question is
never "what does my change do" — the commit messages and the comments in the code
carry that, deliberately. The question is *"is my change still needed, or did
upstream just fix this themselves?"* That is the only thing this file answers.
A row is deleted the moment its divergence goes away.

So: no reasoning here that a commit message already carries. Point at the commit.

## Syncing

Upstream comes in **one release tag at a time**, through a PR. There is no
upstream mirror branch on GitHub (the old `master` mirror was deleted on
2026-12-08): a pushed mirror ran upstream's workflows in this repo.

**Last merged upstream tag: `v1.0.105`** (as `upstream/v1.0.105`; merged 2026-12-30,
non-app files mirrored per row 16).
Found with `git tag --merged HEAD 'upstream/*' | sort -V | tail -1` (the highest
tag that is an ancestor of the branch; `git merge-base --is-ancestor` agrees).
Update this line in the same commit as each sync merge.

One-time, per clone:

```sh
git remote add upstream https://github.com/Kvan7/Exiled-Exchange-2.git
git config remote.upstream.tagOpt --no-tags
git config --add remote.upstream.fetch '+refs/tags/*:refs/tags/upstream/*'
gh repo set-default Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
```

Upstream's tags land as `upstream/vX.Y.Z`, so they never mix with the fork's own
`v…-tonna.N` tags or get pushed with `git push --tags`. `gh repo set-default`
stops `gh` from picking upstream once that remote exists.

**Before the next merge, read `notes/upstream/NEXT_MERGE.md`** if it exists (it is
deleted in each sync's merge): a survey of what upstream changed since the last merged tag, per ledger
row, and which fork tests show whether upstream fixed a row itself.

Then, when upstream publishes a release:

```sh
git fetch upstream
git switch -c sync/vX.Y.Z <current release branch>
git merge upstream/vX.Y.Z                      # resolve with the ledger below
git diff --name-status HEAD^1 HEAD -- .github/workflows
gh pr create --base <current release branch>
```

- **Merge release tags, not upstream's `master` tip**, so each fork release is
  based on an exact upstream release (the release notes name it).
- **Never cherry-pick upstream commits.** A picked commit comes back as a
  duplicate or a conflict at the next tag merge.
- **Upstream workflow files** (row 8): a modify/delete conflict on one means keep
  it deleted (`git rm`); a new one merges in enabled, so delete it too unless it
  should run in the fork.
- `upstream/master...HEAD` means "everything that is mine": its merge base is the
  last upstream commit merged in. Several commands below rely on that.
- **Merge, never rebase.** The divergence is ~23 commits; a rebase re-resolves
  every conflict every time, a merge resolves each one once and remembers it.

The `sync-upstream` skill (`.claude/skills/sync-upstream/`) runs this whole
procedure, including the review below.

### Reviewing a sync

The owner decides what comes in; the agent does the rest (owner, 2026-12-19).

- **The agent settles** every conflict a ledger row covers, runs the impact and
  security review, verifies, and opens the sync PR. It never merges it.
- **The PR body is the review**, in this order: *Decisions for you* (only what no
  rule settles, or "None"); *Upstream changes* per tag; *Where it hits this project*
  (upstream change, fork area or ledger row, effect); *Security* (dependencies and
  lockfiles, workflows, `main/` code, new endpoints, install scripts); *Conflicts and
  resolution*; *Verified / Not verified*.
- **The owner** reads it, says what not to take (by default everything comes in),
  and merges with `gh pr merge --merge`. Leaving something out means reverting it in
  its own commit on the sync branch, with a ledger row so the next sync keeps it out.

## Where a conflict can happen at all

Most of this fork is new files, which upstream cannot conflict with. Only the
files below are *modifications* to upstream's own:

```sh
git diff --numstat --diff-filter=M upstream/master...HEAD
```

Keep it that way where there's a choice: a change that lives in a new file, or in
code rather than in generated data, costs nothing at merge time.

## The ledger

### 1. Signed-placeholder stat matching

- **Files:** `renderer/src/parser/stat-translations.ts`, `renderer/specs/Parser/stat-translation.test.ts`
- **Commit:** `061a35c3`
- **Why it exists:** the parser folds a roll's `+` into the `#` placeholder, so
  the ~10 matchers that keep a mid-line `+` were unreachable and read as
  "Not recognized modifier" (two Expedition tablet suffixes among them).
- **Drop it when:** upstream fixes the leading-only `+` strip in
  `dataParser/src/stores/helpers/description.py` *and* the data is regenerated,
  or upstream normalizes `+#` → `#` in the parser or in `TradeData.ts`. Check
  with `grep -c '"string": "[^"]*+#' renderer/public/data/en/stats.ndjson`.
- **Careful:** this has two halves that can expire separately. Fixed data kills
  the need for the bundled-data retry; it does *not* kill the need for the
  trade-fallback retry, because GGG's own trade texts keep the `+` and a mod
  missing from `stats.ndjson` can only come from there. (The test's example,
  Verisium Remnant, is in the bundled data since upstream v0.16.4, unsigned; the
  test still exercises the mechanism with it mocked out.) Upstream's v2 lookup
  (`STAT_BY_MATCH_STR_V2`, v0.16.4) left the retry working; the fork's tests mock it.
  At v0.16.5, `en/stats.ndjson` still has 14 `+#` strings.
- **Status:** unit-tested and confirmed against real bundled data for the first
  mod. The trade-fallback half has not been run in the app against the live
  endpoint.

### 2. Magic tablets can be narrowed to magic-only

- **Files:** `renderer/src/web/price-check/filters/create-stat-filters.ts`
- **Commit:** `49c9a080` (merged as `ec9dea66`)
- **Why it exists:** upstream deliberately searches `rarity: nonunique` for magic
  tablets and offers no way to narrow it, so a magic-vs-magic comparison is
  diluted by rares. This adds the opt-in `item.rarity_magic` chip.
- **Drop it when:** upstream exposes tablet rarity in the UI, makes the rarity
  chip in `FiltersBlock.vue` interactive, or removes the `ItemCategory.Tablet`
  carve-out in `create-item-filters.ts`.
- **Careful:** the placement is load-bearing, not incidental — it must stay
  *after* the `enableAllFilters()` calls at the end of `createExactStatFilters`,
  or `defaultAllSelected` will silently lock tablet searches to magic. If
  upstream restructures that function's tail, re-check the ordering.
- **Status:** typechecks and lints; behaviour in game not verified by me.

### 3. Expedition Price Check

- **Files:** our own new files (`renderer/src/web/expedition-check/`,
  `main/src/vision/`, `renderer/public/data/expedition/`, specs) plus additive
  hooks into upstream files: `ipc/types.ts`, `main/src/shortcuts/Shortcuts.ts`,
  `main/src/vision/link-{main,worker}.ts`, `main/src/vision/utils.ts`,
  `main/build/script.mjs`, `renderer/src/web/Config.ts`,
  `renderer/src/web/overlay/widgets.ts`, `.../widget-registry.ts`,
  `renderer/src/web/background/Prices.ts`,
  `renderer/src/web/settings/SettingsWindow.vue`
- **Commits:** `git log --oneline upstream/master..HEAD --grep=Expedition`
- **Why it exists:** it is the reason this fork exists. See `notes/expedition/EXPEDITION_CHECK.md`,
  `notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md`, `notes/expedition/EXPEDITION_RUNE_TRACKING.md`.
- **Drop it when:** never, unless upstream ships the same feature.
- **Careful:** every hook into an upstream file is an *added registration* —
  a widget entry, a shortcut, an IPC type, a config default. On a conflict, re-add
  the entry on top of upstream's version; never resolve by taking a whole hunk
  from either side, because that is how a registration goes missing silently.
  `Shortcuts.ts` and `widgets.ts` are the two upstream edits most often.
  In `Config.ts`, `runePresets` is an optional field without a default or a migration: don't bump
  `configVersion` for it, that counter is upstream's.
  In `SettingsWindow.vue`, the `expedition-check` case of `menuByType` lists two pages
  (the widget's own and Rune ratings), and the `<component>` showing the page has an
  `@open-page` listener, for the widget page's "Edit rune ratings" button.

### 3b. A test runner in `main/`

- **Files:** `main/package.json` (one `devDependencies` entry, one `scripts`
  entry), `main/package-lock.json`, plus new files upstream has no opinion about:
  `main/vitest.config.mts` and everything under `main/specs/`.
- **Why it exists:** upstream's `main` package has no tests at all, so the whole
  vision layer — row/cell detection, border classification, the OCR quantity-prefix
  repair — had no coverage anywhere. The renderer's vitest could not host them:
  reaching across packages would drag `main`'s `electron` imports into the
  renderer's suite.
- **Binary assets:** `main/specs/fixtures/images/` holds 11 real panel captures as
  24-bit BMP, ~2.9 MB total, committed deliberately. A hobby project shared with
  friends is better served by `git clone` giving you a runnable test suite than by
  keeping the repo lean; and the fixtures are worthless separated from the ground
  truth that grades them. BMP rather than PNG because `@wokwi/bmp-ts` is already a
  dependency here, so the suite needs no image-decoding package of its own.
- **Drop it when:** upstream adds its own test runner to `main` — then keep the
  specs and delete the config, taking upstream's runner.
- **Careful:** the `package.json` change is purely additive (`vitest` in
  `devDependencies`, `"test": "vitest"` in `scripts`). On a conflict, re-add those
  two lines on top of upstream's version rather than taking either side whole. The
  lockfile will conflict on any upstream dependency change; regenerate it rather than
  merging it by hand. Start from upstream's lockfile plus the entries only ours has
  (else npm re-resolves vitest's tree to newer, unaudited versions), then
  `npm install --package-lock-only --legacy-peer-deps` (plain `npm install` fails on
  this tree with an `edgesOut` error from npm's own `overrides` handling). Done that
  way in the v0.16.5 sync; the seeding is a few lines of node over `packages`.
- **Status:** 31 tests pass; `tsc --noEmit` covers the specs and is clean.

### 4. `expedition_check` strings in `app_i18n.json`

- **Files:** `renderer/public/data/en/app_i18n.json` (one contiguous block, the Rune ratings tab's texts at its end)
- **Why it exists:** the widget's UI strings have to live where the app loads
  strings from.
- **This is the one local edit to generated, tracked data**, so it is the one row
  expected to conflict on a routine upstream data refresh. On conflict: keep the
  `expedition_check` block, take upstream's version of everything else in the
  file. Keeping it as a single contiguous block is what makes that a 10-second
  resolution — don't scatter the keys.
- **If it ever stops being cheap:** move these strings out of the generated file
  and register them from the widget's own code instead.

### 5. Documentation

- **Files:** `README.md` (fully rewritten), `DEVELOPING.md` (fork sections added; "How to develop" replaced), and fork-only
  docs — `CLAUDE.md`, `ROADMAP.md`, `guides/`, `notes/**`, this file. `notes/README.md` indexes them all.
- **The fork's docs live in `notes/`** (Expedition ones in `notes/expedition/`, moved there 2026-09-19 when
  the fork root grew to twelve markdown files). `notes/` is fork-only (tracked here, absent upstream);
  upstream's own docs live in `docs/`, which this fork does not add to (one fork
  note in `docs/ocr-guide.md`, row 14). Keeping the
  two separate is what makes the divergence in this section easy to state.
- **Careful:** `README.md` and `DEVELOPING.md` are the two upstream also edits.
- **`README.md` is now a local rewrite, not upstream's file with additions.**
  It was restructured so the capability showcase comes first; upstream's own 50
  lines survive only as reordered fragments, which is why the deletion count
  jumped. **This divergence is deliberate and permanent** — the fork's README
  exists to show the Expedition work, which upstream's never will. On conflict,
  keep the local file wholesale and cherry-pick anything genuinely new from
  upstream (a changed download URL, a new upstream feature worth showcasing)
  rather than attempting a merge.
- **README structure (2026-12-09):** a feature table, then one short section per fork
  feature that links to its guide in `guides/` (setup, settings, limitations, design
  notes), then upstream's showcase, limitations, development and credits. `guides/` is
  fork-only; upstream's `docs/` site is left alone, bar that note.
  `docs/reference-images/QuestTracker*.png` are generated by `npm run readme-images` in
  `renderer/` (dev-only `renderer/showcase.html`, never built), so regenerate them
  rather than editing them.
- **`DEVELOPING.md`** has two sections moved out of the README on 2026-09-17:
  "How to run the tests" (inserted after Formatting) and "Installing
  dependencies safely" (appended). Both are additive, so they should conflict
  only where upstream edits the same two points. On 2026-12-09 the README's
  Development section moved here too, **replacing** upstream's "How to develop"
  commands (theirs use `npm install` and lack `main`'s `--legacy-peer-deps` and
  Electron rebuild). On conflict there, keep ours. The same day, upstream's "How to
  build", "How to release a build" and "How to build yourself" (macOS signing, `npm
  install`, `testUpdate.sh`) were replaced by a pointer to `RELEASING.md`, and a
  "Checks before a commit" section was added. On conflict in those, keep ours and
  read upstream's change for anything new.

### 6. Full-campaign client-log test reads its fixture the way the app does

- **Files:** `renderer/specs/web/client-log.test.ts`
- **Commit:** `ae298591` (merged as `69e26c0d`)
- **Why it exists:** `FullCampaign.txt` is stored in git with LF, but a Windows
  checkout converts it to CRLF (no `.gitattributes` rule pins it; upstream's CI runs
  on Linux, so it never fails there). The test split it
  on `"\n"` alone, so every line reached `handleLine` with a trailing `"\r"` and
  `LogRegex`'s closing `(?<text>.*)$` matched none of the 13,570. It now trims
  and drops empties, as `GameLogWatcher.readToEOF` already does.
- **Drop it when:** the test passes on upstream unmodified — upstream trims in
  the test, re-stores the fixture with LF endings, or lets `LogRegex` tolerate a
  trailing `\r`. Check with `git show
  upstream/master:renderer/specs/web/client-log.test.ts | grep -A3 FullCampaign`.
- **Careful:** the two sibling tests above it pass *without* this, so a failure
  here does not look like a line-ending problem. Their fixtures are template
  literals, where the language normalises CRLF to LF; only the `readFileSync`
  fixture carries `\r`. Keep the fix in the test rather than in `LogRegex` —
  production never delivers a CR-terminated line, so loosening the regex would
  paper over the point of the test.
- **Status:** `client-log.test.ts` passes (28 passed, 2 skipped — both skipped
  upstream already) and `tsc --noemit` is clean. Test-only; nothing verified in
  game.

### 7. `own/` and `external/` ignored in `.gitignore`

- **Files:** `.gitignore` (+3, appended at the end)
- **Why it exists:** the workspace keeps the owner's side projects (`own/`) and
  third-party clones (`external/`) inside the repo folder, and neither may be
  committed.
- **Drop it when:** never — this is the fork's workspace layout, and upstream
  has no reason to add it.
- **Careful:** a conflict means upstream edited the end of `.gitignore`; keep
  both sides.

### 8. Upstream's workflows are deleted

- **Files:** `.github/workflows/main.yml`, `pages.yml`, `test.yml` deleted
  (2026-12-08). The fork's own workflows are `ci.yml` and `release.yml`.
- **Why it exists:** upstream's workflows build, publish and deploy for upstream;
  run here they only waste minutes and fail (`main.yml` tries to publish to
  Kvan7's repo, taken from `main/package.json`'s `repository`). Deleted rather than
  left disabled so `.github/workflows/` shows only what runs, and nothing depends
  on a setting git never shows.
- **Drop it when:** never.
- **Careful:** upstream edits these files often (16 commits in the year to
  2026-12), so a sync can show *modify/delete* conflicts on them. Resolve by keeping
  them deleted: `git rm .github/workflows/<file>`. **A new upstream workflow file
  merges in as a new file and is enabled by default**: check `.github/workflows/`
  at every sync (see Syncing) and delete newcomers too.

### 9. Fork packaging identity and updater target

- **Files:** `main/electron-builder.fork.yml` (new; `extends` upstream's
  `electron-builder.yml`, which stays untouched).
- **Why it exists:** gives fork builds their own app ID, name, install and settings
  folders, and points the updater at this repo instead of Kvan7's. See the file's
  header and `RELEASING.md`.
- **Drop it when:** never.
- **Careful:** it can't conflict, but it silently depends on upstream's config.
  `extends` **concatenates arrays**, so if upstream adds a list-valued key the fork
  also overrides, both survive. Upstream v0.16.4 added `toolsets` and an
  `artifactBuildCompleted` hook (`build/apprun-patch.test.mjs`, AppImage-only, a no-op
  on Windows); the fork identity checks still passed after that merge. After any upstream change to
  `main/electron-builder.yml` (or an electron-builder bump), build once and check
  `resources/app-update.yml` names only this repo (`RELEASING.md` "Checking a
  build").

### 10. About page names and links the fork

- **Files:** `renderer/src/web/settings/about.vue` (4 lines: the title and the three
  releases/issues URLs).
- **Why it exists:** otherwise a fork user reading "About" or clicking "report a
  bug" lands on upstream's tracker with a fork problem.
- **Drop it when:** never.
- **Careful:** on conflict take upstream's file and re-apply the four lines.

### 11. Quest tracker

- **Files:** new files under `main/src/quest-tracker/`, `renderer/src/web/quest-tracker/`,
  `ipc/quest-log.ts` and their specs, plus additive hooks into upstream files:
  `ipc/types.ts` (the `questTracker` field of `HostConfig`, two IPC events),
  `main/src/main.ts` (the service, restarted in the `update-host-config` handler),
  `renderer/src/web/Config.ts` (`getConfigForHost` sends the field: the one `enabled`
  line that tells main to read the log; the widget has no hotkeys since the one-screen
  UI),
  `renderer/src/web/overlay/widget-registry.ts` (registers `WidgetQuestTracker`),
  `renderer/src/web/overlay/keep-one-copy.ts` (a fork file in upstream's folder, shared
  with expedition-check),
  `renderer/src/web/settings/SettingsWindow.vue` (import and a `quest-tracker` case),
  `renderer/public/data/en/app_i18n.json` (the `quest_tracker` block). Later phases add
  more files to this row.
- **Why it exists:** a quest tracker built from the game's Client.txt. See
  `notes/quest-tracker/DESIGN.md` (and `DESIGN_1_0.md`, `DESIGN_UI.md`).
- **Drop it when:** never; it's a fork feature.
- **Careful:** the `HostConfig` field must stay optional-read in main
  (`cfg.questTracker?.enabled === true`), so an older renderer that doesn't send it
  leaves the tracker off. On a conflict, re-add the hooks on top of upstream's version.

### 12. Drag widgets by their background

- **Files:** `renderer/src/web/overlay/Widget.vue` (one `@mousedown` on the widget
  box, an import, one name in setup's return), calling the fork file
  `renderer/src/web/overlay/background-drag.ts`.
- **Why it exists:** ROADMAP §16 (design and manual checks).
- **Drop it when:** upstream ships its own way to drag widgets.
- **Careful:** on a conflict in `Widget.vue`, re-add the handler on upstream's widget
  box; it must stay off in Move mode and for `move-handles="none"`.

### 13. Windows OCR script is packed and unpacked from the asar

- **Files:** `main/electron-builder.yml` (the `dist` filter gains
  `windows-ocr-recognize.ps1`; a new `asarUnpack` key). Row 9's "stays untouched"
  no longer holds for this file.
- **Why it exists:** the Expedition price check runs the script with
  `powershell.exe -File`, which can't read inside `app.asar`, and upstream's config
  packed only `main.js` and `vision.js`. See the commit message and
  `resolveOcrScriptPath` in `main/src/vision/WindowsOcr.ts`.
- **Drop it when:** never, while the price check shells out to that script.
- **Careful:** the `asarUnpack` pattern needs the `**/` prefix; the bare file name
  matched nothing in a `--dir` build. If upstream adds its own `asarUnpack` list or changes the `dist`
  filter, keep both sets of entries. `extends` concatenates arrays, so row 9's
  fork file is unaffected. After a merge, build with `electron-builder --dir` and
  check `resources/app.asar.unpacked/windows-ocr-recognize.ps1` exists.
- **Status:** unit-tested path mapping; unpacked file checked in a `--dir` build.
  Not tried in an installed build or in game.

### 14. OpenCV ships with the app; Heist gem OCR removed

- **Files:** upstream's `main/src/vision/wasm-bindings.ts` (Tesseract and the
  `import()` of opencv.js gone; `initCv` via `loadOpenCv`), `link-worker.ts`,
  `link-main.ts`, `main/src/shortcuts/Shortcuts.ts` (the `heist-gems` branch and
  `updateOptions` call), and `HeistGemFinder.ts` (deleted). New fork files:
  `opencv-path.ts`, `opencv-loader.ts`, `vision-engines.ts`;
  `main/electron-builder.fork.yml` gains `extraResources`. `renderer/src` is untouched:
  the item-search (Heist) setting stays and does nothing. Also upstream's
  `docs/ocr-guide.md`: a fork note at the top that the cv-ocr.zip steps no longer
  apply (expires with the row; merge hazard: none beyond a trivial text conflict).
- **Why it exists:** the app loads the vendored official OpenCV instead of APT's
  hand-unpacked zip, whose export never settles when awaited (see
  `main/vendor/opencv/README.md`). Heist gem OCR is PoE1-only and was the only user
  of Tesseract and the zip.
- **Drop it when:** never by itself; re-evaluate only if upstream reworks the vision
  worker.
- **Careful:** upstream edits to `HeistGemFinder.ts` arrive as modify/delete
  conflicts: keep it deleted. Upstream edits to the other three files conflict
  normally; keep the lazy `ensureCv` and the diagnostic result. After a merge, run
  a `--dir` build and check `resources/opencv/opencv.js` exists (upstream's own
  `npm run package` ships no OpenCV).
- **Status:** unit-tested loader, path and lazy loading; a `--dir` build carries the
  file. The unpacked build was not run successfully (see the commit notes); not run
  in game.

### 15. eslint is a dev dependency of `main`, not an optional one

- **Files:** `main/package.json` (seven eslint entries moved from
  `optionalDependencies` to the end of `devDependencies`, versions unchanged),
  `main/package-lock.json` (regenerated; no version changed).
- **Why it exists:** npm treats optional dependencies as production, so
  electron-builder packed eslint's whole tree into every `app.asar` (FINDINGS R25).
- **Drop it when:** upstream moves or drops those entries itself.
- **Careful:** an upstream change to `main/package.json` dependencies conflicts
  here; keep eslint out of `optionalDependencies` and `dependencies`. After a merge,
  run a `--dir` build: the asar's `node_modules` should hold only the two native
  modules and their runtime deps (4 packages on 2026-12-11).
- **Status:** asar 59.4 MB / 253 packages → 37.4 MB / 4; `npm audit --omit=dev`
  18 → 0; the unpacked build starts (hook started, UI served). Not run in game.
- **Also (same kind of hazard):** `renderer/package.json` drops two unused test
  packages, `vitest-mock-extended` and `@vitest/coverage-v8` (no imports; nothing runs
  `--coverage`). On an upstream conflict keep them out unless upstream starts using
  them. Drop when upstream removes them itself. Its four eslint entries also moved
  from `optionalDependencies` to `devDependencies`, as in `main`; that doesn't change
  the app (Vite bundles only imports) but keeps `npm audit --omit=dev` honest.

### 16. Non-app files mirror upstream unless the fork has its own content

- **Files kept ours:** `README.md` and `DEVELOPING.md` (row 5), `LICENSE` (one added copyright line; keep every upstream line), `.gitignore` (row 7),
  `docs/ocr-guide.md` (row 14's fork note). Everything else upstream owns outside
  `main/` and `renderer/` (its `docs/` site, `.github/ISSUE_TEMPLATE/`,
  `versionCheck.py`, ...) is upstream's file, unchanged; workflows follow row 8.
- **Why it exists:** owner's decision (2026-12-19), replacing the 2026-12-14 rule
  "syncs take app changes only". Keeping a stale copy of an upstream file the fork
  doesn't use (issues are off on the repo; the docs site isn't published) bought a
  conflict at every sync and nothing else. Mirroring makes those merges clean.
- **Drop it when:** never; it's a scope rule, not a workaround.
- **Careful:** a kept file conflicts when upstream edits near the fork's content:
  re-apply the fork's content on upstream's new version (README: keep ours wholesale,
  row 5). A new fork edit to an upstream-owned file joins the kept list here, in the
  same commit. Fork-only files are not affected.

### 17. Save writes the settings file at once

- **Files:** `renderer/src/web/settings/SettingsWindow.vue` (the order inside `save()`).
- **Why it exists:** upstream saves before hiding the window, and `saveConfig` refuses while
  it is shown, so nothing was written until the next blur.
- **Drop it when:** upstream's Save writes on the click (`specs/mounted/settings-save.test.ts`
  tells).
- **Careful:** hide first, then save on the next tick; without the tick a moved Expedition box
  jumps back.

### 18. A test project that mounts the real app

- **Files:** `renderer/vitest.config.ts` (a `projects` list), using the fork's
  `renderer/vitest.mounted.config.ts` and `renderer/specs/mounted/`.
- **Why it exists:** upstream's setup file mocks `Config.ts`, so Save and Delete can't be
  tested there.
- **Drop it when:** upstream can mount its own components in tests.
- **Careful:** keep `extends: true` on the `unit` project, or it loses upstream's setup.

### 19. Widgets you add once, which keep their settings

- **Files:** `renderer/src/web/overlay/OverlayWindow.vue` (`remove` and `create` ask
  `add-once.ts` first; off widgets left out of the rendered list; the `wm` object gets a name),
  `renderer/src/web/overlay/widgets.ts` (`addOnce` in `WidgetSpec`),
  `renderer/src/web/Config.ts` (`getConfigForHost` skips off widgets).
- **Why it exists:** upstream deletes a removed widget with its settings. See the head of
  `renderer/src/web/overlay/add-once.ts`.
- **Drop it when:** upstream keeps the settings of a removed widget.
- **Careful:** the template must get the list without off widgets, while the window manager's own
  list keeps them. If upstream adds another place that reads hotkeys from the widget list, skip
  off widgets there too. `specs/mounted/add-once.test.ts` covers it.

### 20. Generated game data is collapsed in GitHub diffs

- **Files:** `.gitattributes` (fork-only; upstream has none).
- **Why it exists:** a sync PR's data lines bury its code. Display only: merges and
  checkouts are unaffected.
- **Drop it when:** never.
- **Careful:** only files nobody edits by hand. `app_i18n.json` and `client_strings.js`
  stay visible: they hold the fork's texts and the parser's regexes.

### 21. Socketed-effect scaling works on a copy of the rune data

- **Files:** `renderer/src/parser/Parser.ts` (`determineAugments`),
  `renderer/specs/Parser/augment.test.ts` (two tests, "with increased effect of socketed items").
- **Why it exists:** upstream v1.0.105 scales the shared rune lookup in place, which breaks
  rune detection until a restart. Written so its own commit can be offered upstream.
- **Drop it when:** both tests pass on upstream's version of `determineAugments`.
- **Careful:** keep upstream's scaling formula; only the copy is ours.

## When a conflict hits

1. Find the row above for the file.
2. Ask its **Drop it when** question first. If upstream solved the problem, delete
   the local change and the row — that is the cheapest possible outcome and the
   whole point of keeping this file.
3. Otherwise re-apply the local intent on top of upstream's new code, honour the
   **Careful** note, and verify the specific behaviour the commit message claims.
4. Update the row if the shape of the divergence changed.
