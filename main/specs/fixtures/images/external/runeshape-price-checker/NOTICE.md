# RuneshapePriceChecker captures

Third-party screenshots of the Runeshape Combinations panel, imported as rune-detection
fixtures (see `../../../README.md`, Provenance).

- **Tool:** RuneshapePriceChecker
- **Upstream:** https://github.com/guybnd/RuneshapePriceChecker
- **Clone commit:** `70498f4`
- **Licence:** MIT

```
MIT License

Copyright (c) 2020 Alexander Drozdov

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

All paths are under `tests/fixtures/runeicons/` in the upstream repo. English client only.

| Upstream path | Our path |
| --- | --- |
| `1920x1080/1 Raw.png` | `1080p-1.png` |
| `2560x1440/1 Raw.png` | `1440p-1.png` |
| `2560x1440/2 Raw.png` | `1440p-2.png` |
| `2560x1440/3 Raw.png` | `1440p-3.png` |
| `2560x1440/4 Raw.png` | `1440p-4.png` |
| `2560x1440/6 Raw.png` | `1440p-6.png` |

`2560x1440/5 Raw.png` is byte-identical to `4 Raw.png` (checked with `cmp`) and was not
imported.

## What we changed

- The PNGs are byte-identical copies, only renamed (no spaces).
- The ground truth beside them (`../../../ground-truth/external/runeshape-price-checker/`)
  is ours: row text, icon counts and gilded cells are taken from upstream's C# test files
  where they state them, otherwise read from the image; each JSON's `notes` says which.
  Upstream's test code itself is not copied.

## Decode cross-check

`specs/support/png.ts` (`decodePng`) was checked against `System.Drawing` with
`specs/fixtures/tools/verify-png-decode.ps1` (2026-12-10): every pixel's RGB compared.

| File | Size | Mismatches |
| --- | --- | --- |
| `1080p-1.png` | 497x536 | 0 of 266392 |
| `1440p-1.png` | 663x715 | 0 of 474045 |
| `1440p-2.png` | 663x715 | 0 of 474045 |
| `1440p-3.png` | 663x715 | 0 of 474045 |
| `1440p-4.png` | 663x715 | 0 of 474045 |
| `1440p-6.png` | 663x715 | 0 of 474045 |
