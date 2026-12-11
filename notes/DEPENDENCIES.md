# Dependencies: what ships, why it's there, what it risks

Audit of 2026-12-11 (ROADMAP §19). Owner's goals: a smaller shipped app, and fewer
packages for less supply-chain risk. Development-only packages that are used are fine.
No package replacements for now: they touch upstream files.

Re-check with `npm audit --omit=dev` and `npm outdated` in each package. Versions below
are installed → latest on 2026-12-11; **major** marks a major version behind.

## What decides whether a package ships

- **main:** electron-builder packs `dependencies` and `optionalDependencies` from
  `node_modules` into `app.asar`, whether or not anything loads them. `main.js` and
  `vision.js` are esbuild bundles, so a `devDependencies` package also ships, inside
  the bundle, when `src/` imports it.
- **renderer:** Vite bundles only what the code imports. `dependencies` vs
  `devDependencies` makes no difference to the app; it only changes what
  `npm audit --omit=dev` counts.

## Where the size is

Packages are not the size. Of 379 MB unpacked, ~290 MB is Electron (the exe alone is
205 MB: Chromium, V8 and Node), 46 MB Chromium's UI translations, 37 MB `app.asar` (of
which ~26 MB game data in 9 languages and a 5.4 MB source map), 11 MB OpenCV. All npm
package code in the app is under 2 MB. Owner kept the translations, languages and source
map: none was worth a fork-only packaging difference. The portable exe is a compressed
copy of that folder (107.8 MB).

## main: ships

| Package | Version | Why | Note |
|---|---|---|---|
| `electron-overlay-window` | 5.0.1 (from 4.0.2 in the v0.16.5 sync) | attaches the overlay to the game window | native; 5.x changed only Linux/XWayland code, `windows.c` is identical; needs Electron ≥ 35 |
| `uiohook-napi` | 1.5.4 → 1.5.5 | global keyboard and mouse hook | native; one dev crash, not reproduced |
| `node-gyp-build`, `throttle-debounce` | | runtime deps of the two above | |
| `electron-updater` | 6.8.3 → 6.8.11 | self-update from the fork's GitHub releases | bundled; 126 KB of `main.js`, the largest part |
| `ws` | 8.18.0 → 8.23.1 | WebSocket server between main and the UI (also browser mode) | bundled |
| `comlink` | 4.4.2 | calls into the vision worker | bundled |
| `ini` | 6.0.0 → 7.0.0 **major** | reads the game's config file | bundled |
| `electron-devtools-installer` | 4.0.0 | Vue DevTools in dev mode | bundled but dead in a packaged build (~115 KB with its zip libraries); kept (owner): removing it means editing upstream's `main.ts` |

**Electron itself** (`electron` 40.10.6 since the v0.16.5 sync; latest 45.6.1, **5 majors**) is the weightiest item.
Electron supports only the latest three majors; 40 came out 2026-01-16 and most likely
stopped getting Chromium security fixes when 43 came out (2026-06-30). The UI loads only
its own files, which limits the exposure, but main and the renderer talk to the trade
site and upstream's price API. Planned as its own step (ROADMAP §19 step 5), not done.

## main: development only

`electron`, `electron-builder`, `esbuild`, `typescript` (5.9.3 → 7.0.2 major), `vitest`
(4 → 5 major), `@wokwi/bmp-ts` (test fixtures), `@types/*`, `prettier`, and the eslint 8
toolchain (`eslint`, `@typescript-eslint/*` 5 → 8, `eslint-config-standard-with-typescript`,
`eslint-plugin-import`, `-n`, `-promise`, `eslint-config-prettier`). The eslint toolchain
was in `optionalDependencies` upstream and shipped in every `app.asar` (253 packages,
22 MB) until this audit (FINDINGS R25, LOCAL_DIVERGENCE row 15). `patch-package`
(upstream's `postinstall`, patching electron-builder's Linux AppImage launcher) never runs
here: install scripts are off, and the patch is Linux-only.

## Upstream v0.16.5 sync (2026-12-11)

Every lockfile entry that changed between `upstream/v0.16.3` and `upstream/v0.16.5` was
checked before installing. All versions were at least 7 days old; the youngest were both
`undici` versions, at exactly 7 days. Only `electron` and `electron-overlay-window` declare
install scripts; the allowlist stays `electron` alone. Publishers are unchanged on the
direct bumps.

- **main:** `electron` 40.10.2 → 40.10.6, `electron-overlay-window` 4.0.2 → 5.0.1 (JS and
  C diffed; the Windows prebuild has the same size and DLL imports), electron-builder
  26.8.1 → 26.18.0 with its tree (dev only; `7zip-bin` and `app-builder-bin` gone, so
  the `winCodeSign` download is no longer needed), `patch-package` 8.0.1 added, and
  `@electron/get` 5 bringing `undici` 7 and `env-paths` 3.
- **renderer:** `prettier` 3.4.2 → 3.10.1, `prettier-plugin-tailwindcss` 0.8.1 added (both dev).
- The fork's own entries (vitest's tree, the eslint move) kept their pinned versions: the
  lockfile was regenerated from upstream's plus ours, and every resulting change is on the
  list above.
- After `npm ci`: `npm audit signatures` all verified (main 611 packages, renderer 372);
  `npm audit --omit=dev` unchanged (main 0, renderer 8). The full audit: main 33 (all dev
  tooling), renderer 29 (8 of them the shipped ones below).

## renderer: ships (bundled by Vite)

| Package | Version | Why |
|---|---|---|
| `vue` | 3.2.37 → 3.5.47 | the UI framework (mid-2022; see advisories) |
| `vue-i18n` | 10.0.8 → 11.4.25 **major** | UI translations (see advisories) |
| `@vueuse/core` | 11.3.0 → 15.1.0 **major** | Vue helpers |
| `tailwindcss` | 3.4.19 → 4.3.5 **major** | generates the CSS at build time; nothing of it runs in the app |
| `@fortawesome/fontawesome-free` | 6.7.2 → 7.3.1 **major** | icons (fonts) |
| `apexcharts` + `vue3-apexcharts` | 4.7.0 → 8.10.0 **major**; 1.1.1 → 1.11.3 | the price-trend chart (`PriceTrend.vue`), 35 packages for one chart |
| `luxon` | 3.7.2 | dates |
| `neverthrow` | 8.2.0 | `Result` type in the parser and price check |
| `tippy.js` | 6.3.7 | popovers |
| `vuedraggable` | 4.1.0 | drag-sorting lists (npm's "latest" 2.x is the Vue 2 line) |
| `fastest-levenshtein` | 1.0.16 | fuzzy name matching |
| `dot-prop` | 9.0.0 → 10.2.0 **major** | builds trade queries (`setProperty`, ~70 calls) |
| `object-hash` | 3.0.0 | trade-query cache key |
| `fast-deep-equal` | 3.1.3 | "has the config changed" check |
| `sockette` | 2.0.6 | reconnecting WebSocket to main |
| `animate.css` | 4.1.1 | four animation classes (273 KB of CSS) |
| `@sindresorhus/fnv1a` | 3.1.0 → 4.0.0 **major** | hashing for the data index |

Single-use packages that could become a few lines of our own (`dot-prop`, `object-hash`,
`animate.css`, `fast-deep-equal`, `sockette`) were left alone on purpose (owner): each
replacement edits upstream files. Unpublished-for-years ones (`sockette` 2019,
`fast-deep-equal` 2020, `animate.css` 2020) carry little new supply-chain risk: the
lockfile pins them and no new release can arrive.

## renderer: development only

`vite` (5 → 8 major), `@vitejs/plugin-vue`, `vite-tsconfig-paths`, `vue-tsc`, `typescript`
(5.6.3), `vitest`, `happy-dom` (one test's environment), `node-fetch` (only `Headers` in the
test setup; Node has it built in), `postcss`, `autoprefixer`, `@types/*`, `prettier`,
and the eslint 9 toolchain (moved from `optionalDependencies` in this audit). Removed as
unused: `vitest-mock-extended`, `@vitest/coverage-v8`.

## Advisories in shipped code, and why none applies today

`npm audit --omit=dev`: main 0; renderer 8 packages (1 moderate, 7 high) carrying the
advisories below. Checked
against the code on 2026-12-11:

| Advisory | Why it doesn't apply | It would apply if |
|---|---|---|
| `@vue/server-renderer` XSS (GHSA-g2v6-rqmx-r4w6) | server-side rendering only; no `createSSRApp`/`renderToString`; not in the bundle | the app rendered on a server |
| `source-map-js` DoS (GHSA-68fv-2mgg-jv7q) | build-time only (Vue's compiler), on our own files; not in the bundle | never at runtime |
| `postcss-selector-parser` DoS ×2 | build-time only (Tailwind), on our own CSS | never at runtime |
| vue-i18n `escapeParameter` / `sanitizeTranslatedHtml` bypasses ×4 (GHSA-83rm-6c8r-g728, -9qc3-h48f-7h96, -786j-gfwp-vhm5, -8rc2-428q-7ww3) | neither option is used and there is no `v-html`: translations render as escaped text | translations were rendered as HTML |
| vue-i18n prototype pollution via `merge*` (GHSA-mp7h-j8pr-w35w) | `merge*` is never called; `setLocaleMessage` gets a language code from settings and bundled `app_i18n.json` | translations or locale names came from outside the app |

All translation text is bundled with the app, so nothing outside can inject it. Decision:
no Vue or vue-i18n bump now (upstream pins both; vue-i18n 11 is a major). Re-check when
upstream bumps them, or if any "would apply if" condition becomes true.
