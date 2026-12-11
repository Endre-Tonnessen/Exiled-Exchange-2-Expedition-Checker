# Next upstream merge: v0.16.4

Upstream's release PR [Kvan7/Exiled-Exchange-2#1096](https://github.com/Kvan7/Exiled-Exchange-2/pull/1096)
(`dev` → `master`, titled v0.16.4) was open on **2026-12-11**. This note is a trial merge of
upstream `dev` at **`42a2b79f`** ("version bump") into `feat/0.16.3-tonna.3` at `aaf2c2b7`.
Read with [the ledger's sync procedure](../../LOCAL_DIVERGENCE.md#syncing). Delete this note
in the merge commit.

**Before merging:** wait for the `v0.16.4` tag, then check `git rev-parse upstream/v0.16.4^{commit}`
against `42a2b79f`. If it differs, list `git log --oneline 42a2b79f..upstream/v0.16.4` and
re-check the rows below against those commits.

## What upstream changed (43 commits, 193 files)

| Kind | Notable |
| --- | --- |
| Parser and price-check fixes | Crit chance in hundredths, Mask of the Sanguimancer, charm basetype, impossible socket counts, corrupted 5-mod tablets, socket-bound and saved augments, twice corrupted, pseudo movement speed, Russian "Unknown item", Verisium Remnant tablet mod |
| Stat matching v2 | `STAT_BY_MATCH_STR_V2` replaces `STAT_BY_MATCH_STR` inside `findAndResolveTranslation` |
| Features | Open in FilterBlade hotkey `499035b3`; online filter and `defaultCurrency` settings (config version 35 → 36); removable socketables; toggleable rarity chip on exact search; trap category; new shield types; item copy without Alt `133d9fc8` |
| Data and i18n | Data update; `item-drop.db.json` replaces `item-drop.jsonc`; Thai |
| Build | Index files built by a Vite plugin; `electron-overlay-window` 4.0.2 → 5.0.1; `electron` ^40.10.6; `patch-package` as `postinstall`; Tailwind class reformat over ~14 UI files |

## Conflicts (7, all mechanical)

| File | Resolution |
| --- | --- |
| `.github/workflows/main.yml`, `test.yml` | Modify/delete: `git rm` (row 8). No new workflow files. |
| `README.md` | Keep ours; upstream only bumped the download badge. |
| `main/package.json` | Scripts only: keep ours, add upstream's `postinstall`. |
| `renderer/package.json` | Scripts only: keep ours (`make-index-files`, `readme-images`, `specs` in lint), take upstream's `"check-types": "vue-tsc --noemit"`. |
| `main/package-lock.json` | Regenerate with `npm install --legacy-peer-deps` (row 3b). |
| `renderer/src/web/settings/about.vue` | Upstream's reordered classes, our title (row 10). |

## The trap: row 1 merges clean, its tests break

`stat-translations.ts` merges without conflict, and the fork's `+#` retry still works on top
of v2. But three fork tests in `renderer/specs/Parser/stat-translation.test.ts` still mock
`data.STAT_BY_MATCH_STR`, which upstream's merged `vi.mock` no longer stubs. They fail with
`mockImplementation is not a function`. Fix in the merge commit:

- `vi.mocked(data.STAT_BY_MATCH_STR)` → `vi.mocked(data.STAT_BY_MATCH_STR_V2)` (4 places).
- V2 returns the stat itself: `return SIGNED_TABLET_STAT;` / `return PHYS_DAMAGE_STAT;`
  instead of `{ stat, matcher }`.

With that, the file passes 15/15.

## Per ledger row

| Row | Verdict |
| --- | --- |
| 1. Signed placeholders | **Keep.** Upstream `en/stats.ndjson` still has 14 `+#` strings. Upstream added the Verisium Remnant mod unsigned, so the row's "absent from bundled data" example is out of date; the trade-fallback half stays for other mods. |
| 2. Magic tablets | **Keep.** The earlier survey guessed upstream fixed it; it didn't. A magic tablet still gets `rarity: nonunique` (`CONSUMABLE_CRAFTABLE_ITEM` excludes tablets), and toggling that chip sends `nonunique` either way. |
| 3, 11. Hooks | Merged clean; typecheck passes. |
| 3b, 15. `package.json`, lockfile | See Conflicts. eslint stays in `devDependencies`. |
| 4, 11. `app_i18n.json` | Merged clean. |
| 6. client-log test | Upstream didn't touch it. Keep. |
| 8. Workflows | See Conflicts. |
| 9, 13. `electron-builder.yml` | Unchanged upstream since the last survey; still run the `--dir` build checks. |
| 10. About page | See Conflicts. |
| Config | No collision: the fork never bumped `configVersion`. |

## Security audit (required before the merge PR is merged)

The owner wants both upstream's code and the packages it brings in audited. Upstream is
trusted for features, not blindly for code: a compromised maintainer account or dependency
would reach this app through the merge.

**Code:** review `git diff upstream/v0.16.3 upstream/v0.16.4`, excluding pure data
(`renderer/public/data/**`) and images. Look for:

- New network endpoints or URLs (`fetch`, `net.request`, WebSocket, `shell.openExternal`);
  the FilterBlade action `499035b3` adds one, so confirm where it sends item text.
- Process and file access: `child_process`, `exec`, `spawn`, `fs` writes, `eval`,
  `new Function`, dynamic `import()` of non-literal paths.
- Changes to IPC (`ipc/`), the preload script, `webPreferences`, the local server
  (`main/src/server.ts`), the updater and `electron-builder.yml`.
- Build-time code: `main/build/script.mjs`, the new Vite plugin
  `renderer/src/assets/vite-plugin-make-indexes.ts`, `make-index-files.mjs`, and the
  `patch-package` patch (it edits `node_modules` at install).
- Minified, encoded or oversized strings in source or in the `.ndjson`/`.json` data.
- `.github/**` (workflows and templates; ours stay deleted) and any agent-instruction files.

**Packages:** for every entry that changes in either `package-lock.json` (not just the
direct bumps), run the checks in the user CLAUDE.md "Project dependencies" section:

1. Exact name and `npm view <pkg>@<ver> scripts` (install scripts).
2. Age ≥ 7 days: `npm view <pkg> time --json`.
3. After install: `npm audit signatures`, `npm audit` and `npm audit --omit=dev`
   (row 15's baseline: 0 production advisories).
4. Maintainer changes on the direct bumps (`npm view <pkg> maintainers`).

List the changed entries with
`git diff upstream/v0.16.3 upstream/v0.16.4 -- '*/package-lock.json' | grep '"node_modules/'`.
Record the results in `notes/DEPENDENCIES.md`.

## Dependencies (need the owner's OK)

- `electron-overlay-window@5.0.1`: published 2026-11-24, ships `prebuilds/win32-x64`, so
  install scripts stay off. Re-check the CLAUDE.md install-scripts note.
- `patch-package@8.0.1`: no install scripts. Its only patch (`main/build/app-builder-lib+26.18.0.patch`)
  is for Linux AppImage; with `ignore-scripts=true` it never runs, which is fine on Windows.
- Run `npm audit signatures` after install, as usual.

## Trial result

`main`: `check-types` clean, tests pass (1 skipped: the local-only real-log test).
Renderer: `vue-tsc` clean; tests pass after the row-1 mock fix. Run with the pre-merge
`node_modules`, so the dependency bumps were not tested. Not run in the app or in game.
