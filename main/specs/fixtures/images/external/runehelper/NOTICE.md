# RuneHelper captures

Third-party screenshots of the Runeshape Combinations panel (English client), imported as
rune-detection fixtures (see `../../../README.md`, Provenance).

- **Tool:** RuneHelper
- **Upstream:** https://github.com/Denzeriko/RuneHelper
- **Clone commit:** `9752f77`
- **Licence:** MIT

```
MIT License

Copyright (c) 2026 Danila Chernykh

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

Upstream paths are `tests/data/en/panels/<width>/testNN.png`; ours are
`images/external/runehelper/<width>/testNN.png`, same name, same bytes (checked with `cmp`).
Widths are the capture's screen width: 1280 (7 files), 1920 (9), 2560 (8), 3840 (4), 28 in all.
Upstream's truth for each is `tests/data/en/truth/<width>/testNN.png.txt`. Only the English
folders were taken.

## What we changed

- The PNGs are byte-identical copies.
- The ground truth (`../../../ground-truth/external/runehelper/`) is ours, produced by
  `specs/fixtures/tools/truth-from-recipes.ts` from upstream's text truth (`qty` and `name`
  per row) and our recipe table: row text is upstream's, the cells (`runeId` only) are the
  table's recipe for that row. Cage (`carriesForward`) and frame (`tier`) are not dictated,
  so they are omitted and not graded; upstream does not state them.
- Rows our table cannot resolve (a "1x" row of a name the table keys by quantity, or a skill
  that exists at two levels) have empty cells, one per icon counted by eye from the image,
  and no `runeId`; each file's `notes` lists them.
