import type { ImageData } from "./utils";
import { loadOpenCv } from "./opencv-loader";

// Live binding: assigned by initCv(), read by utils.ts, rune-vision.ts and
// RuneDetector.ts. Tesseract is gone with Heist gem OCR (LOCAL_DIVERGENCE.md).
export let cv: any;

export async function initCv(cvDir: string) {
  if (process.platform !== "win32") {
    // so far only tested on Windows with BGRA images
    throw new Error("Unsupported platform");
  }
  // Not `await import("file://...")` + `await cvPromise`: the official build's
  // export is a thenable that never settles. See opencv-loader.ts.
  cv = await loadOpenCv(cvDir);
}

export function cvMatFromImage(img: ImageData) {
  const mat = new cv.Mat(img.height, img.width, cv.CV_8UC4);
  mat.data.set(img.data);
  return mat;
}
