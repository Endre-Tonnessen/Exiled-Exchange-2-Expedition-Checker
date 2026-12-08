# ExileCompass
https://github.com/juddisjudd/exilecompass · analysed at 3096e77 (2026-12-08)
License: MIT, per `package.json` and the owner's decision (2026-12-08); the repo's
LICENSE file holds AGPL-3.0 text → code and data may be borrowed with the notice kept.
Stack: Tauri 2 (Rust in `src-tauri/`), SvelteKit SPA (`src/`), bun; Windows first

Scope: headline features only. Voice control is its headline feature and is not wanted.

## In one paragraph

A small always-on-top overlay for PoE2 and PoE1. For PoE2 it has a hand-written
campaign checklist, a permanent-rewards checklist with auto-ticking, a stash-regex
builder, crafting guides fetched from a CDN, build import and a run timer. A
2-second poll of `Client.txt` moves a "you are here" marker and ticks rewards. The
PoE1 levelling guide is vendored from [exile-leveling](exile-leveling.md). Young
(first commit 2026-05), one main maintainer, active through November. Its value to us
is the progress-inference design and its PoE2 campaign data, which may be borrowed.

## Features

### Campaign guide (PoE2) with auto-progress
- How they do it: one hand-written JSON file per act (zones, objectives, optional and
  league flags, rewards, tips; `src/lib/data/campaign/act1.json:1`, schema in
  `data/campaign/README.md`). Acts 1–4 have ~85–110 objectives each; acts 5–6 are
  empty placeholders. `scenes.json` maps each zone to the exact scene name the log
  prints; `dialogue.json` maps objectives to NPC or boss lines. `buildEdges`
  (`campaignEdges.ts:45`) flattens this into an ordered list; `matchScene` (`:68`)
  moves the marker forward up to 10 zones ahead, allows a short step back within an
  act, and only matches a town as the very next zone (`:21`). `matchDialogue` (`:110`)
  only moves forward. The marker moves automatically; ticking objectives is manual.
- How we do it today / what we lack: no campaign data or checklist. Upstream's parser
  already emits zone, permanent-bonus and skill-point events
  (`renderer/src/web/client-log/client-log-parser.ts`). Their marker logic tolerates
  repeated zone names, town revisits and skipped zones better than a plain "current
  zone" lookup would. Their own README calls the scene and dialogue strings
  "best-effort, not verified".
- Proposed verdict: cross-ref ROADMAP §11 — take the design (ordered zone list, forward
  bias, towns only as the next zone, dialogue as an optional refinement); write our own
  data.
- Owner's verdict: Take the route and marker design, keyed on area codes (DESIGN §7–8). (2026-12-08)

### Permanent rewards checklist with auto-tick
- How they do it: `src/lib/data/rewards.json` lists ~30 rewards (skill points,
  resistances, spirit, life/mana, choices) with value, source, location and act.
  `extractNewRewardIds` (`logWatcher.ts:~165-255`) maps reward log lines to ids.
  Several quests print the same "+2 passive points" line, so it guesses by current zone,
  else by a fixed order (`logWatcher.ts:~30-50`), which can tick the wrong one. One
  global set, not per character.
- How we do it today / what we lack: no checklist, but the reward lines are parsed.
- Proposed verdict: take as the reward half of ROADMAP §11 — key each reward by zone
  and line shape, and design per-character progress in from the start.
- Owner's verdict: Take, per character, attributed by area then act, with an 'unassigned' fallback (DESIGN §7). (2026-12-08)

### Run timer
- How they do it: per-act splits from zone events (`campaignTimer.svelte.ts`).
- Proposed verdict: skip for now; it falls out of the same zone events once §11 exists.
- Owner's verdict: Skip for now; maybe an optional setting later. (2026-12-08)

### Crafting guides
- How they do it: community guides published as one JSON on a CDN, loaded cache →
  CDN → bundled snapshot (`src/lib/crafting-data.ts:1-95`).
- Proposed verdict: skip the content (someone else's repo); cross-ref ROADMAP §6 for
  the fetch-with-bundled-fallback pattern.
- Owner's verdict:

### Stash regex builder
- How they do it: `StashRegex.svelte` with a 250-character counter; data synced every
  6 hours by CI from poe.re (`.github/workflows/regex-sync.yml`).
- Proposed verdict: skip for now — large, separate, and poe.re is the real source.
- Owner's verdict:

### Build import
- How they do it: Path of Building and `.build` import (`pob.ts`,
  `BuildOverview.svelte`).
- Proposed verdict: skip — large and not a quest or price feature.
- Owner's verdict:

## How quest progress works here

- **Log lines read** (only those starting with a `YYYY/MM/DD HH:MM:SS` stamp):
  - **Zone:** a `[SCENE] Set Source [<area name>]` line — the main PoE2 zone signal.
  - **Area id:** "Generating level N area "<id>" …" — used for PoE1 only here.
  - **Level up:** "<name> (<class>) is now level N" — picks a display-only "active
    character", guessed as whoever levelled most this session.
  - **Dialogue:** "<speaker>: <text>" with no chat prefix — moves the marker to an
    objective.
  - **Rewards:** lines containing "received" or "gained", for example "+N% to
    [Resistances|<Element> Resistance]" (10 or more = boss reward, 5 = trial choice),
    spirit, life, mana, charm slots, and "You gained N Passive Skill Points".
- **Start mid-campaign:** first setup records the file size, so earlier history is never
  read. Later it resumes from a saved position, catching up at most 2 MB.
- **Patch updates:** manual. Campaign and reward data are bundled at build time and
  change only with an app release. CI automates only the regex data and the wiki.
- **Brittleness:** zone names, dialogue and reward wording are exact strings. A renamed
  zone or reworded line silently stops the marker or the tick; the guide content still
  shows.

## Ideas worth stealing (not features)

- Act only on log lines written after setup (byte position plus timestamp); a smaller
  file means the log was reset.
- Cap catch-up reading (2 MB) and leave an unfinished last line for the next poll
  (`src-tauri/src/lib.rs:1334-1371`).
- A small zone → reward table to tell identical reward lines apart.
- Campaign data as plain JSON per act, with a documented way to re-check it against a
  fresh log.
- CI sync jobs that open an issue when they fail.

## Not relevant to us

Voice commands and text-to-speech, Tauri window, hotkey and updater plumbing, the
add-on registry, all PoE1 content, themes.
