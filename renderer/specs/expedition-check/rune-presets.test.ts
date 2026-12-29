// The edits of rune presets: every one is a pure function from the stored value to a new one.
import { describe, expect, it } from "vitest";
import {
  addImported,
  createPreset,
  deletePreset,
  differsFromDefault,
  freeName,
  markKnown,
  moveRune,
  nameProblem,
  readPresets,
  renamePreset,
  resetPreset,
  resolvePreset,
  samePresets,
  selectPreset,
  type RunePresets,
} from "@/web/expedition-check/rune-presets";
import type { RuneGroup } from "@/web/expedition-check/rune-groups";
import type { RuneRatingsFile } from "@/web/expedition-check/rune-value";

const file: RuneRatingsFile = {
  runes: [
    { id: "opulent", group: "great", why: "rarity" },
    { id: "oath", group: "risky", why: "allies" },
    { id: "soul", group: "good" },
    { id: "wisdom", group: "neutral", why: "experience" },
  ],
};
const DEFAULTS = { opulent: "great", oath: "risky", soul: "good" };

/** Any write to the input throws (the tests run in strict mode). */
function freeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

const preset = (name: string, ratings: Record<string, string> = {}) => ({
  name,
  ratings,
});
/** With fields and presets a newer app might add; `expectUnknownKept` looks for them. */
const stored = (active: string | null, ...presets: object[]) =>
  freeze({
    version: 1,
    active,
    future: { a: 1 },
    presets: [...presets, { notAPreset: true }, null],
  }) as unknown as RunePresets;

const groups = (raw: unknown) =>
  Object.fromEntries(
    [...resolvePreset(raw, file)]
      .filter(([, v]) => v.group !== "neutral") // the same as not listed
      .map(([id, v]) => [id, v.group]),
  );
const ratingsOf = (raw: RunePresets | undefined, name: string) =>
  raw!.presets.find((p) => p?.name === name)?.ratings;

function expectUnknownKept(raw: RunePresets | undefined) {
  expect(raw).toMatchObject({ version: 1, future: { a: 1 } });
  expect(raw!.presets).toContainEqual({ notAPreset: true });
  expect(raw!.presets).toContain(null);
}

describe("moveRune", () => {
  const start = stored("Bow", {
    ...preset("Bow", { soul: "good", nova: "good" }),
    colour: "red",
  });

  it("stores the choice, also when it is Default's own group", () => {
    const next = moveRune(start, "opulent", "great", file);
    expect(ratingsOf(next, "Bow")).toEqual({
      soul: "good",
      nova: "good",
      opulent: "great",
    });
    expect(next!.presets[0]).toMatchObject({ colour: "red" });
    expectUnknownKept(next);
  });

  it("to Neutral takes the rune off the list, also where Default rates it", () => {
    const next = moveRune(start, "soul", "neutral", file);
    expect(ratingsOf(next, "Bow")).toEqual({ nova: "good" });
    expect(groups(next).soul).toBeUndefined();
  });

  it("to the group it is in changes nothing", () => {
    expect(moveRune(start, "soul", "good", file)).toBe(start);
    expect(moveRune(start, "opulent", "neutral", file)).toBe(start);
    const onDefault = stored(null);
    expect(moveRune(onDefault, "opulent", "great", file)).toBe(onDefault);
  });

  it("on Default makes a preset with all of Default and the change", () => {
    for (const raw of [undefined, stored(null)]) {
      const next = moveRune(raw, "soul", "avoid", file);
      expect(next!.active).toBe("My preset");
      expect(ratingsOf(next, "My preset")).toEqual({
        ...DEFAULTS,
        soul: "avoid",
      });
    }
    const second = moveRune(
      stored(null, preset("my PRESET")),
      "soul",
      "avoid",
      file,
    );
    expect(second!.active).toBe("My preset (2)");
    expect(ratingsOf(second, "my PRESET")).toEqual({});
  });

  it("leaves the other presets alone", () => {
    const raw = stored("Bow", preset("Bow"), preset("Storm", { soul: "poor" }));
    expect(ratingsOf(moveRune(raw, "soul", "avoid", file), "Storm")).toEqual({
      soul: "poor",
    });
  });
});

describe("createPreset", () => {
  it("copies the selected preset, what we don't know included, and selects the copy", () => {
    const raw = stored("Bow", {
      ...preset("Bow", { soul: "poor", nova: "superb" }),
      colour: "red",
    });
    const next = createPreset(raw, " Storm ", file);
    expect(next!.active).toBe("Storm");
    expect(next!.presets.find((p) => p?.name === "Storm")).toEqual({
      name: "Storm",
      ratings: { soul: "poor", nova: "superb" },
      colour: "red",
    });
    expect(ratingsOf(next, "Bow")).toEqual({ soul: "poor", nova: "superb" });
    expectUnknownKept(next);
  });

  it("from Default lists every rune Default rates", () => {
    expect(ratingsOf(createPreset(undefined, "Bow", file), "Bow")).toEqual(
      DEFAULTS,
    );
  });

  it("does nothing with a name that can't be used", () => {
    const raw = stored(null, preset("Bow"));
    for (const name of ["", "  ", "bow", "DEFAULT", "x".repeat(41)])
      expect(createPreset(raw, name, file)).toBe(raw);
  });
});

describe("renamePreset, deletePreset, resetPreset, selectPreset", () => {
  const raw = stored(
    "Bow",
    preset("Bow", { soul: "avoid" }),
    preset("Storm", { soul: "poor" }),
  );

  it("rename keeps it selected, in place, with its ratings; case alone may change", () => {
    const next = renamePreset(raw, "Longbow");
    expect(next!.active).toBe("Longbow");
    expect(next!.presets[0]).toEqual(preset("Longbow", { soul: "avoid" }));
    expect(renamePreset(raw, "BOW")!.active).toBe("BOW");
    expect(renamePreset(raw, "storm")).toBe(raw);
    expectUnknownKept(next);
  });

  it("delete removes only the selected one and selects Default", () => {
    const next = deletePreset(raw);
    expect(next!.active).toBeNull();
    expect(readPresets(next).names).toEqual(["Storm"]);
    expect(groups(next)).toEqual(DEFAULTS);
    expectUnknownKept(next);
  });

  it("reset makes it a copy of today's Default", () => {
    const next = resetPreset(raw, file);
    expect(next!.active).toBe("Bow");
    expect(ratingsOf(next, "Bow")).toEqual(DEFAULTS);
    expect(ratingsOf(next, "Storm")).toEqual({ soul: "poor" });
    expectUnknownKept(next);
  });

  it("reset does nothing while Default isn't loaded: it would empty the preset", () => {
    expect(resetPreset(raw, { runes: [] })).toBe(raw);
  });

  it("select switches, and refuses a preset that isn't there", () => {
    expect(selectPreset(raw, "Storm")!.active).toBe("Storm");
    expect(selectPreset(raw, null)!.active).toBeNull();
    expect(selectPreset(raw, "Nope")).toBe(raw);
    expectUnknownKept(selectPreset(raw, null));
  });

  it("Default can't be renamed, deleted or reset", () => {
    const onDefault = stored(null, preset("Bow"));
    expect(renamePreset(onDefault, "X")).toBe(onDefault);
    expect(deletePreset(onDefault)).toBe(onDefault);
    expect(resetPreset(onDefault, file)).toBe(onDefault);
  });
});

it("nothing is made from Default while it isn't loaded: the preset would lack its ratings", () => {
  const raw = stored(null, preset("Bow"));
  expect(createPreset(raw, "X", { runes: [] })).toBe(raw);
  expect(moveRune(raw, "soul", "avoid", { runes: [] })).toBe(raw);
  // On a preset of one's own too: the renames are in the same file.
  const own = selectPreset(raw, "Bow");
  expect(moveRune(own, "soul", "avoid", { runes: [] })).toBe(own);
});

describe("names", () => {
  const raw = stored("Bow", preset("Bow"), preset("É"));

  it("says what is wrong with a name", () => {
    expect(nameProblem(raw, "\u200b \n")).toBe("empty");
    expect(nameProblem(raw, " bow ")).toBe("taken");
    expect(nameProblem(raw, "é")).toBe("taken");
    expect(nameProblem(raw, "default")).toBe("taken");
    expect(nameProblem(raw, "🏹".repeat(41))).toBe("too-long");
    expect(nameProblem(raw, "🏹".repeat(40))).toBeNull();
    expect(nameProblem(raw, "bow", "Bow")).toBeNull();
  });

  it("freeName numbers a taken name and keeps it within 40 characters", () => {
    expect(freeName(raw, "Storm")).toBe("Storm");
    expect(freeName(raw, "bow")).toBe("bow (2)");
    expect(
      freeName(stored(null, preset("Bow"), preset("Bow (2)")), "Bow"),
    ).toBe("Bow (3)");
    const long = "x".repeat(40);
    expect(freeName(stored(null, preset(long)), long)).toBe(
      `${"x".repeat(36)} (2)`,
    );
    expect(freeName(raw, "y".repeat(90))).toHaveLength(40);
    expect(freeName(raw, "Default")).toBe("Default (2)");
  });
});

describe("addImported", () => {
  const shared = new Map<string, RuneGroup>([
    ["tempest", "avoid"],
    ["soul", "neutral"],
    ["bond", "good"],
  ]);

  it("stores exactly what was shared and selects it", () => {
    const next = addImported(stored("Bow", preset("Bow")), "Bow", shared);
    expect(next!.active).toBe("Bow (2)");
    expect(ratingsOf(next, "Bow (2)")).toEqual({
      tempest: "avoid",
      bond: "good",
    });
    expect(ratingsOf(next, "Bow")).toEqual({});
    expectUnknownKept(next);
  });

  it("works with nothing stored yet", () => {
    expect(groups(addImported(undefined, "Bow", shared))).toEqual({
      tempest: "avoid",
      bond: "good",
    });
  });
});

describe("resolvePreset", () => {
  it("gives our reason only while the rune is in the group we gave it", () => {
    const own = stored(
      "Bow",
      preset("Bow", { opulent: "great", oath: "good" }),
    );
    const verdicts = resolvePreset(own, file);
    expect(verdicts.get("opulent")).toEqual({ group: "great", why: "rarity" });
    expect(verdicts.get("oath")).toEqual({ group: "good", why: null });
    expect(resolvePreset(undefined, file).get("wisdom")).toEqual({
      group: "neutral",
      why: "experience",
    });
  });

  it("uses the first entry when the file lists a rune twice", () => {
    const twice: RuneRatingsFile = {
      runes: [
        { id: "a", group: "good" },
        { id: "a", group: "poor" },
      ],
    };
    expect(resolvePreset(null, twice).get("a")!.group).toBe("good");
  });
});

it("a copy of Default keeps our reasons, also for a rune we call Neutral", () => {
  const copy = resolvePreset(createPreset(undefined, "Copy", file), file);
  expect([...copy].sort()).toEqual([...resolvePreset(undefined, file)].sort());
});

describe("starting the list of known runes writes nothing over damaged presets", () => {
  // It runs when the tab opens, not because the player changed something.
  it.each([
    [[{ name: "Bow" }]],
    ["x"],
    [5],
    [{ version: 1, active: "Bow", presets: { 0: preset("Bow") } }],
  ])("%j", (raw) => {
    expect(markKnown(raw, ["soul"])).toBe(raw);
  });
  it("but starts it where nothing or null is stored", () => {
    for (const raw of [undefined, null])
      expect(markKnown(raw, ["soul"])?.knownRunes).toEqual(["soul"]);
  });
});

it("differsFromDefault compares what is shown, not what is stored", () => {
  const raw = stored(
    "Bow",
    preset("Bow", { opulent: "great", wisdom: "neutral", bond: "poor" }),
  );
  const differs = (id: string) => differsFromDefault(raw, id, file);
  expect(["opulent", "wisdom", "tidal"].map(differs)).toEqual([
    false,
    false,
    false,
  ]);
  expect(["bond", "soul"].map(differs)).toEqual([true, true]);
  expect(differsFromDefault(selectPreset(raw, null), "bond", file)).toBe(false);
});

describe("samePresets", () => {
  const saved = stored(
    "Bow",
    preset("Bow", { opulent: "great", bond: "poor" }),
  );

  it("sees every edit", () => {
    expect(samePresets(saved, moveRune(saved, "oath", "avoid", file))).toBe(
      false,
    );
    expect(samePresets(saved, moveRune(saved, "bond", "neutral", file))).toBe(
      false,
    );
    expect(samePresets(saved, renamePreset(saved, "bow"))).toBe(false);
    expect(samePresets(saved, selectPreset(saved, null))).toBe(false);
    expect(samePresets(saved, deletePreset(saved))).toBe(false);
    expect(samePresets(saved, createPreset(saved, "New", file))).toBe(false);
    expect(
      samePresets(undefined, moveRune(undefined, "oath", "avoid", file)),
    ).toBe(false);
  });

  it("an edit that is undone is no change", () => {
    const moved = moveRune(saved, "opulent", "avoid", file);
    expect(samePresets(saved, moveRune(moved, "opulent", "great", file))).toBe(
      true,
    );
    // Neutral is stored by leaving the rune out, but a file may name it.
    const named = stored("Bow", preset("Bow", { wisdom: "neutral" }));
    const back = moveRune(
      moveRune(named, "wisdom", "good", file),
      "wisdom",
      "neutral",
      file,
    );
    expect(samePresets(named, back)).toBe(true);
  });

  it("the runes seen are no change", () => {
    for (const raw of [undefined, null, saved])
      expect(samePresets(raw, markKnown(raw, ["soul"]))).toBe(true);
  });

  it("reads any value without throwing", () => {
    const odd = () =>
      JSON.parse(
        '{"version":1,"active":"Bow","presets":[7,{"name":"Bow","ratings":{"toString":1,"valueOf":{},"__proto__":"good"}},{"name":"bow"}]}',
      );
    expect(samePresets(odd(), odd())).toBe(true);
    expect(samePresets(odd(), moveRune(odd(), "oath", "avoid", file))).toBe(
      false,
    );
    for (const raw of ["text", 7, [], { presets: "x" }, { version: 99 }])
      expect(samePresets(raw, raw)).toBe(true);
  });

  it("a selected preset that is gone is Default", () => {
    const gone = { ...saved, active: "Gone" };
    expect(samePresets(gone, markKnown(gone, ["soul"]))).toBe(true);
  });
});

describe("damaged or odd stored values", () => {
  const junk = [null, 5, "x", [], {}, true];
  const cases: Array<[string, unknown]> = [
    ["nothing", undefined],
    ...junk.map(
      (v) => [`the whole is ${JSON.stringify(v)}`, v] as [string, unknown],
    ),
    ...junk.map(
      (v) =>
        [
          `presets is ${JSON.stringify(v)}`,
          { version: 1, active: "Bow", presets: v },
        ] as [string, unknown],
    ),
    ...junk.map(
      (v) =>
        [
          `a preset is ${JSON.stringify(v)}`,
          { version: 1, active: "Bow", presets: [v] },
        ] as [string, unknown],
    ),
    ["no name", { version: 1, active: "Bow", presets: [{ ratings: {} }] }],
    [
      "a blank name",
      { version: 1, active: " ", presets: [{ name: " ", ratings: {} }] },
    ],
    [
      "a name that is a number",
      { version: 1, active: 5, presets: [{ name: 5, ratings: {} }] },
    ],
    [
      "the selected one is gone",
      {
        version: 1,
        active: "Gone",
        presets: [preset("Bow", { soul: "avoid" })],
      },
    ],
    ["the version is a text", { version: "2", active: null, presets: [] }],
    ["a prototype name", { version: 1, active: "__proto__", presets: [] }],
  ];

  it.each(cases)(
    "%s: Default, input untouched, and an edit works",
    (_, value) => {
      const raw = freeze(value);
      const before = JSON.stringify(raw);
      expect(groups(raw)).toEqual(DEFAULTS);
      expect(readPresets(raw)).toMatchObject({ locked: false, active: null });
      const next = moveRune(raw, "soul", "avoid", file);
      expect(groups(next)).toMatchObject({ ...DEFAULTS, soul: "avoid" });
      expect(next!.version).toBe(1);
      expect(JSON.stringify(raw)).toBe(before);
    },
  );

  it.each(junk.concat([undefined as never]))(
    "ratings are %j: everything Neutral, and an edit works",
    (ratings) => {
      const raw = stored("Bow", { name: "Bow", ratings });
      expect(groups(raw)).toEqual({});
      expect(groups(moveRune(raw, "soul", "avoid", file))).toEqual({
        soul: "avoid",
      });
    },
  );

  it("two of one name: the first is used and edited, the second kept", () => {
    const raw = stored(
      "bow",
      preset("Bow", { soul: "avoid" }),
      preset("BOW", { soul: "poor" }),
    );
    expect(readPresets(raw)).toMatchObject({ active: "Bow", names: ["Bow"] });
    const next = moveRune(raw, "soul", "great", file);
    expect(next!.presets.slice(0, 2).map((p) => p.ratings.soul)).toEqual([
      "great",
      "poor",
    ]);
  });

  it("unknown runes, groups and odd values are ignored and kept", () => {
    const ratings = {
      nova: "good",
      soul: "superb",
      bond: null,
      oath: 3,
    } as never;
    const raw = stored("Bow", preset("Bow", ratings));
    expect(groups(raw)).toEqual({ nova: "good" });
    const next = moveRune(raw, "tempest", "avoid", file);
    expect(ratingsOf(next, "Bow")).toEqual({
      nova: "good",
      soul: "superb",
      bond: null,
      oath: 3,
      tempest: "avoid",
    });
  });

  it("__proto__ is only a name", () => {
    const raw = freeze(
      JSON.parse(
        '{"version":1,"active":"Bow","presets":[{"name":"Bow","ratings":{"__proto__":"avoid","constructor":"good"}}]}',
      ),
    );
    const next = moveRune(raw, "soul", "poor", file);
    expect(resolvePreset(next, file).get("__proto__")!.group).toBe("avoid");
    expect(resolvePreset(next, file).get("toString")).toBeUndefined();
    expect(JSON.stringify(next)).toContain('"__proto__":"avoid"');
    expect(({} as Record<string, unknown>).avoid).toBeUndefined();
  });
});

it("a value from a newer app: Default shown, locked, and no edit touches it", () => {
  const raw = freeze({
    version: 2,
    active: "Bow",
    presets: [preset("Bow", { soul: "avoid" })],
    knownRunes: ["a"],
  });
  expect(readPresets(raw)).toEqual({ locked: true, active: null, names: [] });
  expect(groups(raw)).toEqual(DEFAULTS);
  for (const next of [
    selectPreset(raw, "Bow"),
    selectPreset(raw, null),
    createPreset(raw, "X", file),
    renamePreset(raw, "X"),
    deletePreset(raw),
    resetPreset(raw, file),
    moveRune(raw, "soul", "great", file),
    addImported(raw, "X", new Map([["soul", "poor"]])),
    markKnown(raw, ["a", "b"], "b"),
  ])
    expect(next).toBe(raw);
});
