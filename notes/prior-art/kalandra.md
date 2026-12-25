# Kalandra

github.com/davidcristian/Kalandra · analysed at 32381f70 (2026-12-25, v0.27.2)
License: AGPL-3.0-only, with inherited MIT code → ideas only, no code copied
Stack: Electron 44, Vue 3, TypeScript, Tailwind; Python data tool and price service

Read-only; nothing was run. Paths are relative to the clone; `EP/` is `renderer/src/web/expedition-prices/`, `SP/` is `renderer/src/web/stash-prices/`.

## In one paragraph

A PoE2 price-check overlay that continues our own upstream, Exiled Exchange 2, but no longer merges it: fixes come in by cherry-pick (`AGENTS.md:203`). It adds an estimated value for rares, stash, Expedition and Ritual prices on one hotkey, controller support and its own price server. Very active: 771 commits by one author from 2026-10-18 to 2026-12-25. Expedition started 2026-12-22 (`60abf4b9`).

## Reuse of our Expedition work

**What derives from ours**

| Their file | Relation to ours | Certainty |
| --- | --- | --- |
| `EP/reward-names.ts` | Header credits our owner. Mostly rewritten: no line of 32+ characters is identical. The matching settings of our old `price-match.ts` survive (minimum length 6, similarity 0.84, length difference 3), as do minimum name length 4, the garbled-count handling (`DIX`, `'x`) and "no level read, no price". Our old file followed a reference tool, so the numbers may predate us | sure |
| `renderer/specs/.../panel-998.png` | Our `full_uncropped_5rows.bmp` turned gray: same 472x520 size, same pixels (mean difference 0.8 of 255) | sure |
| `renderer/specs/.../panel-2160.png` | Our `runeshape-4k-sagas.png` turned gray: same 1022x1100 size, mean difference 0.7 | sure |
| `main/src/windowing/text-script.ts` | Same Windows OCR through PowerShell as our `windows-ocr-recognize.ps1`; two identical lines, both standard API calls. Structure differs. No credit | unsure that it derives |
| `renderer/src/web/ui/drag-title-bar.ts` (12-25) | Resembles our `background-drag.ts` (12-09): 4 px threshold, lost-release check, swallowed click, same listener lines. Also a common pattern. No credit | unsure |
| `EP/panel-rows.ts`, `reward-text-image.ts`, `reward-reader.ts` | A different method from ours. Own work | likely |

The other four panel images are the maintainer's, by their own statement (`captures.ts:7`).

**Credit, as found**

- Our owner is named in three places: `EP/reward-names.ts:1`, `captures.ts:7` and ADR-0014 "Related". All three point to `LICENSES/MIT.txt` for the notice.
- `LICENSES/MIT.txt` names only Alexander Drozdov (sure), so the pointer leads to a notice without our owner's name.
- **Timing matters:** when they copied (12-22), our `LICENSE` also named only Drozdov. Our owner's line was added 2026-12-25 23:20 (`1d24f53e`), and our per-file headers on 12-26. They reproduced the notice as it stood.
- Not in the README, whose Acknowledgments and License sections name only the two upstreams, nor in the user docs or About page (`settings/about.vue`). None of them links our repo.
- No clearly derived file is uncredited. Two are unsure, above.

## Features

### Expedition prices

- How they do it: one hotkey press takes one picture. The page finds the rows by paper brightness at 720 lines, using sizes as shares of window height (`EP/panel-rows.ts:13-34`, `:223`). It cuts out only the name text, whitens the rest and darkens thin strokes (`EP/reward-text-image.ts:40`, `:95`), runs OCR once, then names the reward from game data and looks its price up exactly (`EP/reward-price.ts:31`). Gems without a feed price get a trade search (`EP/gem-pricer.ts`).
- **Better than ours:** no region to calibrate; windowed mode and the controller layout are covered; the OCR process stays running; no temp file; gems get prices; an unread count shows "each".
- **Ours is better at:** runes and gilding, the recipe table's closed name list, and a much larger test corpus. Their OCR script has no automated test.
- Their claims, unchecked: from 998 lines up every whole row was read, none wrong; at 720 lines 40 of 66.
- Proposed verdict: take the row finder as an idea; cross-ref ROADMAP §4 for the OCR process.
- Owner's verdict:

### Expedition in other languages (question a)

- **Names:** the app's own `items.ndjson` per language, so no new list to maintain. Our §26 poe2db pages are still needed for the generic "Unique ..." rewards, which they leave unpriced.
- **Amounts:** they read the game's own template, client string `RemnantRecipieAutoDescription`, per language (`dataParser/src/constants/client_string_data.py:58`; `renderer/public/data/*/client_strings.js:21`). English, German, French, Japanese, Korean and Traditional Chinese put `3x` first, Spanish `x3` last, Portuguese a bare `3` first, **Russian `(3)` last**. Agrees with §26 and adds four languages.
- **Levels:** any number inside the brackets or before the colon, whatever the word around it (`EP/reward-names.ts:108-131`). An unread level gives no price.
- **OCR language:** the app language picks it. Any Latin recognizer serves the Latin languages; Russian, Japanese, Korean and Chinese need the Windows language pack (`main/src/windowing/text-script.ts:1-34`). It sets UTF-8 output, the fix §26 found.
- **Non-Latin text:** letters are kept by Unicode class, not a-z; shorter names are allowed; Cyrillic look-alike digits are mapped. A misread is refused when it contains another real game word, which stops French lesser/greater swaps (`EP/reward-names.ts:238`).
- **Tested:** one German panel of 7 plain rows. No other language was seen in the game, by their own account; that panel has no gems or levels.
- Proposed verdict: cross-ref ROADMAP §26. It simplifies the plan: item data plus template first, poe2db only for the gaps.
- Owner's verdict:

### Gilded and caged runes (question b)

- They detect no runes at all (ADR-0014 rejects it: large image library, value is opinion). Nothing helps with R55 (sure).
- Proposed verdict: skip.
- Owner's verdict:

### Estimated value

- How they do it: from the listings already fetched. One listing per seller; non-instant listings below 40% of the median are dropped as price fixing; older listings weigh more; the price is the 25% point, the range 10% to 50%, with a reliability label (`renderer/src/web/price-check/trade/suggested-price.ts:43-49`, `:66`). It also ticks the stats that usually set a rare's price.
- Limits: tuned on a simulated market; 20-35% typical error by their docs.
- Proposed verdict: take as a candidate. Small, and no extra request.
- Owner's verdict:

### Stash prices

- How they do it: reads one public tab through the trade site, prices each item with paced searches within a budget, and marks items over the stash (`SP/stash-reader.ts`, `SP/stash-pricer.ts:17`). Another mode prices clicked items by sending the copy key.
- Concern: background searches use the shared IP limit; controller mode moves the mouse by script.
- Proposed verdict: skip for now; large, and not asked for.
- Owner's verdict:

### Ritual prices

- How they do it: finds the Favours grid from fixed proportions (`SP/ritual-grid.ts:23-27`); the user clicks an item and the app copies its text. 16:9 only.
- Proposed verdict: cross-ref ROADMAP §13. Simpler and more exact than icon matching, at one click per item.
- Owner's verdict:

### Bulk-exchange trade ids (question c)

- No runtime read of `/data/static`; they only list it as an open idea (`docs/dev/refinements/tasks/096-...md`). A failed bulk search shows the site's raw error and a browser button. No special handling of "No valid exchange want tags".
- **But their data has the answer to §22.** Their 2026-12-23 pull (`bb5f50ef`) gives `sanguar-thread`, `sanguar-resin` and `sanguar-oil`; ours still has `crimson-leather`, `crimson-copper` and `crimson-silver`. The tool takes these ids only from the site's static list, so the site renamed them (likely; not checked live). Eleven more items have an id there and none in ours.
- Rune of Liberation has its old id in both, so that case stays open.
- Proposed verdict: cross-ref ROADMAP §22: supports the runtime read. Take the ids from the site, not their file.
- Owner's verdict:

### Regenerating game data (question d)

- They run the inherited `dataParser` themselves: `pathofexile-dat@16.1.1` on a Steam install, then the trade site's four lists for nine languages, 5 seconds apart, then build and compare (`docs/dev/runbooks/game-data-update.md`).
- They added pinned Python packages, tests and rate-limit handling. It still uses `cloudscraper` to pass the bot check, which we don't do. The patch-server route is not used, so §22's question about it stays open.
- Proposed verdict: cross-ref ROADMAP §22.
- Owner's verdict:

### OCR and capture (question e)

- Windows.Media.Ocr, like ours, but one PowerShell process stays up (`main/src/windowing/TextReader.ts:52`). Their figures: 500 ms start, then 5-17 ms per read, about 100 MB of memory. Ours starts a process per scan, about 300 ms, of which 18 ms is OCR.
- Capture is `getDisplayMedia` on the game window alone, one frame, then stopped (`renderer/src/web/screen-reading/game-frame.ts:63`). The main process allows one capture per key press (`main/src/windowing/GameCapture.ts:74`).
- **Worth the owner's attention:** ADR-0013 says GGG's developer docs now allow one screen reading per manual key press. Our widget defaults to hotkey mode but also has a polling mode (every 3 s, 0.7 s while open). I did not check GGG's page.
- Proposed verdict: take the long-running process; cross-ref ROADMAP §4.
- Owner's verdict:

### Local server checks

- Every route and the WebSocket check Host and Origin; the proxy also needs a custom header; file routes block `..` (`main/src/request-origin.ts:27`, `main/src/served-file.ts:6`, `main/src/proxy.ts:24`).
- Proposed verdict: cross-ref ROADMAP §25. The fix we planned, plus the header.
- Owner's verdict:

## Ideas worth stealing (not features)

1. Keep the OCR process running, images through stdin (§4).
2. Read `/data/static` at runtime (§22).
3. Read the amount format from the game's own template string (§26).
4. Find rows by paper brightness and window-height shares.
5. Give the OCR only the name text on white, strokes darkened (they report unread rows 9 to 2 of 98).
6. Refuse a near match when the text contains another real game word.
7. Estimated value from listings already fetched.
8. The custom proxy header (§25).

## Not relevant to us

Their price server, controller support, settings import, prose-checking scripts, macOS and Linux packaging.

## Licence practicalities

- `LICENSE` covers the whole repo as AGPL-3.0-only from the relicense commit of 2026-10-18.
- MIT: code inherited from the two upstreams, cherry-picks, and the parts credited to our owner. There is no per-file list; ADR-0002 points to `git blame` against `4882431b`.
- Ideas above are AGPL code: write our own.
- The two captures are ours already. The German panel is theirs, so we can't import it; RuneHelper's MIT German set is the usable one.

## Safety

Nothing suspicious found (likely; by search, not a full audit).

- **Hosts:** the proxy allows only the official trade sites and `kalandra.ashoal.com`, the author's price server; that one gets no cookies (`main/src/proxy.ts:8-20`). It sees each user's IP address and league.
- **Telemetry:** none found.
- **Updates:** electron-updater from this repo's GitHub releases, downloaded automatically (`main/src/AppUpdater.ts`).
- **Install scripts:** four packages allowed by exact version (`main/package.json`, `allowScripts`).
- **Code execution:** one `spawn`, always Windows PowerShell by full path, with fixed scripts for OCR and moving the mouse. No `eval`.
- **Credentials:** the trade-site session stays in Electron's cookie store, as upstream.
- **Agent files:** `CLAUDE.md` imports `AGENTS.md`: normal engineering rules. Notable: it says upstream asks contributors not to use agents, and forbids sending agent work there. No skills or MCP config.

## Not read

Most stash, controller, settings and price-service code, lockfiles, most refinement tasks and workflows, the released binaries. Nothing was checked in game or against live sites.
