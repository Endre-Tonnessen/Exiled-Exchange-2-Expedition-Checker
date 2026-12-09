# README revamp — design

Status: approach and outline approved by the owner (2026-12-09). Calls made by the
designer rather than the owner are marked **(designer's call)**. ROADMAP §15.

## Intent

The README should give an overview at a glance of what the app contains and does, so
it's clear what this fork adds to upstream. It goes out with the release candidate
`feat/0.16.3-tonna.1` (owner, 2026-12-09). That moves §15 forward from "last, after
everything else".

## Goals

- One structured overview, the same block for each fork feature: one sentence on what
  it does, images where the feature is major, and how to turn it on (hotkey or setting).
- Images only for the major features: the Expedition price check and rune detection
  (images exist), and the **quest tracker, which gets 1–2 new images**.
- Quest tracker images come from **dummy data, through one repeatable command**, so
  they can be regenerated whenever the widget changes.

## Non-goals

- No mention of the downloadable .exe, checksums, the About page or similar (owner).
- No images for the smaller changes, such as dragging (owner).
- No screenshots over the game, and no release-notes rewrite in this change
  **(designer's call)**: release notes are written with the release PR.

## Anti-goals

- **Any personal data in an image or the text:** no real account or character names,
  no paths. Images use the dev scenarios' invented names.
- **Shipping the showcase page in the app build.**
- **New dependencies.**

## Outline

```
Exiled Exchange 2 (personal fork)        badges, one-line purpose
Feature overview                         short list, each item links to its section
── What this fork adds ──
  Expedition price check                 images (exist)
  Rune detection, experimental           images (exist)
  Campaign quest tracker                 1–2 images (new, dummy data)
  Smaller changes                        text only: drag widgets by their background,
                                         +/- stat matching on trade, magic-only tablets
── What upstream already does ──
  Price check showcase                   images (exist)
Setup · Settings · Limitations · Development · Acknowledgments
```

The existing sections (Expedition setup and settings, limitations, development,
acknowledgments) are kept and tidied, not rewritten from scratch.

**Revision (owner, 2026-12-09, after the first draft):**
- Each widget gets a guide in `guides/`, which the README links to. The Expedition setup,
  its settings table, the rune markers, its limitations and the Expedition notes all
  move there. `guides/` sits outside upstream's `docs/` site **(designer's call)**.
- No "generated from" note under the quest tracker images.
- The quest tracker images are cropped to 60% of their height: the body cap is 454px.
- Setup instructions inside each widget: to consider later (ROADMAP §17).

## Approaches

- **A. Showcase page plus Firefox's headless `--screenshot` (chosen by the owner).** A
  dev-only page in the renderer shows the quest tracker's views, filled by the real
  engine replaying an invented scenario. A script screenshots it into
  `docs/reference-images/`. Repeatable, no new packages. It doesn't show the game behind
  the widget.
- B. Playwright driving browser mode. Closest to the real app, but a new dependency
  with its own browser download. Rejected as too heavy.
- C. Screenshots by hand from browser mode. No code, but repeated by hand on every
  change. Rejected.

## How (approach A)

- **Showcase page:** `renderer/showcase.html` plus an entry under
  `renderer/src/showcase/`. Vite serves any HTML file in the dev server, but `vite build`
  uses only `index.html` (no `input` set in the config), so the page never ships. Check
  that in the built output. It sets up i18n and styles as `main.ts` does, but without
  `Host`/IPC. It shows the panel (header plus a view) without `Widget.vue`, at the
  widget's real width.
- **Data:** the real quest data from `renderer/public/data/quest-tracker/`, replayed
  through `QuestTrackerSession` and `buildView`, as dev mode does.
- **Scenario (designer's call):** a showcase-only scenario mid-campaign, for example
  in Act 2 with one Act 1 buff missed. Then one image shows collected, missed, here and
  ahead. The existing dev scenarios cover Act 1 only. Invented names only.
- **Which views (designer's call):** Buffs and Full guide (Route tab). **Compact is
  left out** because it's about to be redesigned (ROADMAP §11 "Later").
- **Script:** one command, a Node script under `renderer/scripts/`, that:
  - starts Vite on `127.0.0.1` with a fixed port and waits until it answers;
  - runs Firefox `--headless --screenshot` with a throwaway profile, one URL per view
    (`?view=buffs`, …);
  - writes `docs/reference-images/QuestTracker*.png`;
  - stops Vite every time, including when a step fails, with a timeout.
- **Bookkeeping:** update ROADMAP §15 (now part of this release) and
  `LOCAL_DIVERGENCE.md` §5 (README).

## Left to the builder

- Exact image size, crop and file names.
- The page's background colour.
- Wording of each section, using `concise-writing-devvm`.
- Whether to show both images side by side in a table or one under the other.

## Verification

- Look at every generated image before committing it, and check it for names and paths.
- Run `vite build` and confirm that no showcase files are in the output.
- Run typecheck, lint and tests once, before the commit.
- The owner reviews the README rendered on GitHub (the PR's file view).
