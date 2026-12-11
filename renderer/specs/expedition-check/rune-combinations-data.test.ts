// Guards the shipped recipe table (public/data/expedition/rune-combinations.json).
// The same checks gate scripts/update-rune-combinations.mjs, which refuses to
// write a refresh that fails them - so a bad scrape can't reach the app, and a
// hand edit that breaks the table fails here.

import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  checkCombinations,
  parseRuneshapePage,
} from "../../scripts/update-rune-combinations.mjs";

const table = JSON.parse(
  readFileSync(
    resolve(__dirname, "../../public/data/expedition/rune-combinations.json"),
    "utf8",
  ),
);

describe("shipped rune-combinations.json", () => {
  test("passes the refresh script's checks", () => {
    expect(checkCombinations(table)).toEqual([]);
  });

  // poe2db prints "xN" only for stacks; a single item has no suffix and is 1,
  // not 0. Row text always says "1x ..." for those, so 0 can never match.
  test("no recipe has quantity below 1", () => {
    const bad = table.combinations.filter(
      (c: { quantity: number }) => !(c.quantity >= 1),
    );
    expect(bad).toEqual([]);
  });
});

describe("checkCombinations", () => {
  const ok = {
    source: "https://poe2db.tw/Runeshape_Combinations",
    fetchedUtc: "2026-12-10T00:00:00Z",
    combinations: [{ name: "A", runes: ["earth", "stone"] }],
  };

  test("reports each kind of problem", () => {
    const problems = checkCombinations(
      {
        combinations: [
          { name: "A", runes: ["earth", "stone"] },
          { name: "A", runes: ["earth", "stone"] },
          { name: "B", runes: ["earth", "stone"] }, // shared runes alone are fine
          { name: "", runes: ["earth"] },
          { name: "C", runes: ["earth", "notarune"] },
        ],
      },
      { minCount: 1 },
    );
    const text = problems.join("\n");
    expect(text).toMatch(/source/);
    expect(text).toMatch(/fetchedUtc/);
    expect(text).toMatch(/A: duplicate recipe/);
    expect(text).not.toMatch(/B: duplicate/);
    expect(text).toMatch(/no name/);
    expect(text).toMatch(/2-10 runes/);
    expect(text).toMatch(/notarune/);
    expect(
      checkCombinations(
        { ...ok, combinations: [{ name: "Q", quantity: 0, runes: ["earth", "stone"] }] },
        { minCount: 1 },
      ).join(" "),
    ).toMatch(/Q: quantity 0/);
  });

  test("enforces the minimum count", () => {
    expect(checkCombinations(ok, { minCount: 1 })).toEqual([]);
    expect(checkCombinations(ok, { minCount: 2 })).toEqual([
      "only 1 recipes, expected at least 2",
    ]);
  });
});

describe("parseRuneshapePage", () => {
  // Trimmed from the real page (2026-12-10): one linked reward with a quantity
  // suffix, one linked gem with a level suffix, and one unlinked reward - the
  // shape the earlier scrape silently dropped.
  const rune = (id: string) =>
    `<a href="${id}_Rune"><img src="https://cdn.poe2db.tw/image/Art/2DArt/UIImages/InGame/Expedition/Remnant/RemnantRune${id}.webp" class="size32" /></a>`;
  const card = (nameSpan: string, tier: string, runes: string[]) =>
    `<div class="col"><div class="d-flex border-top rounded"><div class="flex-grow-1 ms-2"><div class="d-flex justify-content-between"><div>${nameSpan} <span class="default small">${tier}</span></div><div>7.29 <a href="Economy_divine"><img class="size32"/></a></div></div><div>${runes.map(rune).join("")}</div><div>Act2</div></div></div></div>`;
  const html =
    `<div id="RuneshapeCombinations" class="tab-pane fade show active">` +
    card(
      `<span><a class="item_currency" href="Arcanists_Etcher"><img height="16" />Arcanist&#39;s Etcher</a>  x6</span>`,
      "Lv30-74",
      ["Tidal", "Adaptive", "Volcanic"],
    ) +
    card(
      `<span><a class="gemitem" href="/us/Animus_Exchange">Animus Exchange</a> (Level 20) </span>`,
      "Lv70+",
      ["Arcane", "Prismatic"],
    ) +
    card(`<span>5x Random Currency</span>`, "Lv70+", ["Adaptive", "Opulent"]) +
    `</div><div id="Alloys" class="tab-pane fade">` +
    card(`<span>Ignored</span>`, "Lv1", ["Earth", "Stone"]) +
    `</div>`;

  test("reads name, level, quantity, tier and ordered runes from the main tab only", () => {
    expect(parseRuneshapePage(html)).toEqual([
      {
        name: "Arcanist's Etcher",
        level: 0,
        quantity: 6,
        tier: "Lv30-74",
        runes: ["tidal", "adaptive", "volcanic"],
      },
      {
        name: "Animus Exchange",
        level: 20,
        quantity: 1,
        tier: "Lv70+",
        runes: ["arcane", "prismatic"],
      },
      {
        name: "5x Random Currency",
        level: 0,
        quantity: 1,
        tier: "Lv70+",
        runes: ["adaptive", "opulent"],
      },
    ]);
  });
});
