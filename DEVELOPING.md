# How this works

There are 2 main parts of the app:

1. renderer: this is the HTML/Javascript-based UI rendered within the Electron container. This runs Vue.js, a React-like Javascript framework for rendering front-end.
2. main: includes the main app (written in Electron). Handles keyboard shortcuts, brings up the UI and overlays.

Note that these 2 both depend on each other, and one cannot run without the other.

# How to develop

Two parts, run in two shells, both of which stay running:

```shell
# Shell 1, from the repo root
cd renderer
npm ci
npm run dev
```

```shell
# Shell 2, from the repo root
cd main
npm ci --legacy-peer-deps
npm rebuild electron --ignore-scripts=false
npm run dev
```

- **`--legacy-peer-deps`:** `main`'s lockfile was written by an older npm and lacks
  electron-builder's optional Windows-installer peers; npm 11 refuses `ci` without it.
- **`npm rebuild electron`:** each package's `.npmrc` turns install scripts off.
  Electron is the one package that needs its script, which downloads the Electron
  binary. Run it once after each `npm ci`.

`main` launches the Electron window once built, and loads the UI from the
`renderer` dev server (`http://localhost:5173`) rather than from built files, so
that server must already be running. Editing `renderer/` hot-reloads; editing
`main/` rebuilds and restarts Electron, which resets in-memory state such as
unsaved widget configuration.

**Without the game:** the tray menu's **Open in Browser** shows the same UI in a
normal browser (port 8584 in dev; `--listen=127.0.0.1:<port>` fixes it in a packaged
build). Widgets and settings work there; screenshots, OCR, hotkeys and the overlay
over the game don't.

**Dev mode never writes the settings file** (`ConfigStore.ts`), so a change that must
survive a restart needs a test build ([RELEASING.md](RELEASING.md)).

## Formatting

```shell
cd renderer
npm run format
```

# Checks before a commit

Run each in its package. Always use `npx --no -- <tool>`: a bare `npx` downloads and
runs any package with that name if the tool isn't installed, and without the `--`
npx swallows flags like `--noEmit`.

```shell
cd renderer && npx --no -- vue-tsc --noEmit   # typecheck
cd renderer && npm run lint
cd renderer && npx --no -- vitest run         # tests, one pass

cd main && npx --no -- tsc --noEmit           # typecheck (covers specs/ too)
cd main && npm run lint
cd main && npx --no -- vitest run
```

# How to run the tests

Each package has its own suite. `npm test` starts **watch** mode; use
`npx --no -- vitest run` for a single pass.

- **renderer:** parsing, price matching, rune identity, the quest tracker.
- **main:** OCR text repair, the quest tracker's log reader, rune detection against
  real screenshots.

**The rune-detection suite measures; it doesn't gate.** It runs the detector
over real panel screenshots and prints an accuracy table, then fails only if a
number drops below the recorded baseline. Individual cells being misread is
normal and expected — this is brittle pixel work, and the numbers exist to show
progress over time rather than to pass or fail.

```shell
cd main && npx --no -- vitest run specs/vision/expedition-runes   # just the accuracy table
```

After genuinely improving detection, re-record the floor:

```shell
cd main && UPDATE_RUNE_BASELINE=1 npx --no -- vitest run specs/vision/expedition-runes
```

That suite uses the OpenCV build vendored in `main/vendor/opencv/`, so it needs no
setup; `EE2_CV_BIN_DIR` can point at another build (e.g. APT's `cv-ocr` folder) to
compare. The app loads the same vendored build (packaged: `resources/opencv`), so no
`cv-ocr.zip` step exists. Adding your own screenshots is the most useful contribution to the suite —
[main/specs/fixtures/README.md](./main/specs/fixtures/README.md) has the recipe.

# Building and releasing

See [RELEASING.md](./RELEASING.md):
[Building locally (dry run)](./RELEASING.md#building-locally-dry-run) for a local
build, [Cutting a release](./RELEASING.md#cutting-a-release) for a release.
Upstream's `testUpdate.sh` is not used here: it runs plain `npm install`.

# Installing dependencies safely

Use `npm ci`, not `npm install`, for routine setup — it installs exactly what
`package-lock.json` already resolved (same versions, same integrity hashes) and
errors out instead of silently re-resolving anything if the lockfile and
`package.json` disagree. Plain `npm install` can still pick up a newer version
within an existing `^`/`~` range in some cases; `npm ci` never does.

Given how often popular packages get compromised via a hijacked maintainer
account (a malicious version published under a trusted name, still semver-valid
so ordinary installs happily accept it), a few more habits are worth keeping:

- **Never run `npm update` or `npm install <pkg>@latest` casually.** Only bump a
  version deliberately, and review the full `package-lock.json` diff afterward —
  a small, intentional bump should produce a small diff; a huge, unexplained
  churn of unrelated transitive dependencies is worth stopping to look at before
  committing (this happened once already in this fork's history from a stray
  `npm install`, caught and reverted before it was committed).
- **Always commit `package-lock.json`, and read its diff like code.** It's the
  thing that actually pins what gets installed — treat an unexpected change to
  it with the same suspicion as an unexpected change to a source file.
- **Install scripts are off** (`ignore-scripts=true` in each package's `.npmrc`),
  since they are how most supply-chain payloads run. Electron is the only package
  allowed its script (`npm rebuild electron --ignore-scripts=false`, above).
  `uiohook-napi` and `electron-overlay-window` load prebuilt Windows binaries at
  runtime and don't need theirs. Re-check that when either native package is bumped.
- **`npm audit`** catches *known, already-reported* vulnerabilities in your
  current tree — useful, but reactive. It won't catch a malicious version in the
  window between publication and discovery, so it's a supplement to the habits
  above, not a replacement for them.
