// Tests for totals, the version check and per-version drift counters (DESIGN §7, §13;
// plan Task 7). Origin: written for this fork; names and lines are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import {
  EARLY_ACCESS_TEST_VERSION,
  ScenarioLog,
} from "@/web/quest-tracker/dev/scenario";
import { classifyUnparsed } from "@/web/quest-tracker/log/marker-check";
import { isCampaignLike } from "@/web/quest-tracker/engine/drift";
import { miniData } from "./support/mini-data";

function engineFor(build: (s: ScenarioLog) => void, data = miniData()) {
  const s = new ScenarioLog();
  build(s);
  const e = new QuestEngine(data);
  e.applyLines(s.lines());
  return e;
}
const base = (s: ScenarioLog, v?: string) =>
  s.launch(v).enter("G1_1").levelUp("Testa", "Witch", 1);

describe("totals", () => {
  const e = engineFor((s) =>
    base(s)
      .enter("G1_2")
      .receive("Testa", "+10% to Cold Resistance")
      .enter("G1_3")
      .points(2),
  );

  it("sums collected, so-far and campaign per act and overall", () => {
    const t = e.totals("Testa");
    expect(t.a1["cold-res"]).toEqual({ collected: 10, unconfirmed: 0, soFar: 10, campaign: 10 });
    expect(t.a1.passive).toEqual({ collected: 2, unconfirmed: 0, soFar: 4, campaign: 4 });
    expect(t.all.passive).toEqual(t.a1.passive);
    expect(t.all["cold-res"].collected).toBe(10);
    expect(t.a2.passive).toEqual({ collected: 0, unconfirmed: 0, soFar: 0, campaign: 0 });
  });

  it("choice counts once", () => {
    const none = e.totals("Testa").a1;
    expect(none.strength.campaign).toBe(5);
    expect(none.intelligence.campaign).toBe(0);
    const picked = engineFor((s) =>
      base(s).enter("G1_4").receive("Testa", "+5 to Intelligence"),
    ).totals("Testa").a1;
    expect(picked.intelligence).toEqual({ collected: 5, unconfirmed: 0, soFar: 5, campaign: 5 });
    expect(picked.strength.campaign).toBe(0);
  });

  it("campaign honours act versions (until exclusive)", () => {
    const data = miniData();
    data.acts[0].versions = { until: "4.5.5" };
    const old = engineFor((s) => base(s, "4.5.5"), data).totals("Testa");
    expect(old.a1["cold-res"].campaign).toBe(0);
    const ok = engineFor((s) => base(s, "4.5.4"), data).totals("Testa");
    expect(ok.a1["cold-res"].campaign).toBe(10);
  });
});

describe("versionCheck", () => {
  it("flags a newer log version", () => {
    const e = engineFor((s) => base(s, "4.5.5d"));
    expect(e.versionCheck()).toEqual({ log: "4.5.5d", data: "4.5.3", newer: true });
    expect(e.snapshot().versionCheck.newer).toBe(true);
  });
  it("is quiet for the same or no version", () => {
    expect(engineFor((s) => base(s, "4.5.3")).versionCheck().newer).toBe(false);
    const none = new QuestEngine(miniData());
    expect(none.versionCheck()).toEqual({ log: null, data: "4.5.3", newer: false });
  });
});

describe("drift", () => {
  it("is per version; non-campaign codes are not counted", () => {
    const e = engineFor((s) => {
      base(s, "4.5.2")
        .enter("G1_99")
        .receive("Testa", "+7 to Nothing")
        .enter("Hideout1")
        .enter("MapFoo");
      s.launch("4.5.5d").enter("G1_98");
    });
    const d = e.drift();
    expect(d["4.5.5d"].unknownCodes).toEqual({ G1_98: 1 });
    expect(d["4.5.2"].unknownCodes).toEqual({ G1_99: 1 });
    expect(d["4.5.2"].unmatchedTexts).toEqual({ "+7 to Nothing": 1 });
    expect(d["4.5.5d"].unmatchedTexts).toEqual({});
    expect(e.snapshot().drift).toEqual(d);
  });

  it("orders version keys with compareVersions, unknown first", () => {
    const e = engineFor((s) => {
      s.launch("4.10.0").enter("G1_97");
      s.launch("4.9.9").enter("G1_98");
      s.launch("4.9.10").enter("G1_96");
    });
    const keys = Object.keys(e.drift());
    expect(keys.indexOf("4.9.9")).toBeLessThan(keys.indexOf("4.9.10"));
    expect(keys[keys.length - 1]).toBe("4.10.0");
    const u = new QuestEngine(miniData());
    u.applyLines(new ScenarioLog().enter("G1_95").launch("1.0").enter("G1_94").lines());
    const uk = Object.keys(u.drift());
    if (uk.includes("unknown")) expect(uk[0]).toBe("unknown");
  });

  it("counts unassigned points and points dropped from a held queue", () => {
    const e = engineFor((s) =>
      base(s)
        .enter("G1_town")
        .points(2)
        .launch() // boundary with no name since: the held points drop
        .enter("G1_town")
        .points(2),
    );
    expect(e.drift()[EARLY_ACCESS_TEST_VERSION].unattributedPoints).toBe(1);
    const held = new QuestEngine(miniData());
    const s = new ScenarioLog().launch("1.0").enter("G1_1").points(2).launch("1.0");
    held.applyLines(s.lines());
    expect(held.drift()["1.0"].unattributedPoints).toBe(1);
  });

  it("counts a system-shaped unparsed line, not chat quoting it", () => {
    const s = new ScenarioLog().launch("1.0");
    s.receive("Testa", "+1 to X");
    const bad = s.lines().at(-1)!.replace(/ \+1 to X\.$/, "");
    const chat = new ScenarioLog().chat("global", "Brannoch", ": Testa has received").lines()[0];
    expect(classifyUnparsed(bad)).toBe("failure");
    expect(classifyUnparsed(chat)).toBe("chat");
    expect(classifyUnparsed("Tile hash: 1")).toBe("noise");
    const e = new QuestEngine(miniData());
    e.applyLines([...s.lines().slice(0, -1), chat]);
    expect(e.drift()["1.0"]?.parserFailures ?? 0).toBe(0);
    e.applyLines([bad]);
    expect(e.drift()["1.0"].parserFailures).toBe(1);
  });

  it("isCampaignLike", () => {
    for (const c of ["G1_1", "C_G2_3", "P1_2"]) expect(isCampaignLike(c)).toBe(true);
    for (const c of ["Hideout1", "MapFoo"]) expect(isCampaignLike(c)).toBe(false);
  });
});
