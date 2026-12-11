import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { resolveOpenCvDir } from "../../src/vision/opencv-path";

describe("resolveOpenCvDir", () => {
  it("unpackaged: main/vendor/opencv, next to main/dist, with opencv.js and its LICENSE", () => {
    const mainDist = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "../../dist",
    );
    const dir = resolveOpenCvDir({
      isPackaged: false,
      resourcesPath: "ignored",
      mainDir: mainDist,
    });
    expect(dir).toBe(path.resolve(mainDist, "../vendor/opencv"));
    expect(fs.existsSync(path.join(dir, "opencv.js"))).toBe(true);
    expect(fs.existsSync(path.join(dir, "LICENSE"))).toBe(true);
  });

  it("packaged: <resources>/opencv, never apt-data", () => {
    const resources = path.join("c:", "Program Files", "App", "resources");
    const dir = resolveOpenCvDir({
      isPackaged: true,
      resourcesPath: resources,
      mainDir: path.join(resources, "app.asar"),
    });
    expect(dir).toBe(path.join(resources, "opencv"));
    expect(dir).not.toContain("apt-data");
  });
});
