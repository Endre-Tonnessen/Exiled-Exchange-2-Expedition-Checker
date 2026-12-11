// Validates the six quest-tracker data files: _source blocks, unique ids, references
// that resolve, buff shape and reward-text shape. Returns errors as
// `<file>.json: <json.path>: <message>`; an empty list means valid.
// Origin: own test support (DESIGN.md §7, plan Task 2). It lives under specs/, not
// src/, because no runtime code needs it yet.
// Read notes/quest-tracker/SOURCES.md before updating.
import type { QuestDataFile } from "@/web/quest-tracker/data/types";

// The data files are arbitrary JSON under validation, so `any` is the honest type.
/* eslint-disable @typescript-eslint/no-explicit-any */
type Obj = Record<string, any>;

const SOURCE_KEYS = ["origin", "date", "game_version", "read_before_editing"];
const FILES: QuestDataFile[] = ["acts", "areas", "buffs", "quests", "route", "speakers"];
// Reward stat texts as `parseLine` yields them: a signed number (or a bare percentage,
// as in "30% increased Charm Charges gained"), no markup, no final dot.
const TEXT_RE = /^(?:[+-]\d+%?|\d+%) \S.*[^.\]]$/;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null;

export function validateQuestData(files: Record<QuestDataFile, unknown>): string[] {
  const errors: string[] = [];
  const err = (file: QuestDataFile, path: string, msg: string) =>
    errors.push(`${file}.json: ${path}: ${msg}`);

  const payload = {} as Record<QuestDataFile, any>;
  for (const f of FILES) {
    const root = files[f];
    if (!isObj(root)) {
      err(f, "$", "file is not an object");
      continue;
    }
    const src = root._source;
    if (!isObj(src)) {
      err(f, "_source", "missing _source block");
    } else {
      for (const k of SOURCE_KEYS) {
        if (typeof src[k] !== "string" || src[k] === "") {
          err(f, `_source.${k}`, "missing or empty");
        }
      }
    }
    payload[f] = root[f];
    if (root[f] === undefined) err(f, f, "missing payload");
  }

  const acts: Obj[] = Array.isArray(payload.acts) ? payload.acts : [];
  const areas: Obj = isObj(payload.areas) ? payload.areas : {};
  const buffs: Obj[] = Array.isArray(payload.buffs) ? payload.buffs : [];
  const quests: Obj[] = Array.isArray(payload.quests) ? payload.quests : [];
  const route: Obj[] = Array.isArray(payload.route) ? payload.route : [];
  const speakers: string[] = Array.isArray(payload.speakers) ? payload.speakers : [];

  // 2. unique ids
  const unique = (file: QuestDataFile, path: string, seen: Set<string>, id: unknown) => {
    if (typeof id !== "string" || id === "") return err(file, path, "missing id");
    if (seen.has(id)) err(file, path, `duplicate id "${id}"`);
    seen.add(id);
  };
  const actIds = new Set<string>();
  acts.forEach((a, i) => unique("acts", `acts[${i}].id`, actIds, a.id));
  const buffIds = new Set<string>();
  buffs.forEach((b, i) => unique("buffs", `buffs[${i}].id`, buffIds, b.id));
  const questIds = new Set<string>();
  quests.forEach((q, i) => unique("quests", `quests[${i}].id`, questIds, q.id));
  const routeIds = new Set<string>();
  route.forEach((r, ri) =>
    (r.zones ?? []).forEach((z: Obj, zi: number) => {
      unique("route", `route[${ri}].zones[${zi}].id`, routeIds, z.id);
      (z.objectives ?? []).forEach((o: Obj, oi: number) =>
        unique(
          "route",
          `route[${ri}].zones[${zi}].objectives[${oi}].id`,
          routeIds,
          o.id,
        ),
      );
    }),
  );
  quests.forEach((q, i) => {
    const steps = new Set<string>();
    (q.steps ?? []).forEach((s: Obj, si: number) =>
      unique("quests", `quests[${i}].steps[${si}].id`, steps, s.id),
    );
  });

  // 3. references
  const checkArea = (file: QuestDataFile, path: string, code: unknown) => {
    if (typeof code !== "string" || !(code in areas)) {
      err(file, path, `unknown area "${String(code)}"`);
    }
  };
  const checkAct = (file: QuestDataFile, path: string, act: unknown) => {
    if (typeof act !== "string" || !actIds.has(act)) {
      err(file, path, `unknown act "${String(act)}"`);
    }
  };
  const checkBuff = (file: QuestDataFile, path: string, id: unknown) => {
    if (typeof id !== "string" || !buffIds.has(id)) {
      err(file, path, `unknown buff "${String(id)}"`);
    }
  };
  const checkQuest = (file: QuestDataFile, path: string, id: unknown) => {
    if (typeof id !== "string" || !questIds.has(id)) {
      err(file, path, `unknown quest "${String(id)}"`);
    }
  };

  for (const [code, a] of Object.entries(areas)) {
    checkAct("areas", `areas.${code}.act`, a?.act);
  }

  buffs.forEach((b, i) => {
    const p = `buffs[${i}]`;
    checkAct("buffs", `${p}.act`, b.act);
    (b.areas ?? []).forEach((c: unknown, ai: number) =>
      checkArea("buffs", `${p}.areas[${ai}]`, c),
    );
    if (b.quest !== undefined) checkQuest("buffs", `${p}.quest`, b.quest);

    // 4. exactly one of texts and points
    const hasTexts = b.texts !== undefined;
    const hasPoints = b.points !== undefined;
    if (hasTexts === hasPoints) {
      err("buffs", p, "needs exactly one of texts and points");
    }
    // 5. text shape
    (b.texts ?? []).forEach((t: Obj, ti: number) =>
      checkText("buffs", `${p}.texts[${ti}].text`, t?.text),
    );
  });

  // 6. Every passive points reward comes with the same number of weapon-set points
  // (owner, 2026-12-09: 24 weapon-set points across the campaign, each paired with 2
  // passive points), so each points buff has a twin in the other pool: same quest,
  // amount and areas.
  const pointsKey = (b: Obj) =>
    JSON.stringify([b.quest, b.points?.amount, [...(b.areas ?? [])].sort()]);
  const pools = new Map<string, Set<string>>();
  for (const b of buffs) {
    if (!b.points) continue;
    const k = pointsKey(b);
    if (!pools.has(k)) pools.set(k, new Set());
    pools.get(k)!.add(b.points.pool);
  }
  buffs.forEach((b, i) => {
    if (!b.points) return;
    const other = b.points.pool === "passive" ? "weapon-set" : "passive";
    if (!pools.get(pointsKey(b))?.has(other)) {
      err("buffs", `buffs[${i}].points`, `no ${other} twin for "${String(b.id)}"`);
    }
  });

  function checkText(file: QuestDataFile, path: string, text: unknown) {
    if (typeof text !== "string" || !TEXT_RE.test(text)) {
      err(file, path, "reward text does not match the stat-text shape");
    } else if (text.includes("[") || text.includes("|")) {
      err(file, path, "reward text has markup");
    }
  }

  const checkSignals = (path: string, signals: unknown) => {
    if (!Array.isArray(signals)) return err("quests", path, "not a list");
    signals.forEach((s: Obj, si) => {
      const p = `${path}[${si}]`;
      if (s.kind === "area") checkArea("quests", `${p}.code`, s.code);
      else if (s.area !== undefined) checkArea("quests", `${p}.area`, s.area);
      if (s.kind === "quest") checkQuest("quests", `${p}.id`, s.id);
      if (s.kind === "npc" && !speakers.includes(s.speaker)) {
        err("quests", `${p}.speaker`, `speaker "${String(s.speaker)}" not in speakers`);
      }
      if (s.kind === "reward") checkText("quests", `${p}.text`, s.text);
    });
  };

  quests.forEach((q, i) => {
    const p = `quests[${i}]`;
    checkAct("quests", `${p}.act`, q.act);
    (q.zones ?? []).forEach((c: unknown, zi: number) =>
      checkArea("quests", `${p}.zones[${zi}]`, c),
    );
    (q.buffs ?? []).forEach((b: unknown, bi: number) =>
      checkBuff("quests", `${p}.buffs[${bi}]`, b),
    );
    for (const k of ["unlock", "start", "done", "window_closes"]) {
      if (q[k] !== undefined) checkSignals(`${p}.${k}`, q[k]);
    }
    (q.steps ?? []).forEach((s: Obj, si: number) =>
      checkSignals(`${p}.steps[${si}].signals`, s.signals),
    );
  });

  route.forEach((r, ri) => {
    checkAct("route", `route[${ri}].act`, r.act);
    (r.zones ?? []).forEach((z: Obj, zi: number) => {
      const zp = `route[${ri}].zones[${zi}]`;
      checkArea("route", `${zp}.area`, z.area);
      (z.objectives ?? []).forEach((o: Obj, oi: number) => {
        const op = `${zp}.objectives[${oi}]`;
        (o.quests ?? []).forEach((id: unknown, k: number) =>
          checkQuest("route", `${op}.quests[${k}]`, id),
        );
        (o.buffs ?? []).forEach((id: unknown, k: number) =>
          checkBuff("route", `${op}.buffs[${k}]`, id),
        );
      });
    });
  });

  return errors;
}
