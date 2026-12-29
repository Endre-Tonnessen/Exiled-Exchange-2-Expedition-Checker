// What an update of the app may do to presets already made: nothing. The owner changes the
// shipped Default and GGG changes the runes; a player's preset, and any export of it, must
// read the same afterwards. One test per row of "What happens when things change" in the design.
import { describe, expect, it } from "vitest";
import {
  addImported,
  createPreset,
  markKnown,
  moveRune,
  newRunes,
  resolvePreset,
  selectPreset,
} from "@/web/expedition-check/rune-presets";
import { RUNE_GROUPS, toGroup } from "@/web/expedition-check/rune-groups";
import type { RuneRatingsFile } from "@/web/expedition-check/rune-value";

const before: RuneRatingsFile = {
  runes: [
    { id: "opulent", group: "great" },
    { id: "oath", group: "risky" },
    { id: "soul", group: "good" },
    { id: "toxic", group: "poor" },
  ],
};
const groups = (raw: unknown, file: RuneRatingsFile) =>
  Object.fromEntries(
    [...resolvePreset(raw, file)]
      .filter(([, v]) => v.group !== "neutral") // the same as not listed
      .map(([id, v]) => [id, v.group]),
  );
/** Through the settings file, as between two versions of the app. */
const restart = <T>(raw: T): T => JSON.parse(JSON.stringify(raw));

const made = {
  "by dragging one rune": moveRune(undefined, "tempest", "avoid", before),
  "by New": createPreset(undefined, "Bow", before),
  "by New from another preset": createPreset(
    moveRune(undefined, "oath", "neutral", before),
    "Copy",
    before,
  ),
  "by Import": addImported(
    undefined,
    "Bow",
    new Map([
      ["oath", "good"],
      ["soul", "neutral"],
    ]),
  ),
};

describe.each(Object.entries(made))("a preset made %s", (_, raw) => {
  const was = groups(raw, before);

  it.each(RUNE_GROUPS)(
    "stays the same when Default puts every rune in %s",
    (group) => {
      const ids = [
        "opulent",
        "oath",
        "soul",
        "toxic",
        "tempest",
        "bond",
        "ward",
      ];
      expect(
        groups(restart(raw), { runes: ids.map((id) => ({ id, group })) }),
      ).toEqual(was);
    },
  );

  it("stays the same when Default is empty or didn't load", () => {
    expect(groups(restart(raw), { runes: [] })).toEqual(was);
  });

  it("is not changed by moving another rune after the update", () => {
    const after: RuneRatingsFile = {
      runes: before.runes.map((r) => ({ ...r, group: "avoid" })),
    };
    expect(
      groups(moveRune(restart(raw), "ward", "good", after), after),
    ).toEqual({ ...was, ward: "good" });
  });
});

it("whoever uses Default gets the new ratings", () => {
  const onDefault = selectPreset(made["by New"], null);
  expect(groups(onDefault, { runes: [{ id: "soul", group: "poor" }] })).toEqual(
    { soul: "poor" },
  );
});

describe("runes come and go", () => {
  const raw = moveRune(undefined, "tempest", "avoid", before);

  it("an added rune is Neutral in a preset, also when Default rates it", () => {
    const after = {
      runes: [...before.runes, { id: "nova", group: "great" as const }],
    };
    expect(groups(raw, after).nova).toBeUndefined();
  });

  it("a removed rune's choice outlives edits, and applies when the rune returns", () => {
    const without = { runes: before.runes.filter((r) => r.id !== "soul") };
    const edited = moveRune(restart(raw), "bond", "good", without);
    expect(groups(edited, before).soul).toBe("good");
  });
});

describe("a renamed rune", () => {
  const raw = moveRune(undefined, "tempest", "avoid", before);
  const after: RuneRatingsFile = { ...before, renamed: { tempest: "storm" } };

  it("keeps its choice under the new id", () => {
    expect(groups(raw, after)).toMatchObject({ storm: "avoid" });
    expect(groups(raw, after).tempest).toBeUndefined();
  });

  it("the new id wins when both are stored, in either order", () => {
    for (const ratings of [
      { tempest: "avoid", storm: "good" },
      { storm: "good", tempest: "avoid" },
    ])
      expect(
        groups(
          { version: 1, active: "X", presets: [{ name: "X", ratings }] },
          after,
        ),
      ).toEqual({ storm: "good" });
  });

  it("a move removes the old entry, so the old choice can't come back", () => {
    const neutral = moveRune(
      moveRune(raw, "storm", "good", after),
      "storm",
      "neutral",
      after,
    );
    expect(groups(neutral, after).storm).toBeUndefined();
    expect(JSON.stringify(neutral)).not.toContain("tempest");
    expect(
      groups(moveRune(raw, "storm", "neutral", after), after).storm,
    ).toBeUndefined();
  });
});

it("a renamed group is read under its new name", () => {
  expect(toGroup("superb", { superb: "great" })).toBe("great");
  expect(toGroup("superb")).toBeNull();
  for (const odd of [null, undefined, 3, {}, "toString", "__proto__"])
    expect(toGroup(odd)).toBeNull();
});

describe('the "new" tag', () => {
  const now = ["bond", "soul", "tempest"];
  const known = markKnown(undefined, now);

  it("nobody starts with tags; later only runes that were added have one", () => {
    expect(newRunes(undefined, now, before)).toEqual([]);
    expect(newRunes(known, now, before)).toEqual([]);
    expect(newRunes(restart(known), [...now, "nova"], before)).toEqual([
      "nova",
    ]);
  });

  it("goes when the rune was seen, and only that one's", () => {
    const later = [...now, "nova", "ember"];
    expect(newRunes(markKnown(known, later, "nova"), later, before)).toEqual([
      "ember",
    ]);
  });

  it("a rune already seen isn't stored twice, and a newer app's value has no tags", () => {
    expect(markKnown(known, now, "soul")).toBe(known);
    expect(newRunes({ version: 2, knownRunes: ["bond"] }, now, before)).toEqual(
      [],
    );
  });

  it("a renamed or returning rune isn't new", () => {
    const after = { ...before, renamed: { tempest: "storm" } };
    expect(newRunes(known, ["bond", "soul", "storm"], after)).toEqual([]);
    const without = markKnown(known, ["bond", "soul"], "bond");
    expect(newRunes(without, now, before)).toEqual([]);
  });

  it("opening the tab again changes nothing", () => {
    expect(markKnown(known, [...now, "nova"])).toBe(known);
  });

  it("a failed load stores no list, so it can't make every rune new", () => {
    const raw = { version: 1, active: null, presets: [] };
    expect(markKnown(raw, [])).toBe(raw);
  });

  it.each([[[]], ["x"], [null], [[1, 2]]])(
    "a damaged list %j counts as none",
    (knownRunes) => {
      const raw = { version: 1, active: null, presets: [], knownRunes };
      expect(newRunes(raw, now, before)).toEqual([]);
      expect(markKnown(raw, now)!.knownRunes).toEqual(now);
    },
  );

  it("doesn't touch the presets", () => {
    expect(markKnown(made["by New"], now)).toMatchObject(made["by New"]!);
  });
});
