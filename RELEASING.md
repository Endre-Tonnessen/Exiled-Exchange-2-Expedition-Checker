# Releasing the fork

How this fork turns into a Windows `.exe` you can download, check and run on a PC
without Node, and why it is built this way.

The app ships as **Tønna Exiled Exchange 2**, a private, unofficial fork of
[Kvan7/Exiled-Exchange-2](https://github.com/Kvan7/Exiled-Exchange-2). It installs
beside upstream's app and never updates from, publishes to, or otherwise touches
upstream.

## Cutting a release

1. Work collects on the release candidate branch, `release/<version>` (CLAUDE.md
   "Branches"). When it's ready, open **one release PR into
   `main`**. `ci.yml` checks it (typecheck, lint, `main` tests, bundle). Merge it with
   a **merge commit**: `gh pr merge <n> --merge`, never squash.
2. GitHub → **Actions → Release → Run workflow** on `main`, with `fork_build`:
   - `1` for the first release on a new upstream version;
   - otherwise the previous `tonna.N` + 1.
3. The run builds on `windows-2025` and leaves a **draft** release `v<version>`
   with the assets and notes. A draft has no tag yet, so nothing is public.
4. Check the draft:
   - Fill in **Changes** and the collapsed **Security review of this release**
     ("Writing the notes" below).
   - Click **Go to downloads** and check that it jumps to the end of the text. GitHub
     gives its Assets list no anchor, so the link targets the last section instead.
     The link must be `#user-content-download`, the name GitHub gives the target: plain
     `#download` does nothing on the Releases list.
   - Download the assets and verify them as below.
   - Optionally install and run it.
5. **Publish** the draft. That creates the tag, and installed copies see the update.

If a run fails after creating a draft, delete the draft before re-running the same
`fork_build`. The workflow refuses to overwrite an existing tag or release.

## Writing the notes

**When the owner asks for the release text, give them the whole thing, ready to
paste into the draft**, with no TODOs or placeholders left (owner, 2026-12-26).

1. **Start from the draft** if there is one: `gh release list`, then
   `gh release view v<version> --json body -q .body`. Its placeholders are already
   filled. With no draft yet, fill `.github/release-notes-template.md` yourself, as
   the "Create draft release" step of `.github/workflows/release.yml` does, and say
   that the commit and version must be checked against the draft.
2. **Find what changed** since the previous published release:
   `git log --oneline <previous tag>..<release commit>`. Read the PRs behind the
   commits a player would notice. Leave out docs, tests and housekeeping. Claim no
   more than the PRs show, including what was not checked in game.
3. **Fill the two TODOs** by the rules below. For images, use ones already in
   `docs/reference-images/`. If a change needs a new screenshot, ask the owner for it.
4. **Save the full text** as `release-notes-<version>.md` outside the repo
   (`W:\outbox\` in the DevVM) and link it in the chat, so it can be copied from the
   file without the chat's formatting getting in the way. Don't edit or publish the
   release yourself unless asked.

The rules for the two TODOs follow. The order is fixed so that changes come first and the download line
ends the text, right above GitHub's Assets list. The 1.0.104-tonna.1 notes ran to
about 800 words, with much of it between the reader and the changes (owner,
2026-12-26).

- **Changes:** one `###` section per change the player notices, saying what is
  different in a few plain sentences, so nobody has to guess it from a picture. Add
  an image where the change is visible. Put upstream's changes in one bulleted
  section, and a **Known issue** section last.
- **Images:** link to `raw.githubusercontent.com` at the release commit, so later
  edits to the file don't change old notes.
- **Tone:** neutral and factual, no sales language.
- **Security review:** what came in from upstream and what was found, in two or
  three sentences with PR links. The detail stays in the sync PR.

## Versions

`<upstream version>-tonna.<N>`, e.g. `1.0.101-tonna.1`; tag `v1.0.101-tonna.1`.

- Upstream moved from `0.16.5` to `1.0.101` when PoE2 reached 1.0; that is all the
  jump means. The fork follows it, so `0.16.5-tonna.1` is followed by
  `1.0.101-tonna.1`, which semver orders above it, so the updater offers it.

- The upstream part comes from `main/package.json`, which the fork never edits (so
  it never conflicts). The suffix is injected at package time with
  `-c.extraMetadata.version`.
- `N` restarts at 1 for each new upstream version. Semver orders
  `0.16.4-tonna.1` above `0.16.3-tonna.9`.
- In semver, `0.16.3-tonna.1` sorts *below* upstream's `0.16.3`. That's harmless,
  because the fork's updater only ever sees the fork's releases.

## What's in a release

| Asset | Purpose |
|---|---|
| `Tonna-Exiled-Exchange-2-Setup-<v>.exe` | NSIS installer, per-user. Self-updates from this repo. |
| `Tonna-Exiled-Exchange-2-<v>-portable.exe` | Portable. Unpacks to a temp folder on each start; no self-update. |
| `SHA256SUMS` | `sha256sum` format (`<hash>  <file>`) for both `.exe`. |
| `latest.yml`, `tonna.yml` | Updater metadata (same content, two names, see below). |
| `…Setup-<v>.exe.blockmap` | Lets the updater download only changed blocks. |
| *(attestations)* | Build provenance for both `.exe`, stored by GitHub, not as files. |

## Verifying a download

PowerShell, with the `.exe` and `SHA256SUMS` in one folder:

```powershell
$file = 'Tonna-Exiled-Exchange-2-Setup-1.0.101-tonna.1.exe'
$want = ((Get-Content .\SHA256SUMS | Where-Object { $_ -like "*$file" }) -split '\s+')[0]
$got  = (Get-FileHash ".\$file" -Algorithm SHA256).Hash
if ($want -and $got -eq $want) { 'OK' } else { 'MISMATCH - do not run it' }

gh attestation verify ".\$file" --repo Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker
```

- **The checksum** shows the file is the one the workflow built.
- **The attestation** shows it was built by this repo's `release.yml` from a stated
  commit.
- **Neither shows the build is clean.** A bad dependency would be faithfully built
  and attested.

## How the fork stays separate from upstream

All of it lives in `main/electron-builder.fork.yml`, which `extends` upstream's
untouched `electron-builder.yml` (`LOCAL_DIVERGENCE.md` row 9).

- **Identity.** `appId: com.tonna.exiled-exchange-2` and
  `productName: Tonna Exiled Exchange 2` give the fork its own:
  - exe name;
  - install folder (`%LOCALAPPDATA%\Programs\Tonna Exiled Exchange 2`);
  - uninstall entry.
  
  With upstream's name, the NSIS installer would close a running upstream by
  process name and replace its install.
- **Settings folder and updater cache** come from the packaged `name`, not
  `productName`. electron-builder doesn't write `productName` into the packaged
  `package.json`, so Electron names its user-data folder after `name`. The fork
  config overrides `extraMetadata.name: tonna-exiled-exchange-2`, giving:
  - settings in `%APPDATA%\tonna-exiled-exchange-2` (upstream:
    `%APPDATA%\exiled-exchange-2`);
  - updater cache in `%LOCALAPPDATA%\tonna-exiled-exchange-2-updater`.
  
  Without the override, the fork shared both with upstream. The 2026-12-08 dry build
  caught it.
- **"Tønna" only where Windows displays a name:** the Start-menu shortcut, the
  uninstall entry and the About page. Paths stay ASCII, because the OCR spawns
  PowerShell on a script inside the install folder.
- **Updater.** electron-builder would otherwise take the update repo from
  `main/package.json`'s `repository` (Kvan7), so the installed app would have
  updated itself to upstream's release. The fork config sets `publish` to this
  repo. It's an object, not a list, because `extends` concatenates lists, and a
  list would keep upstream's entry too.
- **Channel files.** A `…-tonna.N` version makes electron-updater look for releases
  tagged `…-tonna.*` and fetch `tonna.yml`, falling back to `latest.yml`.
  electron-builder only writes `latest.yml`, so the workflow uploads it under both
  names.
- **Portable build.** The updater checks but never downloads
  (`AppUpdater.ts`, `PORTABLE_EXECUTABLE_DIR`).

Running both apps *at the same time* still clashes, because both register the same
hotkeys and overlay.

## The workflows

| File | Runs on | Rights |
|---|---|---|
| `.github/workflows/ci.yml` | PRs into `main` | `contents: read` |
| `.github/workflows/release.yml` | Manual (`workflow_dispatch`) on `main` only | build: `contents: read`; release: `contents: write`, `id-token: write`, `attestations: write` |
| upstream's `main.yml`, `pages.yml`, `test.yml` | Deleted in the fork | `LOCAL_DIVERGENCE.md` row 8 |

**Why it's built this way:**
- **A manual trigger, not a tag push.** A stray tag can't start a build.
- **No upstream branch on GitHub.** Upstream's workflows trigger on pushes to
  `master` and run the copy *at the pushed commit*, so editing them couldn't stop an
  upstream-shaped push from running them here. Upstream comes in through a
  fetch-only remote and release-tag merges instead; cherry-picks were rejected
  because they reappear as conflicts at the next merge.
- **The release is split into two jobs.** Every npm package and build script runs in
  `build` with a read-only token. `release` holds the write rights and runs no npm,
  only `gh` and the attestation action.
- **Upload goes through `gh release`, not electron-builder's publisher** (upstream
  uses `-p onTagOrDraft`). One step owns the release, adds `SHA256SUMS` and the
  notes, and leaves a draft.
- **Every action is pinned to a full commit SHA**, with the version in a comment. A
  tag can be moved to point at other code; a SHA can't. The pinned versions were
  each at least 7 days old when chosen. To bump one:
  `gh api repos/<owner>/<action>/commits/<tag> --jq .sha`.
- **Every job checks it's running in this repo**, so a copy of the file elsewhere
  does nothing.
- **Install scripts stay off** except Electron's
  (`npm rebuild electron --ignore-scripts=false`). It's needed because
  `main/build/script.mjs` imports `electron`, which throws without the binary
  (found in the 2026-12-08 dry build).
- **Renderer tests are skipped** in both workflows while
  `augment.test.ts` "BFS > should not infinite loop2" fails on the baseline. Add them
  back once it's fixed.
- **Release notes** come from `.github/release-notes-template.md`. Its placeholders
  (`{{VERSION}}`, `{{UPSTREAM_VERSION}}`, `{{SHA}}`, `{{REPO}}`, `{{SETUP_EXE}}`,
  `{{PORTABLE_EXE}}`, `{{COMPARE}}`) are filled in by the release job.

## Building locally (dry run)

```sh
cd renderer && npm ci && npm run build
cd ../main && npm ci --legacy-peer-deps && npm rebuild electron --ignore-scripts=false
node build/script.mjs --prod
npx --no -- electron-builder --win --x64 --config electron-builder.fork.yml \
  --publish never -c.extraMetadata.version=1.0.101-tonna.0
```

Output lands in `main/dist/` (gitignored). electron-builder downloads Electron and
its NSIS tools on first use.

A trap met in the DevVM (the older one, `winCodeSign` failing to unpack without admin,
is gone since electron-builder 26.18 in the v0.16.5 sync; a non-admin build passed):
- **The built app exits at once, silently, with code 0** if `ELECTRON_RUN_AS_NODE=1`
  is set, which VS Code sets for the terminals and tools it starts. Electron then
  runs as plain Node. Start it with the variable removed
  (`env -u ELECTRON_RUN_AS_NODE "./Tonna Exiled Exchange 2.exe"`).

### Checking a build

Do this after any upstream change to `main/electron-builder.yml`, or an
electron-builder bump:

- `main/dist/win-unpacked/resources/app-update.yml` names `Endre-Tonnessen` and this
  repo, `updaterCacheDirName: tonna-exiled-exchange-2-updater`, and
  `grep -ci kvan7` on it prints `0`. The release workflow's "Check fork identity in
  the build" step fails the run on this and on the packaged name below.
  (`latest.yml` can't be checked for this: it carries no repo.)
- The packaged `package.json` (inside `resources/app.asar`) has
  `name: tonna-exiled-exchange-2`, the `-tonna.N` version, and `main: main.js`:
  `node -e "const a=require('@electron/asar');console.log(a.extractFile('dist/win-unpacked/resources/app.asar','package.json').toString())"`.
- Run it once. The log says `Checking for update`, and
  `%APPDATA%\tonna-exiled-exchange-2` appears. Before any release is published, the
  updater reports "No published versions on GitHub". That's the fork's repo
  answering.

### Checking OpenCV in a packaged build (R7)

FINDINGS R7. A `--dir` build ran 12 s without a dialog, but nobody has watched the
packaged app load OpenCV on a real rune scan.

**Build** (about 1 minute once `node_modules` exist; the renderer build is 10 s). A
test version keeps it from being mistaken for a release:

```sh
cd renderer && npm run build
cd ../main && node build/script.mjs --prod
npx --no -- electron-builder --win --x64 --config electron-builder.fork.yml \
  --publish never -c.extraMetadata.version=1.0.101-tonna.3-r7test
```

Output is in `main/dist/`: `Tonna-Exiled-Exchange-2-1.0.101-tonna.3-r7test-portable.exe`
and `...-Setup-...-r7test.exe`. Confirm `main/dist/win-unpacked/resources/opencv/`
holds `opencv.js`, `LICENSE` and `README.md`.

**Which file to run.** Use the portable. The installer and the portable use the
same settings folder (`%APPDATA%\tonna-exiled-exchange-2`) and the same app id as
an installed fork build, so the Setup `.exe` would replace the installed copy, and
a running installed copy blocks the portable (single instance): quit it first. A
published release would update an installed copy by itself; an `r7test` version
sorts above `tonna.3` and would not be offered a downgrade.

**Copy `%APPDATA%\tonna-exiled-exchange-2\apt-data` somewhere safe first:** a test build reads
and writes the real settings.

**Check** (start it from Explorer, not a VS Code terminal; see the traps above):

1. Settings, then the Expedition Price Check widget: leave **Rune tracking**
   on **Off**. Put the game's Runeshape Combinations panel on screen
   and press the **Scan hotkey** as the first press after starting
   the app. Note how long until the price column shows. Quit the app.
2. Start it again. Set **Rune tracking** to **Gold-framed runes** (the capture
   region must already fit the panel). Again make the first press after starting
   the app. Compare: the price column must appear as fast as in step 1, since the
   OpenCV load runs in parallel with the OCR.
3. Success: rune names and gilding marks appear on the rows a moment after the
   prices, and no error dialog shows.
4. Failure: no rune marks on any row, or an error dialog. Open Settings, **Debug**
   tab (the log lives in memory for this session only, there is no file). A line
   `error [Shortcuts] rune detection unavailable: OpenCV could not be loaded ...`
   means the packaged load failed. It is logged once per session. Zero rune rows
   without that line is a calibration problem instead (the region), not R7.
   Tick the Debug tab's hotkey logging box to also get a line per scan with the row
   and cell counts and the detection time.

## Syncing upstream before a release

See `LOCAL_DIVERGENCE.md` → Syncing. In short:
1. Fetch the `upstream` remote and merge an upstream **release tag**
   (`upstream/vX.Y.Z`) on a `sync/<tag>` branch into the current release branch.
2. Keep upstream's workflow files deleted (`git rm` on a modify/delete conflict),
   and delete any new one.
3. Ship it with the next release PR.

## Known limits

- **Unsigned.** SmartScreen warns on first run (**More info → Run anyway**). There's
  no code-signing certificate.
- **Untested in practice:**
  - the installed updater finding and applying a newer fork release (needs two
    published releases);
  - price check and rune tracking in game from a packaged build.
- **OpenCV ships in the build** (`resources\opencv`, vendored from
  `main/vendor/opencv`) and loads lazily on the first rune scan. Nothing is
  downloaded. Whether it loads in the packaged app is still unconfirmed in game:
  see "Checking OpenCV in a packaged build (R7)" above.
- **Settings don't carry over from upstream automatically.** Copy
  `%APPDATA%\exiled-exchange-2\apt-data\config.json` across before the first start
  if you want them.
