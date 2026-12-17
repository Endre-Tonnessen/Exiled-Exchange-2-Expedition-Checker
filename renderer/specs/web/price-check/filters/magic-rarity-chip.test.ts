// Fork test (ROADMAP §24, LOCAL_DIVERGENCE row 2): every magic item shows the
// "Magic" rarity chip on both presets: off by default, unless upstream's exact
// preset turned it on.
import { ItemCategory } from "@/parser";
import { ItemRarity, ParsedItem } from "@/parser/ParsedItem";
import { createFilters } from "@/web/price-check/filters/create-item-filters";
import { createTradeRequest } from "@/web/price-check/trade/pathofexile-trade";
import { createTestCreateOptions, createTestItem } from "@specs/helper";
import { describe, expect, it } from "vitest";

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

function filtersFor(it: ParsedItem, exact: boolean) {
  return createFilters(it, { ...createTestCreateOptions(), exact });
}

describe.each([false, true])("exact preset: %s", (exact) => {
  // Since upstream v1.0.102 ("show base item more") the exact preset turns the
  // chip on for craftable magic gear (not consumables or magic-only items); the
  // fork leaves a chip upstream set alone.
  it.each([
    ["wand", item(ItemRarity.Magic, ItemCategory.Wand), true],
    [
      "low-ilvl wand",
      item(ItemRarity.Magic, ItemCategory.Wand, { itemLevel: 40 }),
      true,
    ],
    ["tablet", item(ItemRarity.Magic, ItemCategory.Tablet), false],
    ["waystone", item(ItemRarity.Magic, ItemCategory.Map), false],
    ["flask", item(ItemRarity.Magic, ItemCategory.Flask), false],
    ["charm", item(ItemRarity.Magic, ItemCategory.Charm), false],
    [
      "corrupted wand",
      item(ItemRarity.Magic, ItemCategory.Wand, {
        isCorrupted: { twice: false },
      }),
      true,
    ],
  ])("a magic %s gets the chip", (_, it, onWhenExact) => {
    expect(filtersFor(it, exact).rarity).toEqual({
      value: "magic",
      disabled: !(exact && onWhenExact),
    });
  });

  it("a magic jewel keeps upstream's chip, on", () => {
    const it = item(ItemRarity.Magic, ItemCategory.Jewel);
    expect(filtersFor(it, exact).rarity).toEqual({
      value: "magic",
      disabled: false,
    });
  });

  it("a rare item keeps nonunique", () => {
    const it = item(ItemRarity.Rare, ItemCategory.Wand);
    expect(filtersFor(it, exact).rarity).toEqual({
      value: "nonunique",
      disabled: false,
    });
  });
});

it("a normal item keeps upstream's normal chip on the exact preset", () => {
  const it = item(ItemRarity.Normal, ItemCategory.Wand);
  expect(filtersFor(it, true).rarity).toEqual({
    value: "normal",
    disabled: false,
  });
});

it("the trade search follows the chip", () => {
  const it = item(ItemRarity.Magic, ItemCategory.Wand);
  const filters = filtersFor(it, false);
  const rarityOption = () =>
    createTradeRequest(filters, [], it).query.filters.type_filters?.filters
      ?.rarity?.option;

  expect(rarityOption()).toBe("nonunique");
  filters.rarity!.disabled = false;
  expect(rarityOption()).toBe("magic");
});
