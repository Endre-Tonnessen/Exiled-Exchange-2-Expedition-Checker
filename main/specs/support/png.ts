// Minimal PNG decoder for test fixtures, on node:zlib alone.
//
// Why not a library: the suite's rule is "no image-decoding dependency of its own"
// (see fixtures.ts). External captures arrive as PNG, and converting them to BMP
// would nearly double their size, so the loader learns PNG instead. Only what
// screenshots use is supported: 8-bit, truecolour (2) or truecolour+alpha (6),
// non-interlaced. Anything else throws rather than decoding wrongly.

import zlib from "zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function decodePng(buf: Buffer): { width: number; height: number; rgba: Uint8Array } {
  if (buf.length < 8 || !buf.subarray(0, 8).equals(SIGNATURE)) {
    throw new Error("decodePng: not a PNG (bad signature)");
  }

  let width = 0;
  let height = 0;
  let colorType = -1;
  let sawHeader = false;
  const idat: Buffer[] = [];

  let pos = 8;
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (data.length < len) throw new Error("decodePng: truncated chunk " + type);
    pos += 12 + len; // length + type + data + CRC (not verified: zlib's Adler-32 catches corruption)

    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const bitDepth = data[8];
      colorType = data[9];
      const interlace = data[12];
      if (bitDepth !== 8) throw new Error(`decodePng: unsupported bit depth ${bitDepth} (only 8)`);
      if (colorType !== 2 && colorType !== 6) {
        throw new Error(`decodePng: unsupported colour type ${colorType} (only 2 = RGB and 6 = RGBA)`);
      }
      if (interlace !== 0) throw new Error("decodePng: interlaced PNGs are not supported");
      sawHeader = true;
    } else if (type === "IDAT") {
      idat.push(Buffer.from(data));
    } else if (type === "IEND") {
      break;
    }
  }
  if (!sawHeader) throw new Error("decodePng: missing IHDR");

  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  if (raw.length < (stride + 1) * height) throw new Error("decodePng: image data shorter than IHDR says");

  const px = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? px[dst + i - bpp] : 0;
      const b = y > 0 ? px[dst - stride + i] : 0;
      const c = y > 0 && i >= bpp ? px[dst - stride + i - bpp] : 0;
      let pred: number;
      switch (filter) {
        case 0:
          pred = 0;
          break;
        case 1:
          pred = a;
          break;
        case 2:
          pred = b;
          break;
        case 3:
          pred = (a + b) >> 1;
          break;
        case 4: {
          const p = a + b - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - b);
          const pc = Math.abs(p - c);
          pred = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
          break;
        }
        default:
          throw new Error(`decodePng: unknown filter type ${filter} on row ${y}`);
      }
      px[dst + i] = (raw[src + i] + pred) & 255;
    }
  }

  if (bpp === 4) return { width, height, rgba: px };
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0, j = 0; i < px.length; i += 3, j += 4) {
    rgba[j] = px[i];
    rgba[j + 1] = px[i + 1];
    rgba[j + 2] = px[i + 2];
    rgba[j + 3] = 255;
  }
  return { width, height, rgba };
}
