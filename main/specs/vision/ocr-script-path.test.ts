import { describe, expect, it } from "vitest";
import * as path from "path";
import { resolveOcrScriptPath } from "../../src/vision/WindowsOcr";

// path.join normalises separators for the host, so build expectations the same way.
const script = "windows-ocr-recognize.ps1";

describe("resolveOcrScriptPath", () => {
  it("leaves a dev path alone", () => {
    const dir = path.join("w:", "repo", "main", "dist");
    expect(resolveOcrScriptPath(dir)).toBe(path.join(dir, script));
  });

  it("maps a packaged path onto app.asar.unpacked", () => {
    const dir = path.join("c:", "Program Files", "Exiled Exchange 2", "resources", "app.asar");
    expect(resolveOcrScriptPath(dir)).toBe(
      path.join("c:", "Program Files", "Exiled Exchange 2", "resources", "app.asar.unpacked", script),
    );
  });

  it("maps a packaged path with a subfolder and forward slashes", () => {
    expect(resolveOcrScriptPath("C:/x/resources/app.asar/dist")).toBe(
      path.join("C:/x/resources/app.asar.unpacked/dist", script),
    );
  });

  it("does not touch a folder that merely contains app.asar in its name", () => {
    const dir = path.join("c:", "my-app.asar-stuff", "app.asar.bak", "dist");
    expect(resolveOcrScriptPath(dir)).toBe(path.join(dir, script));
  });

  it("does not double-map an already unpacked path", () => {
    const dir = path.join("c:", "r", "app.asar.unpacked");
    expect(resolveOcrScriptPath(dir)).toBe(path.join(dir, script));
  });
});
