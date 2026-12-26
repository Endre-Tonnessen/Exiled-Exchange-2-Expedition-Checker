import { describe, expect, it } from "vitest";
import * as path from "path";
import { bridgeReply, resolveOcrScriptPath } from "../../src/vision/WindowsOcr";

// path.join normalises separators for the host, so build expectations the same way.
const script = "windows-ocr-recognize.ps1";

describe("bridgeReply", () => {
  it("passes the script's JSON on, also when the script reports a failure", () => {
    expect(bridgeReply('{"ok":true}\r\n', "", null)).toBe('{"ok":true}\r\n');
    expect(bridgeReply('{"ok":false}', "", new Error("exit 1"))).toBe('{"ok":false}');
  });

  it("a missing script gives PowerShell's reason, not its banner", () => {
    const banner = "Windows PowerShell\r\nCopyright (C) Microsoft Corporation. All rights reserved.\r\n";
    const reason = "The argument 'x.ps1' to the -File parameter does not exist.";
    expect(() => bridgeReply(banner, reason, new Error("exit 1"))).toThrow(reason);
  });

  it("no output at all gives the process error", () => {
    expect(() => bridgeReply("", "", new Error("timed out"))).toThrow("timed out");
  });
});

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
