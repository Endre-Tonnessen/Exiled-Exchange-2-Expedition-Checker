// Act 1 scenarios on the real data files (plan Task 8). Ids come from the committed
// JSON; nothing here hard-codes a buff or zone. Origin: written for this fork; names
// and lines are invented. Read notes/quest-tracker/SOURCES.md before updating.

import { beforeAll, describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { ScenarioLog } from "@/web/quest-tracker/dev/scenario";
import { indexQuestData } from "@/web/quest-tracker/data/index";
import { buildView } from "@/web/quest-tracker/view/build";
import type { BuffDef, QuestData } from "@/web/quest-tracker/data/types";
import { loadQuestDataFromDisk } from "./support/disk-data";

let data: QuestData;
beforeAll(async () => {
  data = await loadQuestDataFromDisk();
});

const NAME = "Testa";
const start = () => new ScenarioLog().launch().levelUp(NAME, "Witch", 1);
const replay = (s: ScenarioLog) => {
  const e = new QuestEngine(data);
  e.applyLines(s.lines());
  return e;
};
const idx = (e: QuestEngine) => e.characters().get(NAME)?.routeIndex;

function receiveBuff(s: ScenarioLog, b: BuffDef) {
  if (b.points)
    s.points(b.points.amount, b.points.pool === "passive" ? "Passive" : "Weapon Set Passive");
  else s.receive(NAME, b.texts![0].text);
}
const act1Buffs = () => data.buffs.filter((b) => b.act === data.route[0].act);
const zones = () => data.route[0].zones;

describe("Act 1 scenarios (real data)", () => {
  it("clean Act 1", () => {
    const s = start();
    const seen = new Set<string>();
    for (const z of zones()) {
      s.enter(z.area);
      for (const b of act1Buffs()) {
        if (b.areas[0] === z.area && !seen.has(b.id)) {
          seen.add(b.id);
          receiveBuff(s, b);
        }
      }
    }
    expect(seen.size).toBe(act1Buffs().length);
    const e = replay(s);
    for (const b of act1Buffs()) expect(e.buffStatus(NAME, b.id)).toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
    // The view agrees: the first act is complete and nothing is missed.
    const v = buildView(e, indexQuestData(data), {
      selected: null,
      forgotten: [],
      settings: { showOptional: true, showLeague: true, collapseFinished: false },
    });
    expect(v.buffActs[0].collected).toBe(v.buffActs[0].total);
    expect(v.buffActs[0].total).toBeGreaterThan(0);
    expect(v.buffActs[0].missed).toBe(0);
    expect(v.compact.missed).toEqual([]);
    expect(idx(e)).toBe(zones().length - 1);
    const firstQuest = data.route[0].zones[0].objectives.flatMap((o) => o.quests ?? [])[0];
    expect(firstQuest).toBeDefined();
    expect(e.questStatus(NAME, firstQuest)).toBe("done");
    for (const d of Object.values(e.snapshot().drift)) {
      expect(d.unknownCodes).toEqual({});
      expect(d.unmatchedTexts).toEqual({});
      expect(d.unattributedPoints).toBe(0);
      expect(d.parserFailures).toBe(0);
    }
  });

  it("identical +2 points in different areas", () => {
    const pts = act1Buffs().filter(
      (b) => b.points?.pool === "passive" && b.points.amount === 2,
    );
    expect(pts.length).toBe(2);
    expect(pts[0].areas[0]).not.toBe(pts[1].areas[0]);
    const s = start();
    for (const b of pts) {
      s.enter(b.areas[0]);
      receiveBuff(s, b);
    }
    const e = replay(s);
    for (const b of pts) expect(e.buffStatus(NAME, b.id)).toBe("collected");
    expect(e.unassigned(NAME)).toEqual([]);
  });

  it("missed buff after entering Act 2", () => {
    const missed = data.buffs.find((b) => b.kind === "spirit" && b.act === data.acts[0].id)!;
    const area2 = Object.entries(data.areas).find(([, a]) => a.act === data.acts[1].id)![0];
    const s = start();
    for (const z of zones()) {
      s.enter(z.area);
      for (const b of act1Buffs()) {
        if (b.id !== missed.id && b.areas[0] === z.area) receiveBuff(s, b);
      }
    }
    s.enter(area2);
    const e = replay(s);
    expect(e.buffStatus(NAME, missed.id)).toBe("missed");
    for (const b of act1Buffs().filter((x) => x.id !== missed.id)) {
      expect(e.buffStatus(NAME, b.id)).toBe("collected");
    }
  });

  it("skipped zones move the marker straight ahead", () => {
    const z = zones();
    const e = replay(start().enter(z[0].area).enter(z[3].area));
    expect(idx(e)).toBe(3);
  });

  it("a town revisit does not move the marker back", () => {
    const z = zones();
    const e = replay(
      start().enter(z[0].area).enter(z[1].area).enter(z[2].area).enter(z[1].area),
    );
    expect(idx(e)).toBe(2);
  });

  it("backtracking to an earlier zone moves the marker back to it", () => {
    const z = zones();
    const e = replay(start().enter(z[0].area).enter(z[1].area).enter(z[2].area).enter(z[0].area));
    expect(idx(e)).toBe(0);
  });

  it("an unknown area code leaves the marker alone and counts as drift", () => {
    const z = zones();
    const e = replay(start().enter(z[0].area).enter(z[1].area).enter("G1_999"));
    expect(idx(e)).toBe(1);
    const unknown = Object.values(e.snapshot().drift).reduce(
      (n, d) => n + (d.unknownCodes["G1_999"] ?? 0),
      0,
    );
    expect(unknown).toBe(1);
  });

  it("relog mid-zone keeps the marker", () => {
    const z = zones();
    const e = replay(
      start().enter(z[0].area).enter(z[1].area).enter(z[2].area).relog().enter(z[2].area),
    );
    expect(idx(e)).toBe(2);
  });
});
