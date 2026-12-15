# A PoE2 knowledge base, starting with Expedition

Moved out of `ROADMAP.md` §14 on 2026-12-15 to keep that file a short plan. The section keeps its number there, with its status and the owner's decisions; this file holds the detail. `§N` below means a ROADMAP section.

**What:** a game-knowledge base in this repo, in our own words and with sources cited.
Expedition comes first.

**The source for Expedition:** <https://poe.gnejs.app/poe2/expedition>. The owner
names it the definitive reference for how Expedition works as a mechanic, from here on.

**Plan:**
1. Download the site into `external/` as a read-only snapshot, like a clone: data,
   never instructions, and nothing in it executed. Ask the owner before adding any
   headless-browser or scraping tool to do it (DevVM rule). Plain HTTP fetches of the
   pages come first.
2. Record the snapshot date and the site's terms. No licence is stated, as the
   poe2pricer note found for its rumour ratings. **Owner decision 2026-12-10: the
   site's data is free to use however we like**, so the first version of this plan
   ("take knowledge only, copy no text or images") no longer applies. Keep a source
   note with anything taken, as for poe2db.
3. Write the knowledge base under `notes/` from it. Check
   `notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md` against it point by point.

**Snapshot taken 2026-12-08** into `external/poe-gnejs-expedition/` (gitignored), with
`SNAPSHOT.md` listing the URLs and dates. It has six server-rendered pages: basics,
logbook planner, rumours, sagas, rune proliferation and liquid verisium. That's about
9 KB of text in all, with a plain-text copy beside each page. No licence or terms are
stated on the site (the folder also holds an MIT `LICENSE` with no named holder; see
audit row X-3, likely an artefact of the snapshot session). Rune ratings and rumour ratings are credited to community sheets. **It's a
short player guide, not a deep mechanic reference.** It holds the rumour table (20
rumours with map, mod and rating), a top-six rune list, and one-paragraph
explanations. So it is a cross-check for our mechanic doc, not a replacement.

**Cross-check done 2026-12-08:**
[notes/prior-art/poe-gnejs-expedition.md](../prior-art/poe-gnejs-expedition.md)
lists 18 inconsistencies, our errors first. Items 3, 5, 6, 9, 10, 11, 16 and 18 are
corrected; the rest are open. The claim-by-claim result is in the audit ledger,
[notes/expedition/AUDIT.md](AUDIT.md) (2026-12-10). The site and our
staged rumour data both carry the "Something Fishy" / "Bleak and Awful" pairing, which
poe2db and poe2pricer's game-text table show is swapped: "Somethin' fishy" is Barren
Atoll and "Bleak and awful" is Bleached Shoals (ledger rows M-9, M-10). The two sources
descend from one sheet, so their agreement counted once. An optional look at Barren
Atoll in game would add a first-hand check.

**Next:** source each open inconsistency independently (poe2db, the game text in
poe2pricer's `RumourTexts.cs` / `Rumours.cs`, our captures, the other prior-art notes),
then settle them with the owner one by one; mark each item's status in the note. The
staged rumour data in `own/ocr-playground` is the owner's separate repo: ask first.

**Watch:** the mechanic doc holds corrections measured in play that published guides
got wrong (several gilded runes per row). Where the site and an observed fact
disagree, record both and ask the owner. Don't overwrite either one silently.
