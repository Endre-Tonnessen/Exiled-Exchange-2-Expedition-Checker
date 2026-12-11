import { describe, expect, it } from "vitest";
import path from "path";
import { loadOpenCv } from "../../src/vision/opencv-loader";

const dir = path.join("x", "opencv");

describe("loadOpenCv", () => {
  it("requires <dir>/opencv.js", async () => {
    let asked = "";
    await loadOpenCv(dir, (p) => {
      asked = p;
      return Promise.resolve({ Mat: class {} });
    });
    expect(asked).toBe(path.join(dir, "opencv.js"));
  });

  it("official shape: self-returning then; resolves on init and leaves no then", async () => {
    // The real 4.12.0 export. Resolving a promise with it directly would never
    // settle (README in main/vendor/opencv), so the loader must strip `then`.
    const mod: any = {};
    mod.then = (cb: any) => {
      cb(mod);
      return mod;
    };
    const p = loadOpenCv(dir, () => mod);
    mod.Mat = class {};
    mod.onRuntimeInitialized();
    const cv = await p;
    expect(cv).toBe(mod);
    expect("then" in cv).toBe(false);
  });

  it("official shape that is already initialised resolves at once", async () => {
    const mod: any = { Mat: class {}, then() {} };
    const cv = await loadOpenCv(dir, () => mod);
    expect(cv).toBe(mod);
    expect("then" in cv).toBe(false);
  });

  it("APT shape: a real Promise resolves as it is", async () => {
    const cv = { Mat: class {} };
    expect(await loadOpenCv(dir, () => Promise.resolve(cv))).toBe(cv);
  });

  it("rejects when require throws", async () => {
    await expect(
      loadOpenCv(dir, () => {
        throw new Error("no such file");
      }),
    ).rejects.toThrow("no such file");
  });

  it("rejects when the runtime aborts", async () => {
    const mod: any = {};
    const p = loadOpenCv(dir, () => mod);
    mod.onAbort("wasm died");
    await expect(p).rejects.toThrow(/wasm died/);
  });

  it("rejects instead of hanging when the runtime never initialises", async () => {
    await expect(loadOpenCv(dir, () => ({}), 20)).rejects.toThrow(/timed out/i);
  });
});
