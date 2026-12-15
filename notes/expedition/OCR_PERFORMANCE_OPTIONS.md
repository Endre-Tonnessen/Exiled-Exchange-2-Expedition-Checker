# OCR performance: what is still open

Moved out of `ROADMAP.md` §4 on 2026-12-15 to keep that file a short plan. The section keeps its number there, with its status and the owner's decisions; this file holds the detail.

Short version of what's open, in the doc's own order:

- **A — skip OCR when the region's pixels haven't changed.** Recommended first,
  self-contained, fails safe. **Starts with a measurement, not a patch:** if the
  panel is never bit-identical between frames (hover highlights, animated
  effects), the whole option is worthless, and finding that out is cheap.
- **B — keep one PowerShell process alive.** The biggest per-call win (~300 ms →
  ~30–50 ms) and the most work: crash restart, shutdown, a framed protocol.
- **C — stop writing a PNG to the temp directory.** Two independently measurable
  sub-options: send Gray8 instead of BGRA, and send something uncompressed.
  Pairs naturally with B.
- **E — lower the poll rate.** Cheapest possible change, but it buys performance
  by removing behaviour.

Worth noting alongside: the rune detector costs a few milliseconds per capture
(about 5.7 ms median on a 472x520 capture with the locator, 21 ms on the largest;
`main/specs/fixtures/README.md`), so it is not where the time goes. OCR is.

One easy win inside that, if it ever matters: `classifyRowCells` crops each cell
and converts BGRA→BGR→HSV **twice** — once per edge, since 2026-09-17 — while
`detectPanel` has already built a full-image HSV Mat and thrown it away. Passing
an ROI of that Mat down would remove every per-cell conversion and close the
BGRA-vs-HSV channel-order hazard `rune-vision.ts`'s header warns about at the
same time. Left alone deliberately: 3.6 ms against OCR's ~300 ms is not worth
a refactor of the one function this feature's correctness lives in.
