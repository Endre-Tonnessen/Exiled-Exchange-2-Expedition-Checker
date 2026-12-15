// Regenerates the README's quest tracker images from the dev-only showcase page
// (renderer/showcase.html, the "showcase" dev scenario). Run from renderer/:
//   npm run readme-images
// Starts its own Vite on 127.0.0.1:5199, screenshots each view with Edge headless into
// docs/reference-images/, and always stops that Vite again.
//
// Edge, not Firefox: Firefox's --screenshot fires at the load event, before the page has
// fetched the quest data, and measured a blank panel (2026-12-09). Chromium's
// --virtual-time-budget waits for the async render. Each view's DOM is dumped first and
// must carry body[data-ready="1"] and no error, so a broken page fails instead of
// producing a plausible-looking empty image.
// Origin: written for this fork (README revamp plan, Task 3).
import { spawn, execFile } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RENDERER = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(RENDERER, "..", "docs", "reference-images");
const PORT = 5199;
const BASE = `http://127.0.0.1:${PORT}/showcase.html`;
// The window is the image: 400 wide = the 23rem panel plus the page's 1rem padding on each
// side. Width and height are CSS pixels; SCALE (Edge's device scale factor) zooms out so the
// README shows more rows without much scrolling (owner, 2026-12-15), and the PNGs come out
// SCALE times the window: 340x466. HEIGHT fits the whole panel, whose body is capped at 454px
// (60% of the widget's 70vh on a 1080 screen), so each image ends at the panel's own bottom
// edge, as in game, instead of a window cut through a line of text (shorter cuts, tried
// 2026-12-15, never fell between lines in both images at once).
// One screen since DESIGN_UI (the Buffs and Guide views are gone); `view` only names it.
const SCALE = 0.85;
const HEIGHT = 548;
const VIEWS = [
  {
    view: "screen",
    scenario: "showcase",
    file: "QuestTrackerMissed.png",
    width: 400,
    height: HEIGHT,
  },
  {
    view: "screen",
    scenario: "showcase-clean",
    file: "QuestTrackerClean.png",
    width: 400,
    height: HEIGHT,
  },
];
const EDGE = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
].find((p) => existsSync(p));

/** "taken": any server answers on the port (a 404 too); "ready": the showcase page loads. */
async function probe() {
  try {
    return (await fetch(BASE)).ok ? "ready" : "taken";
  } catch {
    return "free";
  }
}

function edge(args, timeoutMs = 60_000) {
  return new Promise((ok, fail) => {
    execFile(
      EDGE,
      ["--headless", "--disable-gpu", "--hide-scrollbars", ...args],
      { timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024 },
      (err, stdout) => (err ? fail(err) : ok(stdout)),
    );
  });
}

async function main() {
  if (!EDGE) throw new Error("Microsoft Edge not found in Program Files");
  if ((await probe()) !== "free")
    throw new Error(`something already answers on port ${PORT}; stop it first`);

  // Vite's errors go to the terminal, so "exited before answering" comes with its cause.
  const vite = spawn(
    process.execPath,
    [
      join(RENDERER, "node_modules", "vite", "bin", "vite.js"),
      "--host",
      "127.0.0.1",
      "--port",
      String(PORT),
      "--strictPort",
    ],
    { cwd: RENDERER, stdio: ["ignore", "ignore", "inherit"] },
  );
  let spawnError = null;
  vite.on("error", (e) => (spawnError = e));
  const profile = mkdtempSync(join(tmpdir(), "ee2-readme-images-"));
  try {
    const deadline = Date.now() + 30_000;
    while ((await probe()) !== "ready") {
      if (spawnError)
        throw new Error(`vite did not start: ${spawnError.message}`);
      if (vite.exitCode !== null)
        throw new Error("vite exited before answering");
      if (Date.now() > deadline)
        throw new Error("vite did not answer within 30 s");
      await new Promise((r) => setTimeout(r, 500));
    }
    for (const v of VIEWS) {
      const url = `${BASE}?view=${v.view}&scenario=${v.scenario}`;
      const common = [
        `--user-data-dir=${profile}`,
        "--virtual-time-budget=10000",
        `--window-size=${v.width},${v.height}`,
        `--force-device-scale-factor=${SCALE}`,
      ];
      const dom = await edge([...common, "--dump-dom", url]);
      if (!dom.includes('data-ready="1"'))
        throw new Error(`${v.view}: page never became ready`);
      if (dom.includes('class="p-3 text-red-400"'))
        throw new Error(`${v.view}: the page shows a load error`);
      const out = join(OUT, v.file);
      await edge([...common, `--screenshot=${out}`, url]);
      if (!existsSync(out)) throw new Error(`${v.view}: no screenshot written`);
      console.log(`wrote ${out}`);
    }
  } finally {
    // vite runs node children; on Windows only taskkill /T takes the whole tree down.
    if (vite.pid === undefined) {
      // spawn failed: nothing to stop
    } else if (process.platform === "win32")
      await new Promise((r) =>
        execFile("taskkill", ["/pid", String(vite.pid), "/T", "/F"], () => r()),
      );
    else vite.kill();
    // A timed-out Edge can leave children holding the profile; never let cleanup replace
    // the error that got us here.
    try {
      rmSync(profile, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 200,
      });
    } catch (e) {
      console.warn(`readme-images: could not remove ${profile}: ${e.message}`);
    }
  }
}

main().catch((e) => {
  console.error(`readme-images: ${e.message}`);
  process.exit(1);
});
