# Quest tracker — technical comparison of prior art, and what the log really holds

Gathered 2026-12-08 for C14 (`notes/prior-art/CANDIDATES.md`) and ROADMAP §11. Sources
are the read-only clones in `external/` (nothing built or run) and one streaming pass
over a real 165 MB `Client.txt` (client 4.1.0d–4.5.5c), reported only as counts and
anonymised shapes. The per-tool summaries stay in `notes/prior-art/<tool>.md`; this file
holds the technical detail the design needs. Paths are relative to each clone.

## 1. What the real log contains (measured)

- **Size and speed:** 165 MB, 1.18 M lines. A Node `readline` stream over the whole
  file took **1.7 s**. So a full replay at startup is cheap, which ROADMAP §11 had
  assumed was not.
- **Line format:** 99.7 % match upstream's `LogRegex`. The rest are timestamp-less
  continuation lines (engine debug, one multi-line NPC line) and the
  `***** LOG FILE OPENING *****` header (356 game launches).
- **Zone entry:** `Generating level N area "<code>" with seed S` (8,701). Codes are
  mixed case (`G1_town`, `P1_Town`, `G3_10_Airlock`). Towns always have seed 1. Each
  entry is followed by `[LOADING SCREEN] (<display name>) Duration = N s`, which gives
  the English zone name.
  - Prefixes seen: `G1_`–`G4_` (acts), `P1_`–`P3_` (interludes), `C_G1_*` (cruel, Act 1
    only), `G_Endgame_Town`, `Hideout*`, `Map*` (some with `_Quest`), league areas.
  - **No `G5_*` code was ever seen.**
- **Scene:** `[SCENE] Set Source [<name>]` (25.6 k), about 40 % of them `(null)`. Also
  `Act N`, `Interlude` and `Atlas` when the world map is open. This is a UI signal, not
  just a zone signal.
- **Permanent rewards:** `: <char> has received <stat>.` (105). The stat keeps markup:
  `+30 to [Spirit|Spirit]`, `+10% to [Resistances|Cold Resistance]`, `+1 [Charm] Slot`.
  22 distinct texts, covering all the trial and choice rewards (5 % res, all-ele res,
  stun and ailment threshold, flask recovery, charm charges, global defences, mana regen).
- **Swapped rewards:** `: <char> has lost <stat>.` (7). These are choices swapped later.
  Upstream has no handler.
- **Points:** `: You have received N|a <pool> Skill Point(s).` (314). Pools: Passive,
  Weapon Set Passive, Atlas and five league Atlas trees, and **Genesis Tree
  {Currency,Amulet,Belt,Ring}**, which upstream misfiles as `passive`. The line names no
  character. "gained" never occurs, so ExileCompass's `gained` patterns are dead.
- **Level-up:** `: <char> (<class or ascendancy>) is now level N` (962). **Level 1 is
  never logged.** It is logged for party members too.
- **Party:** joined 753, left 607, slain 635. These name other players.
- **NPC and boss lines** `Speaker: text`: more than 60 real speakers. Upstream knows 7.
  Most `X: y` lines are engine noise (`Tile hash:`, `Doodad hash:` …), so a speaker
  allowlist is required.
- **Not in the log at all:** quest completion, skill-gem or +skill-level rewards,
  waypoint use (it only shows as the next zone entry), trial or ascendancy completion
  (the ascendancy shows only as a changed class name on the next level-up), and any
  character-select line naming the character.
- **Trial progress:** `: Collected a {Silver,Bronze,Gold} Key` (Sekhemas).

### Defects found in upstream's log path (affect any log widget)

- **`GameLogWatcher.readToEOF` splits each 64 KB chunk on `\n` with no carry-over**, so a
  line crossing a chunk boundary is parsed as two broken lines. This hits every catch-up
  read and every burst. Its frequency was not measured.
- It never handles a shrinking or replaced file.
- `client-log-parser.ts` lowercases the zone code, misfiles Genesis Tree points, has no
  `has lost`, and has a 7-name NPC list.

## 2. The tools side by side

| | ExilePact2 (EP) | ExileCompass (EC) | XileHUD (XH) | MrW (MW) | exile-leveling (EL) |
|---|---|---|---|---|---|
| Licence | MIT. Quest data from poe2db (usable, see §4) | MIT | MIT | MIT; guide from Path of Levelling 2 (MIT) | MIT, but **PoE1 only** |
| Unit tracked | **Quest** (87) with steps | **Objective** in a route (~300 in Acts 1–4 + interludes; Acts 5–6 empty) | **Route step** (310, 7 acts incl. interludes) | Notes per area, no progress | Route step (PoE1) |
| Zone key | Area **code** | Scene **name** (unverified table) | Area code, lowercased registry (99) | Area code | — |
| What moves progress | Signals: area, allowlisted NPC line, reward line (area-gated), points, level, cross-quest | A marker: forward-biased scene match (+10 lookahead), towns only as next, dialogue prefix match | Hybrid: entering the first unchecked step's `nextZoneId` ticks its zone card | — | External websocket |
| Who ticks objectives | Auto from evidence + manual overrides | Manual (marker is auto) | Auto per zone card | — | Manual |
| Rewards | Structured, 17 categories; `worth` yes/optional/no + reason | Separate `rewards.json` (30), regex-mapped, guesses identical "+2 points" by zone then fixed order | Free text; separate unsynced Quest Passives list with tags | Note kinds `must/optional/tip/next` | — |
| Per character | Yes, inferred (reward names, level-ups, party exclusion, Riverbank seed, 5 s relog) | No (one global set) | No (name stored, unused) | Login line as a boundary | — |
| Unknown / uncertain | First-class `unknown` status; `inferred` = "probably done" | — | — | — | Route errors at compile time |
| Log reading | Fingerprint (SHA-256 of the first 1 KB) + offset; truncate, rotate, replace; partial-line buffer; seeds area by scanning back | Offset + setup time; 2 MB catch-up cap; partial line kept; 2 s poll | Offset, reset on shrink; 500 ms; last 50 KB at startup | Whole log once, then incremental | — |
| Validation | Strict schema validator, provenance tests, replay + scan tools | README method only | None (data and renderer disagree on step types) | — | Compile-time id check |
| Size | ~3.9 k lines Rust (logline + engine) + 900 tailer + 1.1 k view model | ~200 lines matching logic + ~900 Svelte | Huge template file | Small | — |
| Extras | Optional OCR (boss bar, banner); panel-hiding | Run timer (act splits), complete-next / undo hotkeys, league filter | Per-act timer and run history, zone level colouring, ultra click-through mode | Speedrun box with split deltas | Gem planner |

### Where they really differ

1. **Quest-centred vs route-centred.** EP answers "which quests are open, and are they
   worth it?". EC, XH and EL answer "what do I do next, in order?". A complete tool needs
   both views over one dataset. No tool links them: EC's objective rewards are free text
   unrelated to `rewards.json`, and XH keeps the same facts twice.
2. **Evidence model.** Only EP separates *what the log proved* from *what the player
   ticked*, recomputes status, and admits `unknown`. The others store ticks directly, so
   a replay or a bug can't be undone.
3. **Telling identical reward lines apart.** EP gates the signal on the current area code
   (correct). EC guesses by scene name, then by a fixed order (can tick the wrong one).
4. **Zone identity.** Area codes (EP, XH, MW) are stable and measured. Scene names (EC)
   are UI strings, 40 % `(null)`, and also report the open world-map screen.
5. **Characters.** Only EP does it. Its inference is about half its engine, because the
   log never names the logged-in character.
6. **Robust progress.** EC's marker (forward bias, hub rule, bounded backtrack) and XH's
   expected-next-zone both survive missed lines. EP has no "you are here" marker at all.

## 3. Pieces worth taking, per tool

- **EP:** evidence as a set of positional signal ids, with status computed on demand
  (idempotent: replay equals live). Overrides `{done, skipped, ticks}` kept apart from
  evidence. Area-gated signals. `window_closes` → `unknown`. Speaker allowlist. Strict
  validator with field paths. Replay and scan tools. Synthetic fixtures with invented
  names. Seeding the current area by scanning back. The Next-up sort (worth, then
  in-progress, then data order).
- **EC:** the act/zone/objective shape with `optional`, `league`, `notes`, and ids that
  are never renamed. Anchors (scene, dialogue) kept in files apart from guide text. The
  marker algorithm. Saving the marker by id, not by index. Complete-next and undo
  hotkeys. Run timer splits. Chat-sigil filtering.
- **XH:** structured rewards with running totals ("still missable").
  Warnings before irreversible choices. Follow the act from the entered zone. Offer to
  tick skipped steps when you jump ahead. Recommended level per zone, as data. A terminal
  "campaign done" state. Show the data's game version.
- **MW:** exact area-code keying; note kinds `must/optional/tip/next`.
- **EL:** a route authored by hand and validated against generated tables; generated data
  kept apart from authored data.

## 4. Data and licence status

- **Licences (owner's decision, 2026-12-08): all five tools are MIT, and their code may
  serve as examples where relevant, with the notice kept.** For the record, at the
  analysed commits XH's `LICENSE` and `package.json` read GPL-3.0 and EC's `LICENSE`
  reads AGPL-3.0. Clones' remotes are not to be checked this session.
- **poe2db data (owner's decision, 2026-12-08): usable in this private hobby project.**
  This settles the CC BY-NC-SA 3.0 note in EP's `source_note` and the question MW raised.
  Keep a source note with any data taken.
- EP `data/quests.json` (305 KB): the best structured quest data. Its tips paraphrase
  another guide; prefer poe2db text or our own wording for tips.
- EC campaign JSON: original text. Acts 1–4 and the interludes only. Its scene table is
  admitted as unverified.
- Our own: the log gives area codes and reward texts directly (measured above). Quest
  names, rewards and steps would come from poe2db pages, cited.
