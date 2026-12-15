# Stop reading the tier from pixels

Moved out of `ROADMAP.md` §8 on 2026-12-15 to keep that file a short plan. The section keeps its number there, with its status and the owner's decisions; this file holds the detail. `§N` below means a ROADMAP section.

**The finding (measured 2026-09-17, written up in
`notes/expedition/EXPEDITION_LEAGUE_MECHANIC.md` §5.1):** a rune's tier is the colour of its
**glyph**, not of any border, and it is **fixed per rune shape** — 23 identities
over 78 cells, zero conflicts, and it agrees 8/8 with the independently-sourced
tier table in §5 once you accept that blue tier is simply "not coloured". The
coloured *frame* the detector reads is per-panel state, not a tier.

**So the tier need not be detected at all.** Identity is already resolved in the
renderer from the reward text (`notes/expedition/EXPEDITION_RUNE_TRACKING.md`), and tier follows
from identity through a 34-row static table. That is free, exact, and immune to
every pixel problem this feature has had. Only the **cage** is genuinely
per-instance and has to come from the panel.

**What that would mean concretely:**
- A `tier` column on whatever table `rune-identity.ts` already keys by rune id.
  §5.1 has 9 entries confirmed two ways and 4 more (`death`, `life`, `power`,
  `soul`) confirmed from the fixtures alone; the rest are unobserved.
- `ClassifiedCell.tier` and `RuneCellResult.tier` lose their reason to exist.
  They are plumbed all the way to `rune-value.ts` but **nothing reads them** —
  no rating, no display branch — so deleting them is close to free. Check
  `settings-expedition.vue`'s mock builder, which sets `tier: "none"`.
- The fixture `tier` field would stop being a detector metric. It is still worth
  keeping as a *frame* metric if the blue frame turns out to matter (below);
  otherwise it goes, and the suite grades cages and geometry only.

**Do not start here.** Settle what the blue frame means first, because that
decides whether the frame channel is worth detecting at all:

- In each of the four capture groups **exactly one** rune identity carries a blue
  frame, and it is in **every row** of that panel: `stone` in `full_live_images`,
  `power` in both `More_complex_test_1` and `opulent_rune_example`, `oath` in
  `Basic_test_1`. Same rune, different panels, different frame — so it is not a
  rune property.
- Best candidates: the runeshape you have selected or already placed in the
  Remnant, or a hover-highlights-all-matching affordance. Both fit the data.
- **This is one in-game observation, not a pixel problem.** Open the panel, note
  which rune is blue-framed, move the mouse, look again. Ten seconds settles it
  and nothing else will.
