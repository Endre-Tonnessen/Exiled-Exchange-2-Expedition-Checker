import { describe, it, expect } from "vitest";
import { migrateRewardNames, rowsWidth, type RewardNames } from "@/web/expedition-check/reward-names";
import type { ExpeditionRowData } from "@/web/expedition-check/rune-display";
import type { ResolvedRune } from "@/web/expedition-check/rune-value";

const rune = (
  index: number,
  runeId: string,
  rating: ResolvedRune["rating"],
  carriesForward: boolean,
): ResolvedRune => ({ index, runeId, rating, why: null, carriesForward, tier: "none" });

const row = (priceText: string, runes: ResolvedRune[] = [], displayName = "rune of wisdom"): ExpeditionRowData => ({
  quantity: 1,
  displayName,
  priceText,
  runes,
});

describe("migrateRewardNames", () => {
  it("a widget saved before the setting existed gets hidden names, whatever uncapNameWidth held", () => {
    const config: { rewardNames?: RewardNames; uncapNameWidth?: boolean } = { uncapNameWidth: true };
    migrateRewardNames(config);
    expect(config.rewardNames).toBe("hidden");
    expect("uncapNameWidth" in config).toBe(false);
  });

  it("leaves a chosen value alone", () => {
    const config: { rewardNames?: RewardNames } = { rewardNames: "full" };
    migrateRewardNames(config);
    expect(config.rewardNames).toBe("full");
  });
});

describe("rowsWidth", () => {
  it("with no rows yet, keeps the old default width so the idle and empty messages don't squeeze", () => {
    expect(rowsWidth([], "hidden", null)).toBe("26ch");
    expect(rowsWidth([], "full", "all")).toBe("26ch");
  });

  it("short keeps the old fixed compact width", () => {
    expect(rowsWidth([row("51 exalted")], "short", null)).toBe("16rem");
  });

  it("full keeps the old formula: name + price, floor 20, + 6", () => {
    // "1x rune of wisdom" (17) + "51 exalted" (10) = 27
    expect(rowsWidth([row("51 exalted")], "full", null)).toBe("33ch");
  });

  it("hidden sizes to the price alone", () => {
    expect(rowsWidth([row("51 exalted")], "hidden", null)).toBe("13ch");
  });

  it("hidden with only a '?' row still has a minimum width", () => {
    expect(rowsWidth([row("?")], "hidden", null)).toBe("7ch");
  });

  it("hidden counts the inline rune markers on the price line", () => {
    const r = row("51 exalted", [rune(0, "opulent", "great", true)]);
    // 10 + "★opulent" (8) + 1 gap = 19
    expect(rowsWidth([r], "hidden", "summary")).toBe("22ch");
  });

  it("markers are not counted when runes are off", () => {
    const r = row("51 exalted", [rune(0, "opulent", "great", true)]);
    expect(rowsWidth([r], "hidden", null)).toBe("13ch");
  });

  it("hidden with the full rune list: a list wider than the price wins", () => {
    const runes = ["arcane", "bloodletting", "celestial", "momentum"].map((id, i) =>
      rune(i, id, "unrated", false),
    );
    // (6+2 + 12+2 + 9+2 + 8+2) = 43, * 0.75 = 32.25 -> 33
    expect(rowsWidth([row("2 ex", runes)], "hidden", "all")).toBe("36ch");
  });
});
