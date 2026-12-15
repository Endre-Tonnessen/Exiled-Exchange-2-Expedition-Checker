# Session prompts

Ready-to-paste prompts for future sessions, each written at the end of a session that
left the task queued. Paste one into a fresh session, then delete it here (in that
session's branch) once the task is done.

## Consolidation pass: campaign quest tracker (C14)

Queued 2026-12-08. Background: "Next: a consolidation pass" in
`notes/prior-art/CANDIDATES.md`.

> Consolidation pass for the campaign quest tracker (C14). Read the "Next: a
> consolidation pass" section and the C14 entry in `notes/prior-art/CANDIDATES.md`,
> then ROADMAP §11. Gather everything the tool notes in `notes/prior-art/` say about
> quest tracking (exilepact2, exilecompass and exile-leveling at least; check the
> others) into the C14 entry. Show me each note's proposed verdicts to mark, then
> draft a concrete implementation plan as an update to ROADMAP §11. Work on a docs
> branch off the current release branch (`release/…`) and PR into it.

The same shape fits the later passes (C2–C5 gilding and rune chain, §5 Island
Rumours, §13 Ritual): swap the candidate, the ROADMAP section and the notes to read.

## Expedition inconsistencies: source each one, then fix one by one

Queued 2026-12-08. Background: the "Inconsistencies with our side" list in
`notes/prior-art/poe-gnejs-expedition.md`. Its high-confidence items are already
fixed; the rest are open. Those are swapped rumour labels, rune and rumour ratings,
Oath, Moment of Zen, the poe2db island names, spelling, and the staged rumour data
in `own/ocr-playground`.

> Work through the open Expedition inconsistencies in
> `notes/prior-art/poe-gnejs-expedition.md`. First, have one subagent read the whole
> list and, for every open item, search for independent sources. Use poe2db, the game
> text in poe2pricer's `RumourTexts.cs` / `Rumours.cs` (read-only, in `external/`),
> our own captures and notes, and any other tool notes in `notes/prior-art/`. It
> should report per item: each source found, what it says, how authoritative it is
> (game text, measured in play, community opinion), and which side it supports.
> Items with no source say so. Then go through the items with me one at a time: I
> decide each, and you fix our docs and data to match, citing the sources. Where
> only in-game checking can settle an item, list what to look at in game. Mark each
> item's status in the note. Work on a docs branch off the current release branch
> and PR into it. The staged data in `own/ocr-playground` is my separate repo: ask
> before editing it.
