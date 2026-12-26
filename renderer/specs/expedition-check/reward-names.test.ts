import { describe, it, expect } from "vitest";
import { migrateRewardNames, type RewardNames } from "@/web/expedition-check/reward-names";

describe("migrateRewardNames", () => {
  const migrated = (config: { rewardNames?: string; uncapNameWidth?: boolean }) => {
    migrateRewardNames(config as { rewardNames?: RewardNames; uncapNameWidth?: boolean });
    return config;
  };

  it("a widget saved before the setting existed gets hidden names, whatever uncapNameWidth held", () => {
    const config = migrated({ uncapNameWidth: true });
    expect(config.rewardNames).toBe("hidden");
    expect("uncapNameWidth" in config).toBe(false);
  });

  it("the old 'short' and 'full' both become 'shown'", () => {
    expect(migrated({ rewardNames: "short" }).rewardNames).toBe("shown");
    expect(migrated({ rewardNames: "full" }).rewardNames).toBe("shown");
  });

  it("leaves a chosen value alone", () => {
    expect(migrated({ rewardNames: "shown" }).rewardNames).toBe("shown");
    expect(migrated({ rewardNames: "hidden" }).rewardNames).toBe("hidden");
  });
});
