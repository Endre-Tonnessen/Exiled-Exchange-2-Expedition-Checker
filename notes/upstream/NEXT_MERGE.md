# Next upstream merge: what's waiting

Survey of upstream's `dev` branch against `v0.16.3` (the last tag merged in), made
**2026-12-09** at upstream `dev` = `ee8fda0b`. Read with the ledger in
[LOCAL_DIVERGENCE.md](../../LOCAL_DIVERGENCE.md#syncing); this note only adds what
upstream has changed since.

**This is a snapshot, not the merge.** The fork merges release tags, and none newer than
`v0.16.3` existed on 2026-12-09. Whoever does the merge (person or agent) **must re-check
upstream for further changes first**: list `git log --oneline v0.16.3..upstream/<tag>`
and compare it with the commits below, then re-check every ledger row against the tag
actually being merged. Delete this note once the merge is done.

A read-only clone of upstream `dev` is in `external/Kvan7-Exiled-Exchange-2` (no
agent-instruction files in it on 2026-12-09). Never push to upstream: the `upstream`
remote has a push URL.

## What upstream changed (33 commits, 169 files)

| Kind | Commits | Notable |
| --- | --- | --- |
| Parser and price-check fixes | ~13 | Mask of the Sanguimancer `d95f53e1`; crit chance in hundredths `1631ee20`; charm basetype `9cca3261`; impossible socket counts `87540ae2`, `f415a716`; corrupted 5-mod tablets `14591e3d`; socket-bound and saved augments `be294a96`, `88dfc8c0`; Verisium Remnant tablet `b1021021`; pseudo movement speed `03e56ac7`; twice-corrupted `e131141f` |
| Stat matching v2 | 3 | `0a8fe61b`, `1167bd73`, `785b82c5` (`STAT_BY_MATCH_STR_V2`, `resolveHelpers`) |
| Features and UI | ~7 | Rarity chip toggleable on exact search `0b6b65cb`; removable saved augments `62d1cea5`; online filter and `defaultCurrency` settings, replacing `rememberCurrency` `420f2a60`; tailwind class reformat over ~14 UI files `4532bf4a` |
| Game data and i18n | ~4 | Data update `2e86db4d`; `item-drop.db.json` replaces `item-drop.jsonc` `ee8fda0b`, `561bea3b`; Thai `a45979b8`; `app_i18n.json` in 10 languages |
| Build, CI, dependencies | ~4 | Force X11 on Linux `7bb7ba86`: `electron-overlay-window` 4.0.2 → 5.0.1, adds `patch-package` as a `postinstall`; index files created automatically `ca7a05a0`, `854eb554` |

## Per ledger row

| Row | Upstream touched it? | Expect |
| --- | --- | --- |
| 1. Signed-placeholder stat matching | Yes, heavily (`stat-translations.ts` +171/−10, matching v2) | **A real conflict; not fixed upstream** (`stats.ndjson` still has 14 `"+#` strings, `dataParser` untouched). Re-apply both retry halves on top of v2. |
| 2. Magic tablets narrowed to magic-only | Yes (`0b6b65cb`) | **Probably fixed upstream:** the tablet carve-out is gone and the rarity chip is interactive, the row's drop condition. Confirm it narrows a magic tablet to magic, then drop the row. |
| 3. Expedition hooks | Yes (`Shortcuts.ts`, `Config.ts`, `widgets.ts`, `SettingsWindow.vue`, `build/script.mjs`) | Re-add the fork's registrations on upstream's versions. |
| 3b. `main` test runner, `package.json`, lockfile | Yes | Lockfile conflict. **Install scripts:** our `.npmrc` turns them off, so upstream's new `patch-package` postinstall won't run; check whether `main` needs the patches on Windows. Re-check that `electron-overlay-window` 5.0.1 still ships a win32-x64 prebuild (CLAUDE.md, install scripts). |
| 4, 11. `app_i18n.json` | Yes (`en`: +9/−5) | Keep the fork's `expedition_check` and `quest_tracker` blocks, take the rest. |
| 6. client-log test | No | **Still broken upstream on Windows.** Keep the row. |
| 8. Deleted workflows | Yes (`main.yml`, `test.yml`) | Modify/delete conflicts: keep them deleted. |
| 9. `electron-builder.yml` | Yes (Linux-only additions) | Build once and check `app-update.yml`, as the row says. |
| 10. About page | Tailwind reformat only | Take upstream's file, re-apply the fork's four lines. |
| 5, 7, 12 | No | Nothing. |

## Use the fork's tests to judge upstream's code

For rows that upstream may have fixed, take upstream's version first and run the fork's
test **before** re-applying the fork's change. A pass means the row can go.

| Row | Test | Covers |
| --- | --- | --- |
| 1 | `renderer/specs/Parser/stat-translation.test.ts` (14 cases) | The bundled-data half. The trade-fallback half has never been run in the app. |
| 2 | **none yet** | Write one before the merge: a magic tablet's price check can produce a magic-only query. Assert the behaviour (the query's rarity), not the fork's chip key, so it also judges upstream's chip. |
| 6 | `renderer/specs/web/client-log.test.ts` | Is the fix itself; on Windows, upstream's unmodified test fails. |
| 12 | `renderer/specs/overlay/background-drag.test.ts` | The drag. |
