# exile-appraiser captures

Third-party screenshots of the Runeshape Combinations panel (English client), imported as
rune-detection fixtures (see `../../../README.md`, Provenance).

- **Tool:** exile-appraiser
- **Upstream:** https://github.com/cxloi/exile-appraiser
- **Clone commit:** `44fc631`
- **Licence:** MIT

```
MIT License

Copyright (c) 2026 Hsiung-Shao

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Files

Upstream paths are `poe2/test/runeshape/fixtures/ocr/runeshape-<name>.png`; ours are
`images/external/exile-appraiser/runeshape-<name>.png`, same name, same bytes (checked with
`cmp`). Four files, one per panel tab: `runes-en-03`, `uniques-en-04`, `currency-en-05`,
`gems-en-06`. The two Traditional Chinese captures (`skills-01`, `rewards-02`) were not
taken (English only).

## What we changed

- The PNGs are byte-identical copies. Upstream's `*.ocr.json` files were not imported.
- The ground truth (`../../../ground-truth/external/exile-appraiser/`) is ours. Upstream
  ships no truth for these, only OCR output, so the row text is read from the image (the OCR
  line texts were hints, and misread some lines). The cells (`runeId` only) are our recipe
  table's recipe for that row, via `specs/fixtures/tools/truth-from-recipes.ts`. Cage and
  frame are not dictated, so they are omitted and not graded.
- Rows our table cannot resolve have empty cells, one per icon counted by eye, and no
  `runeId`; each file's `notes` lists them. Rows clipped by the panel edge, and the
  "Undiscovered" placeholder rows, are left out and named in `notes`.
