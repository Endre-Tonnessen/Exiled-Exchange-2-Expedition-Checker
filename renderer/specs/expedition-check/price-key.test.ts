// The path from OCR'd row text to a price: name-first through the recipe table,
// then an exact lookup. Runs against the shipped table, so a scrape that renames
// a reward shows up here.

import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { FlatPriceEntry } from "@/web/background/Prices";
import {
  buildExactPriceIndex,
  lookupPrice,
  priceKeyForRow,
} from "@/web/expedition-check/price-key";
import type { CombinationTable } from "@/web/expedition-check/rune-identity";

const table: CombinationTable = JSON.parse(
  readFileSync(
    resolve(__dirname, "../../public/data/expedition/rune-combinations.json"),
    "utf8",
  ),
);

const entry = (name: string, variant?: string) =>
  ({ name, variant, primaryValue: 1, detailsId: name }) as FlatPriceEntry;

describe("priceKeyForRow with the recipe table", () => {
  test("snaps owner's OCR text to the Saga recipe", () => {
    for (const [raw, key] of [
      ["lx Uhtred’s Saga", "uhtred s saga"],
      ["lx Medved's Saga", "medved s saga"],
      ["lx Vorana’s Saga", "vorana s saga"],
      ["1x Olroth's Saga", "olroth s saga"],
    ]) {
      expect(priceKeyForRow(table, raw)).toEqual({ status: "recipe", key });
    }
  });

  test("a Saga prices from an index that only a Ritual entry fills", () => {
    const saga = entry("Uhtred's Saga");
    expect(
      lookupPrice(
        priceKeyForRow(table, "lx Uhtred's Saga"),
        buildExactPriceIndex([saga]),
      ),
    ).toBe(saga);
  });

  test("one OCR typo still snaps", () => {
    expect(priceKeyForRow(table, "1x Medvcd's Saga")).toEqual({
      status: "recipe",
      key: "medved s saga",
    });
  });

  test("R49: Greater Vision Rune never takes Greater Iron Rune's price", () => {
    const key = priceKeyForRow(table, "1x Greater Vision Rune");
    expect(key).toEqual({ status: "recipe", key: "greater vision rune" });
    expect(
      lookupPrice(key, buildExactPriceIndex([entry("Greater Iron Rune")])),
    ).toBeNull();
  });

  test("R50: a Flux level without data is not replaced by another level", () => {
    const key = priceKeyForRow(table, "1x Thaumaturgic Flux (Level 6)");
    expect(key).toEqual({
      status: "recipe",
      key: "thaumaturgic flux level 6",
    });
    expect(
      lookupPrice(
        key,
        buildExactPriceIndex([entry("Thaumaturgic Flux (Level 16)")]),
      ),
    ).toBeNull();
  });

  test("count lost: the shared name of the 1x and 3x recipes still prices", () => {
    expect(priceKeyForRow(table, "Greater Chaos Orb")).toEqual({
      status: "recipe",
      key: "greater chaos orb",
    });
  });

  // A split by name is a coin flip, not a lost count.
  test("a read one edit from two names is unpriceable", () => {
    const twins: CombinationTable = {
      combinations: ["Foo Orb", "Fob Orb"].map((name) => ({
        name,
        level: 0,
        quantity: 1,
        runes: [],
      })),
    };
    expect(priceKeyForRow(twins, "1x Foc Orb")).toEqual({
      status: "unpriceable",
    });
  });
});

// The 1x Greater Exalted Orb recipe is level 0 and the 3x one level 20, so a
// row matching neither count is split "by level" although both are one item.
describe("priceKeyForRow ambiguous matches", () => {
  test("candidates that share a key get it, whatever splits them", () => {
    for (const raw of [
      "Greater Exalted Orb",
      "'x Greater Exalted Orb",
      "2x Greater Exalted Orb",
    ]) {
      expect(priceKeyForRow(table, raw)).toEqual({
        status: "recipe",
        key: "greater exalted orb",
      });
    }
  });

  test("candidates with different keys stay unpriceable", () => {
    expect(priceKeyForRow(table, "1x Thaumaturgic Flux")).toEqual({
      status: "unpriceable",
    });
  });
});

// OCR damage to "Gem" or the type word gets past the gem rule, and the table
// match must not bring the recipe's level (or lack of one) with it.
describe("priceKeyForRow damaged uncut gems", () => {
  test("the matched type is priced at the row's own level", () => {
    for (const [raw, key] of [
      ["Uncut Skill Gern (Level 6)", "uncut skill gem level 6"],
      ["Uncut Supporl Gem (Level 3)", "uncut support gem level 3"],
      ["Uncut Skill Gern (Level 19)", "uncut skill gem level 19"],
    ]) {
      expect(priceKeyForRow(table, raw)).toEqual({ status: "gem", key });
    }
  });

  test("no level on the row, or two possible types, gives no price", () => {
    for (const raw of [
      "Uncut Skill Gern",
      "Uncut Supporl Gem",
      "1x Uncut Spiil Gem (Level 19)", // two edits from Skill and from Spirit
    ]) {
      expect(priceKeyForRow(table, raw)).toEqual({ status: "unpriceable" });
    }
  });
});

// "Orb" reads as "01b" on 1280-wide captures.
describe("priceKeyForRow digit retry", () => {
  test("a name misread with digits snaps to its recipe", () => {
    for (const [raw, key] of [
      ["lx Divine 01b", "divine orb"],
      ["lx Greater Chaos 01b", "greater chaos orb"],
      ["lx Lesser Jeweller's 01b", "lesser jeweller s orb"],
      ["2x Divine 01b", "divine orb"],
      ["2x 01b of Annulment", "orb of annulment"],
    ]) {
      expect(priceKeyForRow(table, raw)).toEqual({ status: "recipe", key });
    }
  });

  test("the level survives the retry", () => {
    expect(priceKeyForRow(table, "1x Thaumaturgic F1ux (Level 16)")).toEqual({
      status: "recipe",
      key: "thaumaturgic flux level 16",
    });
  });

  test("still no recipe: the unfolded text is looked up", () => {
    expect(priceKeyForRow(table, "1x Brand New 0rb")).toEqual({
      status: "text",
      key: "brand new 0rb",
    });
  });

  test("no table, no retry", () => {
    expect(priceKeyForRow(null, "1x Divine 01b")).toEqual({
      status: "text",
      key: "divine 01b",
    });
  });
});

// The table names gem levels 19 and 20 only (and none for support gems); the
// feed prices every level, so the level on the row is what counts.
describe("priceKeyForRow uncut gems", () => {
  test("a level the table lacks still gets that level's price", () => {
    const key = priceKeyForRow(table, "1x Uncut Support Gem (Level 5)");
    expect(key).toEqual({ status: "gem", key: "uncut support gem level 5" });
    const five = entry("Uncut Support Gem (Level 5)");
    expect(lookupPrice(key, buildExactPriceIndex([five]))).toBe(five);
    expect(
      lookupPrice(
        key,
        buildExactPriceIndex([entry("Uncut Support Gem (Level 4)")]),
      ),
    ).toBeNull();
    expect(priceKeyForRow(table, "1x Uncut Skill Gem (Level 18)")).toEqual({
      status: "gem",
      key: "uncut skill gem level 18",
    });
  });

  test("a level the table names keys the same way", () => {
    expect(priceKeyForRow(table, "1x Uncut Skill Gem (Level 19)")).toEqual({
      status: "gem",
      key: "uncut skill gem level 19",
    });
  });

  test("a gem without a level is unpriceable", () => {
    for (const raw of ["Uncut Skill Gem", "1x Uncut Support Gem"]) {
      expect(priceKeyForRow(table, raw)).toEqual({ status: "unpriceable" });
    }
  });
});

describe("priceKeyForRow text fallback", () => {
  // Also the first price check before the table has arrived, and a failed load.
  test("no table: exact parsed name only", () => {
    const index = buildExactPriceIndex([entry("Uhtred's Saga")]);
    expect(priceKeyForRow(null, "1x Uhtred's Saga")).toEqual({
      status: "text",
      key: "uhtred s saga",
    });
    expect(
      lookupPrice(priceKeyForRow(null, "1x Uhtrcd's Saga"), index),
    ).toBeNull();
  });

  test("text matching no recipe falls back to an exact lookup", () => {
    const key = priceKeyForRow(table, "1x Brand New Orb");
    expect(key).toEqual({ status: "text", key: "brand new orb" });
    const orb = entry("Brand New Orb");
    expect(lookupPrice(key, buildExactPriceIndex([orb]))).toBe(orb);
    expect(
      lookupPrice(key, buildExactPriceIndex([entry("Brand New Orbs")])),
    ).toBeNull();
  });

  test("no table: a gem keeps its level, and needs one", () => {
    expect(priceKeyForRow(null, "Uncut Skill Gem (Level 19)")).toEqual({
      status: "gem",
      key: "uncut skill gem level 19",
    });
    expect(priceKeyForRow(null, "Uncut Skill Gem")).toEqual({
      status: "unpriceable",
    });
  });

  test("a line that is no reward row is unpriceable", () => {
    expect(priceKeyForRow(null, "Runeshape Combinations")).toEqual({
      status: "unpriceable",
    });
  });
});

describe("buildExactPriceIndex and lookupPrice", () => {
  test("a key held by two entries gives no price", () => {
    const index = buildExactPriceIndex([entry("Foo Orb"), entry("Foo Orb")]);
    expect(lookupPrice({ status: "text", key: "foo orb" }, index)).toBeNull();
  });

  test("variant is part of the index key", () => {
    const ring = entry("Double Vision", "Iron Ring");
    const index = buildExactPriceIndex([ring]);
    expect(
      lookupPrice({ status: "text", key: "double vision iron ring" }, index),
    ).toBe(ring);
  });

  test("unpriceable never prices", () => {
    const index = buildExactPriceIndex([entry("Foo Orb")]);
    expect(lookupPrice({ status: "unpriceable" }, index)).toBeNull();
  });
});
