// Fork file (ROADMAP §24, LOCAL_DIVERGENCE row 2).
import { FilterTag, type FilterPreset, type StatFilter } from "./interfaces";
import { ParsedItem, ItemRarity } from "@/parser";

// A magic item searches `rarity: nonunique` unless told otherwise, so rares carrying
// the same mods dilute a magic-vs-magic price. The switch is a "Rarity: Magic" row,
// first in the modifier list and on, because that list is where the owner looks and
// clicks; the top of the UI, where upstream's Magic chip sits, goes unseen (owner,
// 2026-12-16, after comparing both in browser-mode renders). On for every magic item,
// tablets and waystones too, although upstream includes rares there on purpose
// (4eafcdc5b): one click restores that.
//
// Runs on the finished presets, so upstream's code stays as written:
// - Upstream's chip (Base Item preset, magic jewels) becomes the plain `nonunique`
//   request it means when off, which draws no chip. Two controls for one search can
//   disagree: an enabled chip forces magic whatever the row says.
// - Upstream's own row (finalFilterTweaks: pseudo preset, low ilvl, under Hidden) is
//   reused, so no item shows two.
// - Set after enableAllFilters(), so "default all selected" has no say in it.
// createTradeRequest turns the enabled row into `rarity: magic`.
//
// Not for bulk-exchange items (tradeTag): any enabled stat sends a check to the normal
// trade search instead (apiToSatisfySearch), and the exchange has no rarity anyway.
// Expedition Logbook is the one such item that might be magic (unverified).
export function applyMagicRarityRow(item: ParsedItem, presets: FilterPreset[]) {
  if (item.rarity !== ItemRarity.Magic || item.info.tradeTag) return;
  for (const preset of presets) {
    if (preset.filters.rarity?.value === "magic") {
      preset.filters.rarity = { value: "nonunique", disabled: false };
    }

    const idx = preset.stats.findIndex(
      (s) => s.tradeId[0] === "item.rarity_magic",
    );
    const row: StatFilter =
      idx >= 0
        ? preset.stats.splice(idx, 1)[0]
        : {
            tradeId: ["item.rarity_magic"],
            text: "Rarity: Magic",
            statRef: "Rarity: Magic",
            disabled: false,
            tag: FilterTag.Pseudo,
            sources: [],
          };
    row.disabled = false;
    row.hidden = undefined;
    preset.stats.unshift(row);
  }
}
