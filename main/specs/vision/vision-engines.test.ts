import { describe, expect, it, vi } from "vitest";
import { createEngines } from "../../src/vision/vision-engines";

describe("createEngines", () => {
  it("loads nothing after configure", () => {
    const initCv = vi.fn(async () => {});
    createEngines({ initCv }).configure("/cv");
    expect(initCv).not.toHaveBeenCalled();
  });

  it("loads OpenCV once, from the configured folder, however often it is asked", async () => {
    const initCv = vi.fn(async () => {});
    const engines = createEngines({ initCv });
    engines.configure("/cv");
    await Promise.all([engines.ensureCv(), engines.ensureCv()]);
    await engines.ensureCv();
    expect(initCv).toHaveBeenCalledTimes(1);
    expect(initCv).toHaveBeenCalledWith("/cv");
  });

  it("remembers a failure: tried once, rejects every time", async () => {
    const initCv = vi.fn(async () => {
      throw new Error("boom");
    });
    const engines = createEngines({ initCv });
    engines.configure("/cv");
    await expect(engines.ensureCv()).rejects.toThrow("boom");
    await expect(engines.ensureCv()).rejects.toThrow("boom");
    expect(initCv).toHaveBeenCalledTimes(1);
  });
});
