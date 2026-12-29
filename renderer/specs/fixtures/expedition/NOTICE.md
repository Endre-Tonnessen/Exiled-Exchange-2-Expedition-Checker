# Parse corpus

OCR misread cases from two third-party tools, used by
`../../expedition-check/parse-corpus.test.ts` to run the real text-repair and parse code.
Only the raw strings and the quantity and name each tool expects are taken; their test
code is not copied. English cases only.

Entries carry a `source` field, `RS` or `PA`.

## RS: RuneshapePriceChecker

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

## PA: PoeAncientsPriceHelper

- **Upstream:** https://github.com/pedro-quiterio/PoeAncientsPriceHelper (frozen clone, not fetched)
- **Clone commit:** `acbff64`
- **Licence:** MIT, Steve Jungman, on the owner's word. Upstream has no LICENSE file; the
  one in the clone was made locally and is not upstream's, so no licence text is quoted.

## Files

| Upstream path | Ours |
| --- | --- |
| RS `tests/parsing-tests.json` (33 of 36 entries) | `parse-corpus.json`, `source: "RS"` |
| PA `src/PoeAncientsPriceHelper.Tests/OcrScannerTests.cs`, lines 48-55 (the first eight `StripLeadingNoise` cases) | `parse-corpus.json`, `source: "PA"` |

## What we changed

- Dropped RS's three French entries (`Gemme d'aptitude brute ...`): English only.
- Skipped PA's `RussianOcrRegressionTests.cs`: English only.
- Reshaped each case to `{ raw, qty, name, source }`. PA's cases state only a name, not a
  quantity; `qty` is read from the visible `Nx` marker, else 1 (`"1 1 adaptive alloy"` is
  1 by that rule, not stated by PA). PA's inputs are already lowercased and stripped by
  its own normaliser, so they are not raw OCR text.
- The expected values are the tools', never filled in from our code's output. Where we
  disagree, the test lists the case in `KNOWN_DISAGREEMENTS` with a reason.

# monster-runes.html

The "Monster Runes" tab of https://poe2db.tw/us/Verisium_Remnant, saved 2026-12-29, used by
`../../expedition-check/update-runes.test.ts`. Hover links are removed.
