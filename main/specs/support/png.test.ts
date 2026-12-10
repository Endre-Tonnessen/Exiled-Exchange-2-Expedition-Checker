import { describe, it, expect, afterAll } from "vitest";
import zlib from "zlib";
import fs from "fs";
import path from "path";
import { decodePng } from "./png";
import { loadFixtureImage, IMAGES_DIR } from "./fixtures";

// Synthetic PNGs built here, so no binary fixture is needed and no OpenCV either.

function crc32(buf: Buffer): number {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return ~c >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function makePng(
  width: number,
  height: number,
  colorType: number,
  rawRows: number[][], // each row: filter byte followed by filtered bytes
  opts: { bitDepth?: number; interlace?: number } = {},
): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = opts.bitDepth ?? 8;
  ihdr[9] = colorType;
  ihdr[12] = opts.interlace ?? 0;
  const idat = zlib.deflateSync(Buffer.from(rawRows.flat()));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

describe("decodePng", () => {
  it("decodes a 2x2 RGB image with filter 0", () => {
    const png = makePng(2, 2, 2, [
      [0, 1, 2, 3, 4, 5, 6],
      [0, 7, 8, 9, 10, 11, 12],
    ]);
    const out = decodePng(png);
    expect(out.width).toBe(2);
    expect(out.height).toBe(2);
    expect(Array.from(out.rgba)).toEqual([1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255, 10, 11, 12, 255]);
  });

  it("decodes a 2x2 RGBA image with a Paeth row", () => {
    // Row 0 raw; row 1 Paeth-filtered. Pixels: row0 = (10,20,30,40) (50,60,70,80);
    // row1 = (11,22,33,44) (55,66,77,88).
    // Paeth predictor per byte: a=left, b=up, c=up-left.
    // x=0: a=0,c=0 -> p=b, predictor b. x=1.. first pixel only has b.
    const row0 = [10, 20, 30, 40, 50, 60, 70, 80];
    const row1 = [11, 22, 33, 44, 55, 66, 77, 88];
    const paeth = (a: number, b: number, c: number) => {
      const p = a + b - c;
      const pa = Math.abs(p - a);
      const pb = Math.abs(p - b);
      const pc = Math.abs(p - c);
      return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
    };
    const filtered = row1.map((v, i) => {
      const a = i >= 4 ? row1[i - 4] : 0;
      const b = row0[i];
      const c = i >= 4 ? row0[i - 4] : 0;
      return (v - paeth(a, b, c)) & 255;
    });
    const png = makePng(2, 2, 6, [[0, ...row0], [4, ...filtered]]);
    expect(Array.from(decodePng(png).rgba)).toEqual([...row0, ...row1]);
  });

  it("decodes a 3x2 image using filters 1-4 on its rows", () => {
    // 3x2 RGB = 9 bytes per row. Build each case from known target pixels.
    const target: number[][] = [
      [5, 10, 15, 200, 100, 50, 7, 77, 177],
      [9, 19, 29, 190, 90, 40, 17, 67, 167],
    ];
    const bpp = 3;
    const paeth = (a: number, b: number, c: number) => {
      const p = a + b - c;
      const pa = Math.abs(p - a);
      const pb = Math.abs(p - b);
      const pc = Math.abs(p - c);
      return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
    };
    const apply = (filter: number, row: number[], prev: number[]) =>
      row.map((v, i) => {
        const a = i >= bpp ? row[i - bpp] : 0;
        const b = prev[i];
        const c = i >= bpp ? prev[i - bpp] : 0;
        const pred = [0, a, b, (a + b) >> 1, paeth(a, b, c)][filter];
        return (v - pred) & 255;
      });
    const zero = new Array(9).fill(0);
    // Each filter 1..4 gets its own image; row 1 exercises the up/avg/paeth paths
    // against a real previous row, row 0 against the all-zero one.
    for (const f of [1, 2, 3, 4]) {
      const png = makePng(3, 2, 2, [
        [f, ...apply(f, target[0], zero)],
        [f, ...apply(f, target[1], target[0])],
      ]);
      const out = decodePng(png);
      const rgb: number[] = [];
      for (let i = 0; i < out.rgba.length; i += 4) rgb.push(out.rgba[i], out.rgba[i + 1], out.rgba[i + 2]);
      expect(rgb, `filter ${f}`).toEqual([...target[0], ...target[1]]);
    }
  });

  it("throws a clear error on a palette (colour type 3) PNG", () => {
    const png = makePng(1, 1, 3, [[0, 0]]);
    expect(() => decodePng(png)).toThrow(/colou?r type 3/i);
  });

  it("throws on interlaced and non-8-bit PNGs", () => {
    expect(() => decodePng(makePng(1, 1, 2, [[0, 1, 2, 3]], { interlace: 1 }))).toThrow(/interlac/i);
    expect(() => decodePng(makePng(1, 1, 2, [[0, 1, 2, 3, 4, 5]], { bitDepth: 16 }))).toThrow(/bit depth/i);
  });
});

describe("loadFixtureImage with PNG", () => {
  const dir = path.join(IMAGES_DIR, "__png-test__");
  const rel = "__png-test__/gold.png";
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it("returns BGRA with the red/blue swap and opaque alpha", () => {
    fs.mkdirSync(dir, { recursive: true });
    // one pure-gold pixel, RGB
    fs.writeFileSync(path.join(dir, "gold.png"), makePng(1, 1, 2, [[0, 212, 175, 55]]));
    const img = loadFixtureImage(rel);
    expect(img.width).toBe(1);
    expect(img.height).toBe(1);
    expect(Array.from(img.data)).toEqual([55, 175, 212, 255]);
  });
});

