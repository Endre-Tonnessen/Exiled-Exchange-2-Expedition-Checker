// Fork test (ROADMAP §24, LOCAL_DIVERGENCE row 2): every magic item gets a
// "Rarity: Magic" row, first and on, on every preset, and no Magic chip.
import { init } from "@/assets/data";
import { ItemCategory } from "@/parser";
import { ItemRarity, ParsedItem } from "@/parser/ParsedItem";
import { createPresets } from "@/web/price-check/filters/create-presets";
import type { FilterPreset } from "@/web/price-check/filters/interfaces";
import { applyMagicRarityRow } from "@/web/price-check/filters/magic-rarity-row";
import { apiToSatisfySearch } from "@/web/price-check/trade/common";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";
import {
  createTestCreateOptions,
  createTestItem,
  makeCalcStat,
} from "@specs/helper";
import { setupTests } from "@specs/vitest.setup";
import { beforeAll, describe, expect, it } from "vitest";

beforeAll(async () => {
  setupTests();
  await init("en");
});

function item(
  rarity: ItemRarity,
  category: ItemCategory,
  extra: Partial<ParsedItem> = {},
): ParsedItem {
  const base = createTestItem();
  return {
    ...base,
    rarity,
    category,
    itemLevel: 82,
    ...extra,
    info: { ...base.info, craftable: { category } },
  };
}

function presetsFor(it: ParsedItem, defaultAllSelected = false) {
  return createPresets(it, { ...createTestCreateOptions(), defaultAllSelected })
    .presets;
}

const rows = (p: FilterPreset) =>
  p.stats.filter((s) => s.tradeId[0] === "item.rarity_magic");

function expectRowOnTop(p: FilterPreset) {
  expect(rows(p)).toHaveLength(1);
  expect(p.stats[0].tradeId[0]).toBe("item.rarity_magic");
  expect(p.stats[0].disabled).toBe(false);
  expect(p.stats[0].hidden).toBeUndefined();
  // no Magic chip: FiltersBlock draws one only for "magic"
  expect(p.filters.rarity?.value).not.toBe("magic");
}

const castSpeed = () => [makeCalcStat("#% increased Cast Speed", 25)];

describe("a magic item gets the row, first and on, on every preset", () => {
  it.each([
    ["wand", () => item(ItemRarity.Magic, ItemCategory.Wand)],
    [
      "wand with a mod",
      () =>
        item(ItemRarity.Magic, ItemCategory.Wand, { statsByType: castSpeed() }),
    ],
    // upstream's own low-ilvl row exists here (finalFilterTweaks): reused, not doubled
    [
      "low-ilvl wand",
      () => item(ItemRarity.Magic, ItemCategory.Wand, { itemLevel: 40 }),
    ],
    ["jewel", () => item(ItemRarity.Magic, ItemCategory.Jewel)],
    ["tablet", () => item(ItemRarity.Magic, ItemCategory.Tablet)],
    ["waystone", () => item(ItemRarity.Magic, ItemCategory.Map)],
    ["flask", () => item(ItemRarity.Magic, ItemCategory.Flask)],
    ["charm", () => item(ItemRarity.Magic, ItemCategory.Charm)],
    [
      "corrupted wand",
      () =>
        item(ItemRarity.Magic, ItemCategory.Wand, {
          isCorrupted: { twice: false },
        }),
    ],
    [
      "unidentified wand",
      () => item(ItemRarity.Magic, ItemCategory.Wand, { isUnidentified: true }),
    ],
  ])("%s", (_, make) => {
    const presets = presetsFor(make());
    expect(presets.length).toBeGreaterThan(0);
    presets.forEach(expectRowOnTop);
  });

  it("on both Pseudo and Base Item, and upstream's Base Item chip becomes nonunique", () => {
    const it = item(ItemRarity.Magic, ItemCategory.Wand, { isFractured: true });
    const presets = presetsFor(it);
    expect(presets.map((p) => p.id)).toEqual([
      "filters.preset_pseudo",
      "filters.preset_base_item",
    ]);
    presets.forEach(expectRowOnTop);
    expect(presets[1].filters.rarity).toEqual({
      value: "nonunique",
      disabled: false,
    });
  });

  it("a magic jewel: upstream's chip (on) becomes nonunique, the row carries magic", () => {
    const [p] = presetsFor(item(ItemRarity.Magic, ItemCategory.Jewel));
    expect(p.filters.rarity).toEqual({ value: "nonunique", disabled: false });
    expect(p.stats[0].disabled).toBe(false);
  });
});

describe.each([false, true])("defaultAllSelected: %s", (defaultAllSelected) => {
  it("the row is on either way; other rows are upstream's", () => {
    const it = item(ItemRarity.Magic, ItemCategory.Wand, {
      statsByType: castSpeed(),
    });
    const [p] = presetsFor(it, defaultAllSelected);
    expectRowOnTop(p);
    const others = p.stats.slice(1).filter((s) => !s.hidden);
    expect(others.length).toBeGreaterThan(0);
    if (defaultAllSelected) {
      expect(others.every((s) => !s.disabled)).toBe(true);
    }
  });
});

it("leaves an unset rarity filter unset (createFilters returned early)", () => {
  const it = item(ItemRarity.Magic, ItemCategory.Wand);
  const preset: FilterPreset = {
    id: "filters.preset_exact",
    filters: { ...presetsFor(it)[0].filters, rarity: undefined },
    stats: [],
  };
  applyMagicRarityRow(it, [preset]);
  expect(preset.filters.rarity).toBeUndefined();
  expectRowOnTop(preset);
});

it("a magic bulk-exchange item (tradeTag) gets no row and stays on bulk", () => {
  // e.g. Expedition Logbook, the one tradeTag item in the data that might be magic
  const base = item(ItemRarity.Magic, ItemCategory.Currency);
  const it = {
    ...base,
    info: { ...base.info, tradeTag: "expedition-logbook" },
  };
  for (const p of presetsFor(it)) {
    expect(rows(p)).toHaveLength(0);
    expect(apiToSatisfySearch(it, p.stats, p.filters)).toBe("bulk");
  }
});

describe("other rarities get no row", () => {
  it.each([
    ["rare", ItemRarity.Rare],
    ["normal", ItemRarity.Normal],
    ["unique", ItemRarity.Unique],
  ])("%s", (_, rarity) => {
    for (const p of presetsFor(item(rarity, ItemCategory.Wand))) {
      expect(rows(p)).toHaveLength(0);
    }
  });

  it("a normal item keeps upstream's normal chip", () => {
    const [p] = presetsFor(item(ItemRarity.Normal, ItemCategory.Wand));
    expect(p.filters.rarity).toEqual({ value: "normal", disabled: false });
  });
});

it("the trade search follows the row", () => {
  const it = item(ItemRarity.Magic, ItemCategory.Wand, { isFractured: true });
  for (const p of presetsFor(it)) {
    const rarityOption = () =>
      createTradeRequest(p.filters, p.stats, it).query.filters.type_filters
        ?.filters?.rarity?.option;
    expect(rarityOption()).toBe("magic");
    p.stats[0].disabled = true;
    expect(rarityOption()).toBe("nonunique");
  }
});
