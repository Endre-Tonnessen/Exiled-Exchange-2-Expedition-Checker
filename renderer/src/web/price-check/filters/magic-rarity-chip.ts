// Fork file (ROADMAP §24, LOCAL_DIVERGENCE row 2).
import type { ItemFilters } from "./interfaces";
import { ParsedItem, ItemRarity } from "@/parser";

// A magic item searches `rarity: nonunique` unless the rarity filter is set to
// "magic", so rares carrying the same mods dilute a magic-vs-magic price.
// Upstream sets the clickable "Magic" chip (FiltersBlock.vue) only on the exact
// preset and not for consumables (tablets, waystones) or magic-only categories
// (flasks, charms). Any magic item gets it here, off, so narrowing to magic is
// one click wherever the owner wants it. Runs after upstream's rarity chain and
// leaves a chip upstream already set alone (magic jewels: on).
export function applyMagicRarityChip(item: ParsedItem, filters: ItemFilters) {
  if (item.rarity !== ItemRarity.Magic || filters.rarity?.value === "magic") {
    return;
  }
  filters.rarity = { value: "magic", disabled: true };
}
