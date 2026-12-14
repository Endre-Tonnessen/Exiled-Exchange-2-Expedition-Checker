// The README showcase scenario on the real data files: the view it produces must show
// every state the README images are meant to show (collected, missed, here, ahead).
// Asserts the view's shape, not ids, so a data update doesn't silently break the images.
// Origin: written for this fork (README revamp plan, Task 1); names are invented.
// Read notes/quest-tracker/SOURCES.md before updating.

import { beforeAll, describe, expect, it } from "vitest";
import { QuestEngine } from "@/web/quest-tracker/engine/engine";
import { indexQuestData } from "@/web/quest-tracker/data/index";
import { buildView } from "@/web/quest-tracker/view/build";
import { DEV_SCENARIOS } from "@/web/quest-tracker/dev/scenarios";
import type { QuestData } from "@/web/quest-tracker/data/types";
import type { QuestView } from "@/web/quest-tracker/view/types";
import { loadQuestDataFromDisk } from "./support/disk-data";

let data: QuestData;
let view: QuestView;
beforeAll(async () => {
  data = await loadQuestDataFromDisk();
  const scenario = DEV_SCENARIOS.find((s) => s.id === "showcase");
  if (!scenario) throw new Error("no showcase scenario");
  const e = new QuestEngine(data);
  e.applyLines(scenario.build(data));
  view = buildView(e, indexQuestData(data), {
    selected: null,
    forgotten: [],
    settings: { showOptional: true, showLeague: false, collapseFinished: false },
  });
});

describe("README showcase scenario (real data)", () => {
  it("follows the invented character into the second act", () => {
    expect(view.character).toBe("Testa");
    expect(view.route.act).toBe(data.acts[1].name);
  });

  it("shows no version banner: the log claims the data's game version", () => {
    expect(view.banner).toBeNull();
  });

  it("has a zone here and zones ahead on the route", () => {
    const states = view.route.zones.map((z) => z.state);
    expect(states).toContain("here");
    expect(states).toContain("ahead");
  });

  // The skipped buff's zone was walked with no reward line, so on 1.0 it is
  // unconfirmed rather than missed (DESIGN_1_0 §5.1); the UI step decides how it shows.
  it("the skipped first-act buff is unconfirmed; nothing missed outside the first act", () => {
    const skipped = data.buffs.find((b) => b.kind === "spirit" && b.act === data.acts[0].id)!;
    const a1 = view.buffActs.find((a) => a.id === data.acts[0].id)!;
    expect(a1.rows.find((r) => r.id === skipped.id)!.status).toBe("unconfirmed");
    const actOf = new Map(data.buffs.map((b) => [b.id, b.act]));
    for (const m of view.compact.missed) expect(actOf.get(m.id)).toBe(data.acts[0].id);
  });

  it("collected buffs in both acts, with the second act unfinished", () => {
    const [a1, a2] = [data.acts[0].id, data.acts[1].id].map(
      (id) => view.buffActs.find((a) => a.id === id)!,
    );
    expect(a1.collected).toBeGreaterThanOrEqual(1);
    expect(a2.collected).toBeGreaterThanOrEqual(1);
    expect(a2.collected).toBeLessThan(a2.total);
  });
});
