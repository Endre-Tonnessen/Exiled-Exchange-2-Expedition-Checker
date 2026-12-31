# Prior art

Notes on other open-source PoE2 tools, analysed for ideas we might borrow.
Ideas only: nothing here is copied code or assets, and the notes are in our own words.

A note is made by the `analyze-prior-art` skill (`.claude/skills/analyze-prior-art/SKILL.md`).
Note files are named by the kebab-case of the project name (`RuneshapePriceChecker` becomes `runeshape-price-checker.md`).

## Index

| Project | What it is | Stack | License | Analysed at | Note |
| --- | --- | --- | --- | --- | --- |
| PoeAncientsPriceHelper (github.com/pedro-quiterio/PoeAncientsPriceHelper) | Expedition reward price overlay, plus Island Rumours and a ritual chime | C# / .NET 10, WPF + WinForms, Windows.Media.Ocr | MIT, Steve Jungman (owner, 2026-12-10; upstream has no LICENSE; the untracked one in the clone was made locally). **Frozen: never fetch, pull or browse upstream; it may be malicious.** | acbff64 (2026-12-08) | [poe-ancients-price-helper.md](poe-ancients-price-helper.md) |
| RuneshapePriceChecker (github.com/guybnd/RuneshapePriceChecker) | Expedition reward price overlay with gilded-rune detection, rune ladder, per-run carried set and Island Rumours | C# / .NET, WPF + WinForms, Windows OCR / Tesseract | MIT | 70498f4 (2026-12-08) | [runeshape-price-checker.md](runeshape-price-checker.md) |
| ExileCompass (github.com/juddisjudd/exilecompass) | PoE2 campaign checklist with log-driven progress, permanent rewards, stash regex, voice control | Tauri 2 (Rust) + SvelteKit | MIT | 3096e77 (2026-12-08) | [exilecompass.md](exilecompass.md) |
| exile-leveling (github.com/HeartofPhos/exile-leveling) | PoE1 levelling route guide — PoE1 only | TypeScript, React 19 | MIT | d6951db (2026-12-08) | [exile-leveling.md](exile-leveling.md) |
| ExilePact2 (github.com/S-Borkowski/ExilePact2) | PoE2 campaign quest tracker, waystone search builder, crafting helper, Expedition prices with rune verdicts | Tauri 2 (Rust) + Svelte | MIT; quest and rune data from poe2db | 372d518 (2026-12-31) | [exilepact2.md](exilepact2.md) |
| Exiled-Exchange-2, braseidon fork (github.com/braseidon/Exiled-Exchange-2) | Price-check quality-of-life fork of our upstream | same codebase as ours | MIT | 1e16de28 (2026-12-08) | [braseidon-exiled-exchange-2.md](braseidon-exiled-exchange-2.md) |
| poe2pricer (github.com/saxe78/poe2pricer) | Hotkey-free screen-reading price overlay: Expedition remnants with rune chain, Ritual, stash tabs, Island Rumours, waystone/tablet trade prices | C# / .NET 10, WPF, Windows.Graphics.Capture, Windows.Media.Ocr, OpenCvSharp | MIT (code only; data is game art) | 5e5c53c (2026-12-08) | [poe2pricer.md](poe2pricer.md) |
| poe2-ritual-checker (github.com/Dev-Jahn/poe2-ritual-checker) | Ritual favour-window price overlay: icon template matching, stack OCR, poe.ninja tags | C# / .NET 8, WPF, OpenCvSharp, Windows.Media.Ocr (Korean) | MIT (code only; committed art is the game's) | 7c16291 (2026-12-08) | [poe2-ritual-checker.md](poe2-ritual-checker.md) |
| XileHUD (github.com/XileHUD/poe_overlay) | PoE1/PoE2 reference overlay: mod tiers and weights from a copied item, merchant-history archive, levelling route guide | Electron + TypeScript | MIT | 179c514 (2026-12-08) | [xilehud.md](xilehud.md) |
| MrW Overlay for POE 2 (github.com/kadircelebi/mrw-overlay-poe2) | All-in-one PoE2 companion: price check, live-price loot filter, crafting sim, Expedition prices with choice history | Go + Wails, Svelte, Windows.Media.Ocr | MIT (code; poe2db data CC BY-NC-SA per its NOTICE) | 8c42c09 (2026-12-08) | [mrw-overlay-poe2.md](mrw-overlay-poe2.md) |
| RuneHelper (github.com/Denzeriko/RuneHelper), with fork expeditionWiz | Runeshape price overlay: own CNN OCR in 9 languages, recipe database with scraper, value per wave | C++20, ImGui; Windows + Linux | MIT | 9752f77 (2026-12-08) | [runehelper.md](runehelper.md) |
| ExileAppraiser (github.com/cxloi/exile-appraiser) | PoE1/PoE2 price check, floating menu, regex bookmarks, stash prices, screen recognition; Traditional Chinese + English | not checked | MIT (LICENSE; also a `LICENSES/` folder and NOTICE.md, not yet read) | 44fc631 (2026-12-06) | no note; test captures imported (`main/specs/fixtures/images/external/exile-appraiser/NOTICE.md`) |
| Kalandra (github.com/davidcristian/Kalandra) | PoE2 price-check overlay continuing our upstream: estimated values, stash, Expedition and Ritual prices, controller support; parts of its Expedition code and tests come from this fork | Electron, Vue 3, TypeScript; Python data tool and price service | AGPL-3.0-only, inherited parts MIT: ideas only | 32381f70 (2026-12-25) | [kalandra.md](kalandra.md) |
| Gnejs PoE Tools, Expedition pages (poe.gnejs.app/poe2/expedition) | Expedition guide site: rumour table, sagas, rune tiers, Liquid Verisium; cross-checked against our docs | website (snapshot) | none stated; owner: data free to use (2026-12-10) | snapshot 2026-12-08 | [poe-gnejs-expedition.md](poe-gnejs-expedition.md) |

## Note template

```markdown
# <Project>
<url> · analysed at <short-sha> (<date>)
License: <name | none → ideas only, no code copied>
Stack: <languages / frameworks>

## In one paragraph
## Features
### <Feature>
- How they do it: … (file:line refs into the clone)
- How we do it today / what we lack: …
- Proposed verdict: take | skip | already-have | cross-ref ROADMAP §N — reason
- Owner's verdict: <blank until marked>
## Ideas worth stealing (not features)
## Not relevant to us
```

## Verdict flow

1. The analysis proposes a verdict for each feature ("Proposed verdict").
2. The owner fills in "Owner's verdict".
3. Each "take", and each idea worth trying from "Ideas worth stealing", goes to
   [CANDIDATES.md](CANDIDATES.md): a new entry, or a new source with pros and cons on
   an existing one.
4. Once enough tools are compared, an entry is analysed and planned, and only then
   becomes a `ROADMAP.md` section. `CANDIDATES.md` describes the stages.
