// Fork-only electron-builder beforePack hook (electron-builder.fork.yml).
//
// Deletes the renderer's source maps before packing. They only map minified
// code back to source for debugging (5.4 MB on 2026-12-11) and nothing in the
// packaged app reads them. A "!**/*.map" pattern in the fork config's `files`
// was tried first and did not work: the maps come in through upstream's
// `from: ../renderer/dist` file set, which top-level patterns don't reach, and
// changing that set means editing upstream's electron-builder.yml.
// renderer/dist is build output, so deleting from it loses nothing; a dev
// build regenerates the maps.
const fs = require("node:fs");
const path = require("node:path");

exports.default = async function beforePack() {
  const dir = path.join(__dirname, "..", "..", "renderer", "dist");
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { recursive: true })) {
    if (entry.endsWith(".map")) fs.rmSync(path.join(dir, entry));
  }
};
