# Quest tracker: prior art, what was built, status

Moved out of `ROADMAP.md` §11 on 2026-12-15 to keep that file a short plan. The section keeps its number there, with its status and the owner's decisions; this file holds the detail.

**Prior art:** [ExilePact2](../prior-art/exilepact2.md) (the most complete design,
MIT) and [ExileCompass](../prior-art/exilecompass.md) (MIT) both do
this for PoE2 from `Client.txt`. [exile-leveling](../prior-art/exile-leveling.md)
is PoE1 only.

**Built** on its own log reader in `main/` (a full replay of the 165 MB log takes 1.7 s,
so history is replayed at every start), with parser, engine and view model as pure
TypeScript in the renderer. Design: [DESIGN_1_0.md](DESIGN_1_0.md);
rulings: [DECISIONS.md](DECISIONS.md); data refresh after a patch:
[SOURCES.md](SOURCES.md). Open data item: ExileCompass's "Lost
Catacombs" zone is not in `route.json` (no area code yet; see SOURCES.md).

**Status (2026-12-14): supports PoE2 1.0.** Acts 1-6 on rechecked data; the log no longer
names most rewards, so buffs show collected, here, unconfirmed (zone visited, no proof),
missed or ahead, with 7 measured stand-in lines and a limits notice linking poe.ninja
([DESIGN_1_0.md](DESIGN_1_0.md), decisions in DECISIONS.md "Phase
1.0").

**Open: replay upstream's full 1.0 campaign log (owner, 2026-12-19).** Upstream v1.0.104
replaced `renderer/specs/web/FullCampaign.txt` with a complete PoE2 1.0 campaign
`Client.txt` (the old Early Access one is now `FullCampaignEA.txt`), used by its
`client-log.test.ts`. Replay it through the tracker: check every act and quest comes out
right, and note what it shows could be improved.
