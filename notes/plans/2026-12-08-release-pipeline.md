# Release Pipeline and Fork Isolation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a hand-started GitHub release of a Windows installer + portable `.exe` with
`SHA256SUMS` and attestations, under a fork identity that can never update to,
collide with, or write to upstream.

**Architecture:** a fork-only electron-builder config (`extends` upstream's) gives
identity and the updater target without touching upstream files. Two new
workflows — `ci.yml` (PRs into `main`) and `release.yml` (manual, build job
read-only, release job runs no npm). A Claude Code `PreToolUse` hook and a
fetch-only `upstream` remote stop agent writes to upstream.

**Tech Stack:** electron-builder 26, electron-updater, GitHub Actions, `gh`, Node 24.

**Spec:** `notes/specs/2026-12-08-release-pipeline-design.md` — read it first.

## Global Constraints

- Upstream repo: `Kvan7/Exiled-Exchange-2`. Fork repo: `Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker`.
- `appId: com.tonna.exiled-exchange-2`; `productName: Tonna Exiled Exchange 2`; visible name `Tønna Exiled Exchange 2`. `ø` only in visible names, never in a path, file name or ID.
- Version `<main/package.json version>-tonna.<n>`, tag `v<version>`; `<n>` restarts at 1 per upstream version. Never edit `version` in `main/package.json`.
- Artifacts: `Tonna-Exiled-Exchange-2-Setup-${version}.exe`, `Tonna-Exiled-Exchange-2-${version}-portable.exe`, `SHA256SUMS`, `latest.yml` + identical `tonna.yml`, installer `.blockmap`.
- Upstream files (`main/electron-builder.yml`, `main/package.json`, upstream workflows) stay untouched; the only upstream source edit is `about.vue`.
- Every workflow: top-level `permissions: {}`, repo guard `github.repository == 'Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker'`, every action pinned to a full commit SHA with `# vX.Y.Z` comment, `persist-credentials: false` on checkout.
- npm: `npm ci --ignore-scripts` (`--legacy-peer-deps` in `main`); only allowed script: `npm rebuild electron --ignore-scripts=false`, and only if the dry build proves it's needed. Always `npx --no -- <tool>`.
- Commits: no agent attribution, no `Co-Authored-By` (CLAUDE.md overrides the harness). Check staged diff for personal data before each commit.
- Work on `feat/release-pipeline`; one release PR into `main`, merged with `gh pr merge --merge` (not squash).

## Review Focus

1. `app-update.yml` in the build naming upstream, or naming both repos → Task 5 reads it and fails on any `Kvan7`.
2. `gh api` with `-f`/`-F`/`--input` (implicit POST) against upstream slipping past the hook → Task 2 test case.
3. A second run for an existing version creating a duplicate draft → Task 7 fails the run if tag or release `v$VERSION` exists.
4. `ø` mangled in the Start-menu or uninstall name → Task 5 silently installs in the VM and reads both back.
5. Owner compares `Get-FileHash` (uppercase) with `SHA256SUMS` (lowercase) by eye and thinks they differ → the notes' PowerShell snippet compares case-insensitively and prints OK/MISMATCH.

---

### Task 0: Owner steps on GitHub (gate — nothing below starts until done)

- [ ] Rename `feature/expedition-check` → `main` (Settings → Branches); confirm its ruleset still applies to `main`.
- [ ] Remove `master`'s protection; delete `master`.
- [ ] Actions tab: disable *Build*, *Docs*, *Tests*.
- [ ] Agent verifies: `gh api repos/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker/branches --jq '.[].name'` lists `main`, no `master`; `gh workflow list --all` shows the three as `disabled_manually` (if the token can't read it, ask the owner to confirm).

### Task 1: Local git and gh setup (no commit)

- [ ] `git fetch origin --prune`; `git branch -m feature/expedition-check main`; `git branch -u origin/main main`; `git remote set-head origin -a`.
- [ ] `git remote add upstream https://github.com/Kvan7/Exiled-Exchange-2.git`; `git config remote.upstream.tagOpt --no-tags`; `git config --add remote.upstream.fetch '+refs/tags/*:refs/tags/upstream/*'`.
- [ ] `gh repo set-default Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker`.
- [ ] Verify: `git fetch upstream` → `git tag -l 'upstream/v0.16.3'` prints one line and `git tag -l 'v0.16.3'` prints nothing; `gh repo set-default --view` prints the fork.
- [ ] `git switch -c feat/release-pipeline main`; commit the spec and this plan: `git add notes/specs/2026-12-08-release-pipeline-design.md notes/plans/2026-12-08-release-pipeline.md && git commit -m "Spec and plan for the release pipeline"`.

### Task 2: DROPPED by the owner (2026-12-08) — no agent-side upstream limits

Kept for the record only; do not implement.

### (dropped) Hook that blocks agent writes to upstream

**Files:**
- Create: `.claude/hooks/block-upstream-writes.mjs`, `.claude/hooks/block-upstream-writes.test.mjs`
- Modify: `.claude/settings.json` (keep `claudeMdExcludes`)

**Interfaces:**
- Produces: `export function isUpstreamWrite(command: string): boolean`. As a script (stdin = hook JSON `{tool_name, tool_input: {command}}`): exit 2 with a reason on stderr when blocked, else exit 0. If stdin doesn't parse and contains `kvan7` (any case), exit 2 (fail closed).

- [ ] **Step 1: Write the failing test** (`node:test`, `node:assert`), table-driven:

| Command | Blocked |
|---|---|
| `gh pr create --repo Kvan7/Exiled-Exchange-2 --base master` | yes |
| `gh issue comment 5 -R kvan7/exiled-exchange-2 -b hi` | yes |
| `gh api -X POST repos/Kvan7/Exiled-Exchange-2/issues` | yes |
| `gh api --method=PATCH repos/Kvan7/Exiled-Exchange-2/pulls/1` | yes |
| `gh api repos/Kvan7/Exiled-Exchange-2/issues -f title=x` | yes (implicit POST) |
| `git push https://github.com/Kvan7/Exiled-Exchange-2.git main` | yes |
| `git push upstream main` | yes |
| `gh release view v0.16.3 -R Kvan7/exiled-exchange-2` | no |
| `gh api repos/Kvan7/Exiled-Exchange-2/releases --jq '.[0].tag_name'` | no |
| `git fetch upstream` | no |
| `gh pr create --base main --title x` | no |

- [ ] **Step 2:** `node --test .claude/hooks/` → FAIL (module missing).
- [ ] **Step 3:** implement. Rule: block if the command mentions upstream (`kvan7/exiled-exchange-2`, case-insensitive) and contains a write (`gh (pr|issue|release|label|repo|workflow|run|secret|variable) (create|edit|merge|close|reopen|comment|delete|review|upload|rename|archive|run|enable|disable|set)`, or `gh api` with `-X`/`--method` other than GET, or `gh api` with `-f`/`-F`/`--field`/`--raw-field`/`--input`, or `git push`); also block `git push upstream` regardless of URL.
- [ ] **Step 4:** `node --test .claude/hooks/` → all pass.
- [ ] **Step 5:** register in `.claude/settings.json`: `hooks.PreToolUse` with matcher `Bash|PowerShell`, command `node "$CLAUDE_PROJECT_DIR/.claude/hooks/block-upstream-writes.mjs"`. Live check, harmless even if the hook isn't loaded: run `echo gh pr create --repo Kvan7/Exiled-Exchange-2` via Bash and via PowerShell; the hook must block both (it sees the command text). Never live-test with a real write command. If hooks reload only on restart, say so and check in the next session.
- [ ] **Step 6:** commit `Block agent commands that write to upstream` with a short reason in the body.

### Task 3: Docs for the new branch model

**Files:** `CLAUDE.md`, `LOCAL_DIVERGENCE.md`, `ROADMAP.md` (§12), `DEVELOPING.md`, `.claude/skills/analyze-prior-art/SKILL.md`; memory notes under `C:\Users\dev\.claude\projects\w--Exiled-Exchange-2\memory\`. Leave dated `notes/plans/2026-12-08-workspace-*` and `notes/specs/2026-12-08-workspace-*` as written; check `notes/prior-art/*.md` hits case by case (most mean other repos' branches).

- [ ] Replace `feature/expedition-check` → `main` where it means the fork's main branch; `master` mirror → the `upstream` remote and tag merges; `origin/master...HEAD` → `upstream/master...HEAD` (merge-base = last merged upstream commit).
- [ ] `LOCAL_DIVERGENCE.md`: rewrite "Syncing" to the spec's procedure (fetch-only remote, `sync/<tag>` off the current feature branch, merge `upstream/vX.Y.Z`, check `.github/workflows/` for new files → owner disables them). Add row **8. Upstream workflows disabled in the Actions UI** (drop when: never; careful: a new upstream workflow file is enabled by default).
- [ ] `CLAUDE.md`: default branch is `main`; working model (feature branch collects work → one release PR into `main`, merge commit); `--base main` only for release PRs; mention the hook and the fetch-only remote in one line each.
- [ ] `ROADMAP.md` §12: point at the spec; replace "agents may not change workflows" with the owner's permission.
- [ ] Verify: `git grep -n "feature/expedition-check\|origin/master"` hits only the dated historical notes.
- [ ] Commit `Rename the fork's branch model: main, upstream via tag merges`, body with the reasoning (spec "Approaches" → Branches).

### Task 4: Fork identity, updater target, About page

**Files:**
- Create: `main/electron-builder.fork.yml`
- Modify: `renderer/src/web/settings/about.vue:5,10,16,76`, `LOCAL_DIVERGENCE.md`

- [ ] `main/electron-builder.fork.yml`: `extends: ./electron-builder.yml`, then the spec's Part 2 table (`appId`, `productName`, `nsis.shortcutName` and `nsis.uninstallDisplayName` = `Tønna Exiled Exchange 2`, `publish` = one github entry for the fork, `win.target` nsis + portable x64, `nsis.artifactName` and `portable.artifactName` per Global Constraints). A header comment says why the file exists and that upstream's config is deliberately untouched. Save as UTF-8.
- [ ] `about.vue`: line 5 text → `Tønna Exiled Exchange 2`; the three Kvan7 URLs → the fork's `/releases` and `/issues`.
- [ ] `LOCAL_DIVERGENCE.md`: row **9. Fork packaging identity and updater target** (new file; drop when: never; careful: depends on upstream's `electron-builder.yml` keys — re-run the Task 5 checks after any upstream change to it) and row **10. About page names and links the fork** (`about.vue`; drop when: never; careful: re-apply on conflict).
- [ ] Verify: `cd renderer && npx --no -- vue-tsc --noEmit && npm run lint`.
- [ ] Commit `Give fork builds their own identity and point the updater at this repo`, body: the repository-field finding and why a separate config file.

### Task 5: Dry build in the DevVM (verifies Task 4; no commit unless fixes)

Tell the owner first: ~10–15 min; electron-builder downloads Electron and NSIS from their publishers into its cache.

- [ ] `cd renderer && npm ci && npm run make-index-files && npm run build`; `cd main && npm ci --legacy-peer-deps && node build/script.mjs --prod` (no `npm rebuild electron` yet).
- [ ] `cd main && npx --no -- electron-builder --win nsis portable --x64 --config electron-builder.fork.yml --publish never -c.extraMetadata.version=0.16.3-tonna.0`. If it fails for want of `node_modules/electron/dist`, run `npm rebuild electron --ignore-scripts=false`, retry, and record that CI needs it.
- [ ] Check, recording each result:
  - `main/dist/` holds exactly the two artifact names from Global Constraints, plus `latest.yml` and the `.blockmap`.
  - `dist/win-unpacked/resources/app-update.yml` contains `owner: Endre-Tonnessen` and the fork repo, and no `Kvan7` (`grep -ci kvan7` = 0).
  - `npx --no -- asar extract-file dist/win-unpacked/resources/app.asar package.json` (or `@electron/asar` API): `name`, `version: 0.16.3-tonna.0`, `productName: Tonna Exiled Exchange 2`, `main: main.js`.
  - Install silently: `Tonna-Exiled-Exchange-2-Setup-0.16.3-tonna.0.exe /S`; Start-menu shortcut file name and HKCU uninstall `DisplayName` show `Tønna Exiled Exchange 2` intact; install dir is under `%LOCALAPPDATA%\Programs\Tonna Exiled Exchange 2` (or as electron-builder chooses — record it).
  - Start the installed exe for ~20 s: `%APPDATA%\Tonna Exiled Exchange 2` appears; no crash on start (the game isn't present, so nothing beyond start-up is checked). Stop it; uninstall `/S`.
- [ ] If anything fails, fix in `electron-builder.fork.yml` and rerun; commit fixes with what the check showed.
- [ ] Report: what passed, what wasn't verifiable (updater against a real release, OCR in game, SmartScreen).

### Task 6: PR check workflow

**Files:** Create `.github/workflows/ci.yml`.

- [ ] Install `actionlint` for this session on `C:` from rhysd/actionlint's GitHub release, SHA-256 checked against its published checksums file.
- [ ] Write `ci.yml` per spec "PR check": `on: pull_request: branches: [main]`, job `check` on `windows-2025`, `permissions: contents: read`, repo guard, Node 24, steps as listed in the spec (plus `npm rebuild electron --ignore-scripts=false` only if Task 5 needed it).
- [ ] Pin each action: resolve the latest release tag of each major used upstream (`actions/checkout@v6`, `actions/setup-node@v6`) to its commit SHA with `gh api repos/<owner>/<action>/commits/<tag> --jq .sha`.
- [ ] Verify: `actionlint .github/workflows/ci.yml` is clean.
- [ ] Commit `Add a PR check for main`.

### Task 7: Release workflow and notes template

**Files:** Create `.github/workflows/release.yml`, `.github/release-notes-template.md`.

**Interfaces:**
- `workflow_dispatch.inputs.fork_build`: number, required.
- Build job output / artifact `release-files`: the two `.exe`, `.blockmap`, `latest.yml`, `tonna.yml`, `SHA256SUMS`, `VERSION` (one line), `UPSTREAM_VERSION` (one line).
- Template placeholders: `{{VERSION}}`, `{{UPSTREAM_VERSION}}`, `{{SHA}}`, `{{REPO}}`, `{{SETUP_EXE}}`, `{{PORTABLE_EXE}}`, `{{COMPARE}}` (a compare link from the newest published `v*-tonna.*` release, or `First fork release.` when none).

- [ ] Template text per spec Part 3 "Release-notes template". The verify snippet must compare case-insensitively and print a verdict, e.g.:

```powershell
$want = (Select-String -Path .\SHA256SUMS -Pattern '{{SETUP_EXE}}').Line.Split(' ')[0]
$got  = (Get-FileHash .\{{SETUP_EXE}} -Algorithm SHA256).Hash
if ($got -eq $want) { 'OK' } else { 'MISMATCH - do not run it' }
```

- [ ] `release.yml` per spec Part 3: guard adds `github.ref == 'refs/heads/main'`; `concurrency: release`; job `build` (`windows-2025`, `contents: read`) fails early if `git ls-remote --tags origin "v$VERSION"` returns anything; `SHA256SUMS` via `sha256sum` (bash) over the two `.exe`; `tonna.yml` = copy of `latest.yml`. Job `release` (`ubuntu-latest`, `contents: write`, `id-token: write`, `attestations: write`, `GH_TOKEN: ${{ github.token }}`): fail if `gh release view "v$VERSION"` succeeds (catches an earlier draft); attest both `.exe` with `actions/attest-build-provenance`; render the template with `sed`; `gh release create "v$VERSION" --draft --prerelease --target "$GITHUB_SHA" --repo "$GITHUB_REPOSITORY" --title "Tønna Exiled Exchange 2 v$VERSION" --notes-file notes.md <files>`.
- [ ] Render the template locally once with sample values and read the result; `actionlint .github/workflows/release.yml` clean.
- [ ] **`RELEASING.md`** (repo root, owner request): how to cut a release (feature branch → release PR → Run workflow → check draft → publish), the version scheme, the asset list and which file is for what, how to verify a download (checksum snippet, `gh attestation verify`), the updater's behaviour (installer updates from this repo only, reading `tonna.yml`/`latest.yml`; portable only announces), why upload goes through `gh` and the two-job permission split, the upstream sync procedure in short (pointing at `LOCAL_DIVERGENCE.md`), and the known limits (unsigned/SmartScreen, checksum ≠ clean build, OpenCV first-run download, don't run beside upstream at once). Link it from `CLAUDE.md` and ROADMAP §12.
- [ ] Commit `Add a manual release workflow with checksums and provenance` (including `RELEASING.md`), body: the two-job permission split and why upload goes through `gh` instead of electron-builder.

### Task 8: Release PR into main

- [ ] Final local check: renderer `vue-tsc`, lint; main `tsc --noEmit`, lint, `vitest run`; `node --test .claude/hooks/`.
- [ ] Review the full staged history for personal data (`git diff main...feat/release-pipeline`).
- [ ] Push; `gh pr create --base main --head feat/release-pipeline`, body: summary per part, what was verified (Task 5 report), what wasn't. No agent attribution.
- [ ] Wait for `ci.yml` on the PR. If it fails, fix on the branch. When green: `gh pr merge --merge --delete-branch`. If merge is refused, stop and tell the owner.

### Task 9: First draft release

- [ ] Owner: Actions → *Release* → Run workflow on `main`, `fork_build = 1` (the agent's token likely can't dispatch; try `gh workflow run release.yml -f fork_build=1` once, and on 403 hand over).
- [ ] Agent: when the run ends, download the draft's assets to the scratchpad; check `sha256sum -c SHA256SUMS`; `gh attestation verify <each exe> --repo Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker`; `grep -ci kvan7 latest.yml` = 0; read the rendered notes.
- [ ] Owner fills in "Fork changes", publishes the draft, then downloads on the gaming PC and runs the notes' verify snippet.
- [ ] Update ROADMAP §12 to "done" with what remains unverified; commit on the next feature branch.
