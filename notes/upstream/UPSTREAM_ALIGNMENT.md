# Understand upstream's build, and shrink the fork's divergence

Moved out of `ROADMAP.md` §21 on 2026-12-15 to keep that file a short plan. The section keeps its number there, with its status and the owner's decisions; this file holds the detail. `§N` below means a ROADMAP section.

Raised by the owner after the v0.16.5 sync (2026-12-11). Two parts: a walkthrough for
the owner, then work that makes each sync cheaper.

**The aim (owner, 2026-12-15): stay in line with what upstream does**, keeping the fork's
own changes and improvements. Where upstream has changed how something works (the
index files, its build, its tooling), find out what it chose and why, then follow it
unless a fork feature needs otherwise; record any reason to differ in
`LOCAL_DIVERGENCE.md`. The index files are the first case (FINDINGS R42).

### Part 1: teach the owner how the index files work

A session that explains, with the code open, rather than a doc to read:

- **What the index files are.** The game data is in `renderer/public/data/<lang>/*.ndjson`
  (one JSON object per line). `renderer/src/assets/make-index-files.mjs` writes a
  `*.index.bin` beside each one: an fnv1a hash of each matcher string mapped to the
  byte offset of its line. `STAT_BY_MATCH_STR_V2` in `src/assets/data/index.ts`
  binary-searches it and parses just that one line, so the app never parses the whole
  file. The `.bin` files are gitignored and rebuilt from the `.ndjson`. A stale one
  makes a mod read as "not recognized", which looks like a parser bug.
- **What upstream changed in v0.16.4.** It deleted the `make-index-files` npm script and
  added a Vite plugin (`src/assets/vite-plugin-make-indexes.ts`). The plugin rebuilds
  the index files when a build starts (`vite build`, the dev server, and vitest, through
  `vitest.config.ts`) and again whenever an `.ndjson` changes while the dev server runs.
- **What the fork still does.** It kept the npm script, and still runs it by hand in
  `CLAUDE.md`, `DEVELOPING.md`, `RELEASING.md`, the `run-app` skill, `ci.yml` and
  `release.yml`. That is now probably redundant, but not yet measured: check that a fresh
  clone with no `.bin` files passes `vitest run`, `npm run build` and `npm run dev`
  without it. If so, follow upstream: drop the script and the manual steps, and delete
  the LOCAL_DIVERGENCE "Syncing" bullet about it.
- **Also worth explaining:** how a sync works end to end (the `upstream` remote, release
  tags, why merge and not rebase, what the ledger rows are for), using the v0.16.5
  merge (`4a504015`) as the worked example.

### Part 2: close the gap from the fork's side

Each ledger row in `LOCAL_DIVERGENCE.md` is a cost paid at every sync. A row goes away
when upstream fixes it, or when the fork stops needing it, and both can be helped
along. Candidates to judge one at a time:

| Row | Could go upstream? | Notes |
| --- | --- | --- |
| 1. Signed `+#` matching | Yes, as a fix | The root cause is in upstream's data generator (`dataParser/.../description.py` strips only a leading `+`). Fixing it there and regenerating the data would retire the bundled-data half; the trade-fallback half would stay. |
| 2. Magic tablet chip | Maybe | Upstream chose `nonunique` on purpose; open an issue first. |
| 3b. Tests in `main/` | Maybe | Upstream's `main` has no test runner; a minimal vitest setup could be welcome. |
| 15. eslint as a dev dependency | Yes | It shrinks upstream's own `app.asar` (253 packages to 4 here). Small, clear benefit. |
| Renderer `make-index-files` script | No PR: just follow upstream | Part 1's last bullet. |
| 8, 9, 10 (workflows, packaging, About) | No | Fork identity. These stay for good. |
| 3, 11, 12, 13, 14 (features, OpenCV) | No, or not now | Fork features, already kept in their own files. Row 12 (drag widgets) could be offered upstream, but it's a feature, not a fix. |

**Ground rules:**
- An upstream PR is public and carries the owner's name: the owner decides on each
  one and opens it.
- Upstream's licence and contribution rules apply. Check them before the first PR.
- A row only retires when upstream ships a release with the fix *and* the fork
  merges that tag. Until then the row stays.

**Not started.** Part 1 needs nothing. Part 2 starts with the owner's pick of rows.
