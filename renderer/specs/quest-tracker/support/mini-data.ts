// A tiny hand-made campaign for engine tests: two acts, a six-zone route, one
// choice group, two point rewards and three quests. Invented names only.
// Origin: own test data. Read notes/quest-tracker/SOURCES.md before updating.

import type {
  BuffDef,
  QuestData,
  QuestDef,
  RouteZone,
} from "@/web/quest-tracker/data/types";

const ROUTE_AREAS = ["G1_1", "G1_town", "G1_2", "G1_3", "G1_4", "G1_5"];

export function miniData(): QuestData {
  const zones: RouteZone[] = ROUTE_AREAS.map((area) => ({
    id: `z-${area}`,
    area,
    objectives: [
      area === "G1_4"
        ? { id: `o-${area}`, text: `Do ${area}`, optional: true }
        : { id: `o-${area}`, text: `Do ${area}` },
    ],
  }));

  const buff = (b: Partial<BuffDef> & Pick<BuffDef, "id" | "areas">): BuffDef => ({
    act: "a1",
    source: "test",
    kind: "passive",
    amount: 0,
    ...b,
  });
  const buffs: BuffDef[] = [
    buff({
      id: "cold",
      areas: ["G1_2"],
      kind: "cold-res",
      amount: 10,
      texts: [{ text: "+10% to Cold Resistance", verified: "measured" }],
    }),
    buff({
      id: "spirit",
      areas: ["G1_3"],
      kind: "spirit",
      amount: 30,
      texts: [{ text: "+30 to Spirit", verified: "measured" }],
    }),
    buff({
      id: "pts-a",
      areas: ["G1_3"],
      amount: 2,
      points: { pool: "passive", amount: 2 },
    }),
    buff({
      id: "pts-b",
      areas: ["G1_5"],
      amount: 2,
      points: { pool: "passive", amount: 2 },
    }),
    buff({
      id: "ch-str",
      areas: ["G1_4"],
      kind: "strength",
      amount: 5,
      choiceGroup: "ch",
      texts: [{ text: "+5 to Strength", verified: "measured" }],
    }),
    buff({
      id: "ch-int",
      areas: ["G1_4"],
      kind: "intelligence",
      amount: 5,
      choiceGroup: "ch",
      texts: [{ text: "+5 to Intelligence", verified: "measured" }],
    }),
  ];

  const quest = (q: Partial<QuestDef> & Pick<QuestDef, "id">): QuestDef => ({
    name: q.id,
    act: "a1",
    giver: null,
    zones: [],
    rewards: [],
    worth: "worth",
    steps: [],
    unlock: [],
    done: [],
    window_closes: [],
    detection: "auto",
    ...q,
  });
  const quests: QuestDef[] = [
    quest({
      id: "q-auto",
      unlock: [{ kind: "area", code: "G1_1" }],
      steps: [
        { id: "s1", title: "Go to town", signals: [{ kind: "area", code: "G1_town" }] },
      ],
      done: [{ kind: "area", code: "G1_2" }],
    }),
    quest({
      id: "q-partial",
      detection: "partial",
      unlock: [{ kind: "quest", id: "q-auto", status: "done" }],
      steps: [
        {
          id: "s1",
          title: "Talk to Una",
          signals: [{ kind: "npc", speaker: "Una", area: "G1_3" }],
        },
      ],
      window_closes: [{ kind: "area", code: "G1_5" }],
    }),
    quest({
      id: "q-reward",
      done: [{ kind: "reward", text: "+30 to Spirit" }],
      buffs: ["spirit"],
    }),
  ];

  return {
    acts: [
      { id: "a1", name: "Act 1", kind: "act" },
      { id: "a2", name: "Act 2", kind: "act" },
    ],
    areas: {
      G1_1: { name: "Zone 1", act: "a1" },
      G1_2: { name: "Zone 2", act: "a1" },
      G1_3: { name: "Zone 3", act: "a1" },
      G1_4: { name: "Zone 4", act: "a1" },
      G1_5: { name: "Zone 5", act: "a1" },
      G1_town: { name: "Town 1", act: "a1", town: true },
      G2_1: { name: "Zone A", act: "a2" },
      G2_town: { name: "Town 2", act: "a2", town: true },
    },
    buffs,
    quests,
    route: [{ act: "a1", zones }],
    speakers: ["Una"],
    gameVersion: "4.5.3",
  };
}
