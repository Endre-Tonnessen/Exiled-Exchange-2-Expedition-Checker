// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

// #RateMyRunes v1, a preset as text. The text comes back through chat programs and by hand,
// so most of this is about what a paste does to it, and what must not get in with it.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  SHARE_MAX_TEXT,
  formatShare,
  parseShare,
} from "@/web/expedition-check/rune-share";
import {
  addImported,
  moveRune,
  readPresets,
  resolvePreset,
} from "@/web/expedition-check/rune-presets";
import {
  RUNE_GROUPS,
  type RuneGroup,
} from "@/web/expedition-check/rune-groups";
import type {
  RuneRatingsFile,
  RuneVerdicts,
} from "@/web/expedition-check/rune-value";

const load = (name: string) =>
  JSON.parse(
    readFileSync(
      resolve(__dirname, "../../public/data/expedition", name),
      "utf8",
    ),
  );
const file: RuneRatingsFile = load("rune-ratings.json");
const ALL: string[] = Object.keys(load("rune-texts.json").runes).sort();
const RENAMED = { gale: "tempest" };
const URL =
  "https://github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker";

const verdicts = (groups: Record<string, RuneGroup>): RuneVerdicts =>
  new Map(
    Object.entries(groups).map(([id, group]) => [id, { group, why: null }]),
  );

/** A successful read as plain data, or the refusal. */
function read(text: string, renamed: Record<string, string> = RENAMED) {
  const result = parseShare(text, ALL, renamed);
  return result.ok
    ? { ...result, groups: Object.fromEntries(result.groups) }
    : result;
}
const groupsOf = (text: string) => {
  const result = read(text);
  if (!result.ok) throw new Error(result.error);
  return result.groups;
};

const R: Record<string, RuneGroup> = {
  opulent: "great",
  oath: "risky",
  tempest: "avoid",
  vision: "avoid",
};
const H = "#RateMyRunes v1: X\n";

describe("writing and reading", () => {
  it("round trip", () => {
    expect(read(formatShare("Storm sorcerer", verdicts(R)))).toEqual({
      ok: true,
      name: "Storm sorcerer",
      groups: R,
      skipped: [],
    });
  });

  it("writes every group, sorted, and no Neutral", () => {
    const text = formatShare(
      "N",
      verdicts({
        vision: "avoid",
        tempest: "avoid",
        fire: "neutral",
        soul: "good",
      }),
    );
    expect(text).toBe(
      [
        "#RateMyRunes v1: N",
        "Great: -",
        "Good: soul",
        "Risky: -",
        "Poor: -",
        "Avoid: tempest, vision",
        `// Made with ${URL}`,
      ].join("\n"),
    );
  });

  it("an empty preset round trips", () => {
    expect(groupsOf(formatShare("N", verdicts({})))).toEqual({});
  });

  it("windows line ends, a code block and chat around it", () => {
    const text = formatShare("N", verdicts(R)).replace(/\n/g, "\r\n");
    expect(
      groupsOf(`try this!\r\n\`\`\`\r\n${text}\r\n\`\`\`\r\nenjoy`),
    ).toEqual(R);
  });

  it("case and spacing", () => {
    expect(groupsOf("#ratemyrunes V1:X\n  GREAT :  Opulent ,power,, ")).toEqual(
      { opulent: "great", power: "great" },
    );
  });

  it.each([
    ["nothing", "", "not-a-preset"],
    ["random text", "hello: world", "not-a-preset"],
    ["no version", "#RateMyRunes X\nGreat: opulent", "not-a-preset"],
    ["newer", "#RateMyRunes v2: X\nGreat: opulent", "newer"],
    ["header only", H, "empty"],
    ["only unknown groups", H + "Legendary: opulent", "empty"],
    ["too long", H + "Great: " + "x".repeat(4000), "too-long"],
  ])("refused: %s", (_name, text, error) => {
    expect(read(text)).toEqual({ ok: false, error });
  });

  it("an unknown rune and group are skipped, the rest kept", () => {
    expect(
      read(H + "Great: opulent, nova\nMythic: power\nAvoid: tempest"),
    ).toMatchObject({
      groups: { opulent: "great", tempest: "avoid" },
      skipped: ["nova", "Mythic"],
    });
  });

  it("a rune in two groups: the first wins", () => {
    expect(read(H + "Great: oath\nAvoid: oath")).toMatchObject({
      groups: { oath: "great" },
      skipped: ["oath"],
    });
  });

  it("two presets: only the first", () => {
    const text = [
      formatShare("A", verdicts({ oath: "risky" })),
      formatShare("B", verdicts(R)),
    ].join("\n");
    expect(groupsOf(text)).toEqual({ oath: "risky" });
    expect(
      groupsOf(H + "Great: fire\n#RateMyRunes v1: Y\nAvoid: oath"),
    ).toEqual({ fire: "great" });
  });

  it("names", () => {
    const name = (header: string) => {
      const result = read(`${header}\nGreat: -`);
      return result.ok && result.name;
    };
    expect(name("#RateMyRunes v1:")).toBe("Imported preset");
    expect([
      ...(name("#RateMyRunes v1: " + "é".repeat(90)) as string),
    ]).toHaveLength(40);
    expect(name("#RateMyRunes v1: a: b <b>")).toBe("a: b <b>");
  });
});

const both = { tempest: "avoid", vision: "avoid" };
const fire = { fire: "great" };

describe("what a paste does to a preset", () => {
  it.each<[string, string, object]>([
    [
      "a header inside a line",
      "look: #RateMyRunes v1: X\nGreat: fire",
      { name: "X", groups: fire },
    ],
    [
      "bold and backticks",
      "**#RateMyRunes v1: X**\n`Great: fire`",
      { name: "X", groups: fire },
    ],
    ["quoted", "> #RateMyRunes v1: X\n> Great: fire", { groups: fire }],
    [
      "quoted as &gt;",
      "&gt; #RateMyRunes v1: X\n&gt; Great: fire",
      { groups: fire },
    ],
    [
      "zero-width",
      "\u200b#RateMy\u200bRunes v1: X\nGreat\u200b: fi\u200bre",
      { groups: fire },
    ],
    ["a comma continues", H + "Avoid: tempest,\nvision", { groups: both }],
    [
      "a comma before the link",
      H + "Avoid: tempest,\n// Made with x",
      { groups: { tempest: "avoid" }, skipped: [] },
    ],
    [
      "a comma before the next group",
      H + "Avoid: tempest,\nGreat: fire",
      { groups: { tempest: "avoid", fire: "great" }, skipped: [] },
    ],
    [
      "lines lost",
      "#RateMyRunes v1: Storm Great: opulent Good: - Avoid: tempest // Made with https://x y",
      {
        name: "Storm",
        groups: { opulent: "great", tempest: "avoid" },
        skipped: [],
      },
    ],
    [
      "a name with a label",
      "#RateMyRunes v1: Great: build\nGreat: fire",
      { name: "Great: build", groups: fire },
    ],
    [
      "chat repeats a label",
      H + "Great: fire\nGood: -\nGood: oath",
      { groups: fire },
    ],
    [
      "chat ends it",
      H + "Great: fire\nnice one\nAvoid: oath",
      { groups: fire },
    ],
    [
      "chat with a colon",
      H + "Great: fire\nme: thank you all\nAvoid: oath",
      // The chat hid a group: said, not kept.
      { groups: fire, skipped: ["Avoid"] },
    ],
    [
      "chat with a label before the header",
      "so good: #RateMyRunes v1: Storm Great: fire Avoid: oath",
      { name: "Storm", groups: { fire: "great", oath: "avoid" } },
    ],
    [
      "only the first line break lost",
      "#RateMyRunes v1: Storm Great: opulent\nGood: bond\n// x\nGreat: stuff",
      { name: "Storm", groups: { opulent: "great", bond: "good" } },
    ],
    [
      "lines lost, and a label in the name",
      "#RateMyRunes v1: My Poor: man Great: fire Good: - Risky: - Poor: toxic Avoid: tempest // Made with x",
      {
        name: "My Poor: man",
        groups: { fire: "great", toxic: "poor", tempest: "avoid" },
        skipped: [],
      },
    ],
    [
      "bullets",
      "- #RateMyRunes v1: X\n- Great: fire\n* Good: -\n> • Avoid: oath",
      { groups: { fire: "great", oath: "avoid" }, skipped: [] },
    ],
    [
      "wrapped after the colon",
      H + "Great: fire\nAvoid:\n\ntempest, vision",
      { groups: { fire: "great", ...both }, skipped: [] },
    ],
    [
      "an empty group before the next",
      H + "Avoid:\nGreat: fire",
      { groups: fire, skipped: [] },
    ],
    [
      "a header in the chat before it",
      "Post a #RateMyRunes v1: text here\nor #RateMyRunes v2: soon\n" +
        "#RateMyRunes v1: Real\nGreat: fire",
      { name: "Real", groups: fire },
    ],
    [
      "a link in the chat",
      H + "https://example.com\nGreat: fire\nhttps://example.com",
      { groups: fire, skipped: [] },
    ],
    [
      "a comma before a blank line, and before the next preset",
      H + "Avoid: tempest,\n\nvision,\n#RateMyRunes v1: Y\nGreat: fire",
      { name: "X", groups: both, skipped: [] },
    ],
    [
      "quoted twice, with a blank line first",
      "&gt; &gt; #RateMyRunes v1: X\n\n> > Great: fire",
      { name: "X", groups: fire },
    ],
    [
      "unknown groups first, and twice",
      H + "Mythic: power\nMythic: oath\nGreat: fire",
      { groups: fire, skipped: ["Mythic"] },
    ],
    ["after the link", H + "Great: fire\n// x\nAvoid: oath", { groups: fire }],
    [
      "unknown group",
      H + "Great: fire\nMythic: power\nAvoid: oath",
      { groups: { fire: "great", oath: "avoid" }, skipped: ["Mythic"] },
    ],
    [
      "an old id",
      H + "Avoid: gale",
      { groups: { tempest: "avoid" }, skipped: [] },
    ],
    [
      "old and new id",
      H + "Great: tempest\nAvoid: gale",
      { groups: { tempest: "great" }, skipped: ["gale"] },
    ],
    [
      "new and old id",
      H + "Great: gale\nAvoid: tempest",
      { groups: { tempest: "great" }, skipped: ["tempest"] },
    ],
    [
      "object keys",
      H + "Great: constructor, __proto__, toString",
      { groups: {}, skipped: ["constructor", "__proto__", "toString"] },
    ],
    [
      "skipped once each, and cut",
      H + "Great: nova, nova, " + "y".repeat(50),
      { skipped: ["nova", "y".repeat(30)] },
    ],
  ])("%s", (_name, text, expected) => {
    expect(read(text)).toMatchObject({ ok: true, ...expected });
  });

  it("chat before the groups is passed over", () => {
    expect(groupsOf(H + "\nhere you go\n\nGreat: fire")).toEqual(fire);
  });

  it("blank lines and fences", () => {
    const text = formatShare("N", verdicts(R)).replace(/\n/g, "\n\n");
    expect(groupsOf("```\n\n" + text + "\n\n```")).toEqual(R);
  });

  it.each(["v1.1", "v2", "v10"])("%s is newer", (version) => {
    expect(read(`#RateMyRunes ${version}: X\nGreat: fire`)).toEqual({
      ok: false,
      error: "newer",
    });
  });

  it.each(["v0", "v.", ""])("%j is not a preset", (version) => {
    expect(read(`#RateMyRunes ${version}: X\nGreat: fire`)).toEqual({
      ok: false,
      error: "not-a-preset",
    });
  });

  it("4000 characters are read and 4001 are not", () => {
    const start = H + "Great: fire\n";
    const padded = (length: number) =>
      start + "z".repeat(length - start.length);
    expect(SHARE_MAX_TEXT).toBe(4000);
    expect(read(padded(4000))).toMatchObject({ ok: true, groups: fire });
    expect(read(padded(4001))).toEqual({ ok: false, error: "too-long" });
  });

  it("renamed is no prototype", () => {
    expect(read(H + "Great: constructor", {})).toMatchObject({
      ok: true,
      skipped: ["constructor"],
    });
  });

  it.each([" ", ",", ">", "&gt;", "#RateMyRunes ", "v", "1", ".", "*", "a:"])(
    "hostile long input of %j",
    (piece) => {
      const fill = piece.repeat(4000).slice(0, 3900);
      for (const text of [
        fill,
        H + fill,
        H + "Great: fire" + fill + "x",
        "#RateMyRunes" + fill + "x",
        "#RateMyRunes v" + fill,
      ]) {
        const before = performance.now();
        expect(() => read(text)).not.toThrow();
        expect(performance.now() - before).toBeLessThan(200);
      }
    },
  );
});

describe("what gets written", () => {
  it("a name without the marks a paste loses", () => {
    const text = formatShare("**OP** `x`", verdicts(fire as typeof R));
    expect(text.split("\n")[0]).toBe("#RateMyRunes v1: OP x");
  });

  it("an id that could break a line is not written", () => {
    const text = formatShare(
      "N",
      verdicts({ "a\nAvoid: oath": "great", "a, b": "great", "fire": "great" }),
    );
    expect(text.split("\n")).toHaveLength(7);
    expect(read(text)).toMatchObject({ groups: fire, skipped: [] });
  });

  it("the name is one line, 40 code points", () => {
    const text = formatShare("a\nGreat: x\r\n" + "💥".repeat(60), verdicts({}));
    const [header, ...rest] = text.split("\n");
    expect(rest).toHaveLength(6);
    expect([...header.slice("#RateMyRunes v1: ".length)]).toHaveLength(40);
  });

  it("every shipped id can be written", () => {
    const text = formatShare(
      "N",
      verdicts(Object.fromEntries(ALL.map((id) => [id, "good" as const]))),
    );
    expect(Object.keys(groupsOf(text)).sort()).toEqual(ALL);
  });
});

/** mulberry32: the same presets on every run. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAMAGE: Array<[string, (text: string) => string]> = [
  ["as it is", (t) => t],
  ["CRLF", (t) => t.replace(/\n/g, "\r\n")],
  ["quoted", (t) => t.replace(/^/gm, "> ")],
  ["quoted as &gt;", (t) => t.replace(/^/gm, "&gt; ")],
  ["fenced", (t) => "```\n" + t + "\n```"],
  ["bold", (t) => t.replace(/^.*$/gm, "**$&**")],
  ["zero-width", (t) => t.replace(/[a-z]{3}/g, "$&\u200b")],
  ["lines lost", (t) => t.replace(/\n/g, " ")],
  ["chat around it", (t) => `look at this: nice\n${t}\nGreat: build, right?`],
];

const NAMES = [
  "Bow",
  "💥 Storm 🌩",
  "a: b",
  "<b>x</b>",
  "{0}",
  "__proto__",
  "n".repeat(90),
];

describe("round trips", () => {
  it("500 seeded presets keep their groups, also after a paste", () => {
    const next = random(1);
    const pick = <T>(list: readonly T[]) =>
      list[Math.floor(next() * list.length)];
    for (let i = 0; i < 500; i++) {
      const groups: Record<string, RuneGroup> = {};
      for (const id of ALL) {
        const group = pick(RUNE_GROUPS);
        if (group !== "neutral") groups[id] = group;
      }
      const [damage, paste] = DAMAGE[i % DAMAGE.length];
      const name = pick(NAMES);
      const text = paste(formatShare(name, verdicts(groups)));
      expect(groupsOf(text), `${i}: ${damage}, ${name}`).toEqual(groups);
    }
  });

  const full = () => {
    let raw: unknown;
    ALL.forEach((id, i) => {
      raw = moveRune(raw, id, RUNE_GROUPS[i % 5], file);
    });
    return raw;
  };
  const listed = (raw: unknown) =>
    Object.fromEntries(
      [...resolvePreset(raw, file)]
        .filter(([, { group }]) => group !== "neutral")
        .map(([id, { group }]) => [id, group]),
    );

  it.each<[string, () => unknown]>([
    ["Default", () => undefined],
    ["a full preset", full],
    [
      "an empty preset",
      () => ({
        version: 1,
        active: "None",
        presets: [{ name: "None", ratings: {} }],
      }),
    ],
  ])("%s round trips", (_name, make) => {
    const raw = make();
    const text = formatShare(
      readPresets(raw).active ?? "Default",
      resolvePreset(raw, file),
    );
    const result = parseShare(text, ALL, {});
    if (!result.ok) throw new Error(result.error);
    expect(result.skipped).toEqual([]);
    const next = addImported(raw, result.name, result.groups);
    expect(listed(next)).toEqual(listed(raw));
    expect(next!.active).not.toBe(readPresets(raw).active);
  });

  it("a preset with an unknown rune: the rest arrives, the rune is named", () => {
    const raw = {
      version: 1,
      active: "Later",
      presets: [{ name: "Later", ratings: { nova: "great", fire: "avoid" } }],
    };
    const text = formatShare("Later", resolvePreset(raw, file));
    expect(read(text)).toMatchObject({
      skipped: ["nova"],
      groups: expect.objectContaining({ fire: "avoid" }),
    });
  });
});
