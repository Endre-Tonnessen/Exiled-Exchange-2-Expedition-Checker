import { parentPort } from "worker_threads";
import * as Comlink from "comlink";
import nodeEndpoint from "comlink/dist/umd/node-adapter";
import * as Bindings from "./wasm-bindings";
import { createEngines } from "./vision-engines";
import { ImageData, FractionRect } from "./utils";
import { detectExpeditionRunes } from "./expedition-runes/RuneDetector";

const engines = createEngines({ initCv: Bindings.initCv });

// Expedition Price Check's OCR (WindowsOcr.ts) is NOT here - it doesn't use the
// OpenCV.js WASM engine this worker thread exists to isolate, so it's called
// directly from link-main.ts instead of round-tripping through this worker for
// no benefit.
const WorkerBody = {
  // Records the folder; OpenCV loads on the first rune detection, so with rune
  // tracking off the worker never pays for it.
  async init(cvDir: string) {
    engines.configure(cvDir);
  },
  // Expedition RUNE detection belongs here, unlike the reward-text OCR above:
  // it uses the OpenCV.js build this worker owns. Running it on the worker
  // thread is also what lets it overlap with the Windows OCR subprocess instead
  // of queueing behind it, so enabling rune tracking cannot slow the existing
  // reward pricing down.
  async detectExpeditionRunes(screenshot: ImageData, rect: FractionRect) {
    try {
      await engines.ensureCv();
    } catch (e) {
      return {
        elapsed: 0,
        rows: [], gildedColumns: [],
        diagnostic: `OpenCV could not be loaded: ${(e instanceof Error ? e.message : String(e)).split("\n")[0]}`,
      };
    }
    return detectExpeditionRunes(screenshot, rect);
  },
};
Comlink.expose(WorkerBody, nodeEndpoint(parentPort!));

export type WorkerAPI = Comlink.Remote<typeof WorkerBody>;
