# Release pipeline and fork isolation — design

Date: 2026-12-08. Implements ROADMAP.md §12. Status: draft for owner review.

## Intent

The owner wants to run this fork on their own gaming PC, which has no Node: a
Windows `.exe` downloaded from this repo's GitHub releases, with a `SHA256SUMS`
file to check the download. Every build must be plainly a private, unofficial fork.

Two hard rules from the owner, which shape everything below:

1. **Upstream (Kvan7/Exiled-Exchange-2) must never be affected** — not by the
   installed app, not by this repo's Actions, not by the owner's account via
   agent commands.
2. **The fork must not disrupt an upstream install on the same PC** — its own
   app identity, install folder, settings folder and process name.

## Goals

- A manual GitHub Actions release that builds Windows installer + portable `.exe`,
  `SHA256SUMS`, build-provenance attestations, and a **draft** release the owner
  publishes by hand.
- A fork identity distinct from upstream, with "Tønna" in the visible name.
- An updater that only ever looks at this repo.
- A branch layout that fits a fork growing beyond Expedition: one `main`, upstream
  merged in by release tag through a PR.
- Guard rails so neither the agent nor CI can write to upstream.

## Non-goals

- macOS or Linux builds (the fork's OCR is Windows-only).
- Code signing (no certificate; SmartScreen will warn, and the notes say so).
- Automatic releases on push.
- Distribution to anyone but the owner.

## Anti-goals (a failure even if it builds)

- An installed fork build that updates itself to upstream's release.
- A fork installer that closes, replaces or uninstalls upstream's app.
- Any workflow in this repo that tries to write to Kvan7's repo.
- Install scripts or build code running with a write-capable token.
- Upstream files modified where a new file would do (merge cost; see CLAUDE.md
  Conventions).

## Facts this design rests on (checked 2026-12-08)

- electron-builder takes the publish owner/repo from `main/package.json`
  `repository` **before** the git remote (`app-builder-lib/out/util/repositoryInfo.js`
  `_getInfo`). That field names Kvan7, so today's build bakes upstream into
  `app-update.yml`. Confirmed from code; not tested with a built app.
- `0.16.3-x.1` is a semver pre-release and sorts **below** `0.16.3`.
- Upstream's `main.yml`, `test.yml` and `pages.yml` all trigger on pushes to
  `master` (and `test.yml` on PRs to `master`/`dev`). For `push` events GitHub
  runs the workflow files **at the pushed commit**, so editing them on our branch
  cannot stop a `master` push from running upstream's copies.
- A workflow's `GITHUB_TOKEN` can only write to the repo it runs in. CI cannot
  mutate upstream; the upstream workflows would merely run here and fail.
- `master` and `feature/expedition-check` are protected on GitHub; the agent's
  token gets 403 on Actions settings. Branch rename, deletion of `master`, and
  disabling workflows are therefore owner steps in the web UI.
- The app's "About" page links to upstream's releases and issues
  (`renderer/src/web/settings/about.vue:10,16,76`).
- WindowsOcr spawns `powershell.exe` on a script under the install folder
  (`main/src/vision/WindowsOcr.ts:58`); OpenCV loads from `userData`. Both see
  file paths derived from the product name.
- electron-builder's schema supports `extends`, `executableName`, `artifactName`,
  `nsis.shortcutName`, `nsis.uninstallDisplayName`.
- **Updater channel files.** With the github provider, electron-builder writes only
  `latest.yml` (`computeChannelNames` in `app-builder-lib/out/publish/updateInfoBuilder.js`).
  electron-updater, seeing a pre-release current version, sets `allowPrerelease`,
  picks releases whose tag has the same pre-release id (`tonna`), asks for
  `tonna.yml`, and falls back to `latest.yml` on a miss
  (`electron-updater/out/providers/GitHubProvider.js` ~L51–73, L120–133).
- Branch protection here is a ruleset, not classic protection (`protection.enabled`
  is false while `protected` is true), with **no required status checks**; recent
  PRs carry no checks at all. Disabling upstream's *Tests* blocks no merge.
- Upstream's `main.yml` packages on `windows-2025` with Node 24.

## Approaches considered

**Where to build.** (a) GitHub Actions, manual trigger — clean machine, the only
way to get attestations. (b) By hand in the DevVM — no workflow, no attestation,
depends on VM state. **Chosen: (a) for releases, (b) once as a dry run** to catch
build problems before CI.

**Trigger.** `workflow_dispatch` vs pushing a tag. **Chosen: `workflow_dispatch`**
— a stray tag can't start a build, and the owner's trigger is explicit.

**Who uploads.** electron-builder `-p onTagOrDraft` (upstream's way) vs
`--publish never` + `gh release`. **Chosen: `gh release`** — one step owns the
release, adds `SHA256SUMS` and notes, and runs no npm code.

**Updater.** Point at the fork vs disable. **Chosen: point at the fork** via a
fork-only config file; disabling would need an edit to upstream's
`AppUpdater.ts` and leaves the UI in an "error" state.

**Identity.** Shared with upstream vs separate. **Chosen: separate** (owner).

**Ship.** Installer + portable vs one. **Chosen: both, Windows x64 only** —
upstream's layout minus other OSes; installer self-updates, portable needs no install.

**Branches.** (A) rename to `main`, keep `master` mirror; (B) `main` +
`upstream-mirror`; (C) `main` only, upstream via a fetch-only remote and tag
merges through `sync/<tag>` PRs. **Chosen: C** (owner) — nothing upstream-shaped
lives on GitHub, so no push can trigger upstream's workflows, and each sync is a
reviewable PR. Picking individual upstream commits was rejected: cherry-picks
reappear as duplicates or conflicts at the next merge.

## Design

Four parts, landing in this order. Owner steps are marked **[owner]**.

### Part 1 — Branch layout and upstream isolation

**[owner] on GitHub, before anything else:**
1. Settings → Branches → rename `feature/expedition-check` to `main`. Then check
   the ruleset that protects it still applies to `main`: a ruleset that targets the
   branch by name may not follow a rename (unverified); one targeting "Default
   branch" does.
2. Remove `master`'s protection rule; delete `master`.
3. Actions tab → disable workflows *Build* (`main.yml`), *Docs* (`pages.yml`),
   *Tests* (`test.yml`). This covers every branch and leaves upstream's files
   untouched, so merges stay clean.
4. Optional: delete merged short-lived branches.

**Agent, locally:**
- Rename the local branch, track `origin/main`, `git remote set-head origin -a`,
  prune.
- Add `upstream` as a remote (fetch use only by convention).
- Fetch upstream tags into their own namespace so they don't mix with fork tags
  or get pushed with `--tags`: `tagOpt = --no-tags` plus a refspec
  `+refs/tags/*:refs/tags/upstream/*`. Merges then name `upstream/v0.16.4`.
- `gh repo set-default Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker`, so
  an `upstream` remote can never become `gh`'s default.
- **Dropped by the owner (2026-12-08):** the hook below and the disabled push URL
  for `upstream`. No agent-side limits on upstream; kept here for the record.
- ~~**Hook:**~~ a `PreToolUse` hook in `.claude/settings.json` (matching Bash and
  PowerShell) runs `.claude/hooks/block-upstream-writes.mjs`. It blocks any command
  that names `Kvan7/Exiled-Exchange-2` (case-insensitive) together with a write:
  `gh pr|issue|release|repo|label|workflow` create/edit/merge/close/comment/delete,
  `gh api` with a non-GET method, `git push` to that URL. Reads
  (`release list|view`, `api` GETs, `fetch`) pass. It's a seatbelt for agents,
  not a security boundary; the token's scope is the boundary.

**Docs (one PR into `main`):** update every reference to `feature/expedition-check`,
`master` as the mirror and `origin/master...HEAD` — at least `CLAUDE.md`,
`LOCAL_DIVERGENCE.md` (rewrite "Syncing": the tag-merge procedure, the
`.github/workflows/` check, and the divergence diff against
`upstream/<last merged tag>`), `ROADMAP.md`, `DEVELOPING.md`,
`.claude/skills/analyze-prior-art/SKILL.md`, and the memory notes. Dated
historical notes (`notes/plans/2026-12-08-*`, `notes/specs/2026-12-08-workspace-*`)
stay as written. Also correct CLAUDE.md's claim that the repo's default branch is
`master`, and replace its "every change lands by PR into feature/expedition-check"
rule with the working model below.

New sync procedure:

```sh
git fetch upstream                              # tags land as upstream/vX.Y.Z
git switch -c sync/v0.16.4 <current feature branch>
git merge upstream/v0.16.4                      # resolve per LOCAL_DIVERGENCE.md
git diff --name-status HEAD~1 HEAD -- .github/workflows   # new upstream workflow? [owner] disable it
gh pr create --base <current feature branch>
```

**This work itself** lands the same way: on `feat/release-pipeline`, then one
release PR into `main`, which is also the first PR the new `ci.yml` checks.

**Working model (owner, 2026-12-08):** work collects on a feature branch (fixes
and features together); when it's ready, **one release PR** goes into `main`.
`main` therefore only ever holds released-ready states, and the release workflow
runs from it. Upstream syncs (`sync/<tag>`) merge into the current feature branch,
not straight into `main`, so `main` changes only through release PRs *(builder's
call)*.

Release PRs are merged with a **merge commit, not squash** *(builder's call; owner
may override)*: CLAUDE.md values the per-commit reasoning, and squashing a
many-commit release PR into one would erase it. If the repo's merge settings
disallow merge commits, raise it with the owner rather than squashing.

**PR check — `.github/workflows/ci.yml`:** `on: pull_request` with
`branches: [main]`; `permissions: contents: read`; same repo guard and SHA pinning
as the release workflow; one `windows-2025` job (matches where releases build):
`npm ci --ignore-scripts` in both packages (`--legacy-peer-deps` in `main`),
`make-index-files`, `vue-tsc --noEmit`, renderer lint, `tsc --noEmit` and lint in
`main`, `vitest run` in `main`, and `node build/script.mjs --prod` so a broken
bundle fails the PR, not the release. Renderer `vitest` stays out while the known
`augment.test.ts` failure stands. Not made a required check in the ruleset —
that's a repo setting; the owner may add it.

### Part 2 — Fork identity and updater

A new file, `main/electron-builder.fork.yml`, `extends: ./electron-builder.yml`
and overrides. Upstream's `electron-builder.yml` and `package.json` stay untouched.

| Setting | Value |
|---|---|
| `appId` | `com.tonna.exiled-exchange-2` |
| `productName` | `Tonna Exiled Exchange 2` (ASCII: drives exe name, install dir, `userData`) |
| `nsis.shortcutName`, `nsis.uninstallDisplayName` | `Tønna Exiled Exchange 2` (visible only) |
| `publish` | `provider: github`, `owner: Endre-Tonnessen`, `repo: Exiled-Exchange-2-Expedition-Checker` |
| `win.target` | `nsis` and `portable`, x64 only |
| `artifactName` | `Tonna-Exiled-Exchange-2-Setup-${version}.exe` (nsis), `Tonna-Exiled-Exchange-2-${version}-portable.exe` (portable) |

`ø` appears only in names Windows displays, never in a path or file name: the
OCR's PowerShell spawn and OpenCV load from paths, and GitHub may rewrite non-ASCII
asset names (unverified), which would break `SHA256SUMS`.

**Version:** `<upstream version>-tonna.<n>`, e.g. `0.16.3-tonna.1`; tag
`v0.16.3-tonna.1`. Injected at build time (`-c.extraMetadata.version=…`), so
`package.json` keeps upstream's version and doesn't conflict at every sync. The
pre-release ordering is harmless once the updater sees only fork releases.
`<n>` restarts at 1 for each new upstream version (`0.16.4-tonna.1` sorts above
`0.16.3-tonna.9` under semver) *(builder's call)*.

**Channel file** *(builder's call)*: upload `latest.yml` and an identical copy named
`tonna.yml`, so the updater finds its first choice and doesn't depend on the
fallback.

**About page:** point the releases/issues links in `about.vue` at the fork. New
`LOCAL_DIVERGENCE.md` row.

**`LOCAL_DIVERGENCE.md` rows:** fork packaging identity + updater
(`electron-builder.fork.yml`, new file — record that it depends on upstream's
config keys staying compatible), `about.vue` links, upstream workflows disabled
in the Actions UI (expiry: never; hazard: new upstream workflows at each sync).

### Part 3 — Release workflow

`.github/workflows/release.yml`, `on: workflow_dispatch` with one input,
`fork_build` (integer ≥ 1).

- **Guard:** every job `if: github.repository == 'Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker' && github.ref == 'refs/heads/main'`.
- **Top-level `permissions: {}`**; each job grants its own.
- `concurrency: release` so two runs can't race.
- **Third-party and GitHub actions pinned to full commit SHAs**, version in a comment.

**Job `build`** (`windows-2025`, `permissions: contents: read`):
1. Checkout with `persist-credentials: false`; setup-node 24 (matches upstream).
2. Compute `VERSION = <main/package.json version>-tonna.<fork_build>`; fail if
   tag `v$VERSION` already exists.
3. `renderer`: `npm ci --ignore-scripts`, `make-index-files`, `vue-tsc --noEmit`,
   lint, `build`. Renderer `vitest` is skipped while the known
   `augment.test.ts` failure stands (ROADMAP §7 / CLAUDE.md baseline); revisit
   once fixed.
4. `main`: `npm ci --ignore-scripts --legacy-peer-deps`, `tsc --noEmit`,
   `vitest run`, `node build/script.mjs --prod`.
5. `electron-builder --win --config electron-builder.fork.yml --publish never -c.extraMetadata.version=$VERSION`.
   No install scripts run anywhere if electron-builder fetches its own Electron
   for packaging (to confirm in the dry build; if `electron`'s postinstall turns
   out to be needed, `npm rebuild electron --ignore-scripts=false` — the
   CLAUDE.md allowlist).
6. `SHA256SUMS` over the two `.exe` files (`sha256sum` format, `<hash>  <name>`,
   which PowerShell users compare against `Get-FileHash`).
7. Upload as a workflow artifact: both `.exe`, the installer `.blockmap`,
   `latest.yml` (the updater needs it), `SHA256SUMS`, and `VERSION`.

**Job `release`** (`ubuntu-latest`, needs `build`;
`permissions: contents: write, id-token: write, attestations: write`). Runs no
npm and no project code:
1. Download the artifact.
2. `actions/attest-build-provenance` over both `.exe` files.
3. Render `.github/release-notes-template.md` (plain placeholder substitution).
4. `gh release create v$VERSION --draft --target $GITHUB_SHA --repo $GITHUB_REPOSITORY --title "Tønna Exiled Exchange 2 v$VERSION" --notes-file … <assets>`.
   A draft creates no tag until the owner publishes it.

Why the two-job split: all npm and build code runs with a read-only token; the
only job holding write and attestation rights executes nothing from npm.

**Release-notes template** (`.github/release-notes-template.md`):
- Private, unofficial fork for one player; not affiliated with Kvan7's
  Exiled Exchange 2, Awakened PoE Trade, or Grinding Gear Games.
- Based on upstream `v<upstream version>`; built from commit `<sha>`.
- Fork changes: a placeholder the owner fills in the draft, plus a compare link
  from the previous fork tag.
- Assets: which file is which (installer self-updates from this repo only;
  portable doesn't update).
- Verify the download (PowerShell):
  `(Get-FileHash .\<file> -Algorithm SHA256).Hash` compared with `SHA256SUMS`;
  `gh attestation verify .\<file> --repo Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker`.
  A checksum proves the file matches the build, not that the build is clean.
- Unsigned: SmartScreen will warn ("More info" → "Run anyway").
- First run downloads the OpenCV runtime into `%APPDATA%`.
- Installs beside upstream without touching it, but don't run both at once
  (both register the same hotkeys and overlay).

### Part 4 — Dry build, then first release

- **Dry build in the DevVM** (after Part 2): renderer and main builds, then
  `electron-builder --win portable --config electron-builder.fork.yml --publish never -c.extraMetadata.version=0.16.3-tonna.0`.
  Check: file names; `app-update.yml` inside the build names the fork **and only
  the fork** (the base config's `publish: ["github"]` must be replaced, not
  appended to); the packaged `package.json` has the fork name and version **and
  still `main: main.js`** (the `-c.extraMetadata.version` override must merge with
  the base `extraMetadata`); whether packaging needed `node_modules/electron/dist`
  at all; the exe starts in the VM
  and creates `%APPDATA%\Tonna Exiled Exchange 2`. Electron-builder downloads
  Electron and NSIS helpers at build time — allowed for this session (vetted
  publisher artefacts), noted in the report. Installer build too if practical.
- **First release:** the agent's token likely can't dispatch workflows (403 on
  Actions); **[owner]** clicks "Run workflow" on `main` with `fork_build = 1`.
  The agent then inspects the draft (assets, notes, checksums against the files)
  and the owner publishes it.

## Not verifiable here — state in the report

- The installed app's updater actually finding and applying a newer fork release
  (needs two published releases and the gaming PC).
- Price check and rune tracking working in the packaged build in game.
- SmartScreen behaviour on the owner's PC.
- Whether the `ø` in shortcut and uninstall names renders correctly on the PC.

## Left to the builder

- Exact SHAs for each action (look up the current release of each major version).
- Hook script details, as long as it fails closed on a parse error for commands
  naming upstream, and a test run shows one blocked and one allowed command.
- Whether `extends` deep-merges `win`/`nsis` objects or replaces them; set
  whatever the result needs to match the table above.
- The exact list of docs to update in Part 1 (grep for `feature/expedition-check`,
  `origin/master`, `master`).
