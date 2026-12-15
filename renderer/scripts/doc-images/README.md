# doc-images

Renders the Expedition setup images used by the README and
`guides/expedition-price-check.md` (`docs/reference-images/Expedition*.png`) from the
real dev app in browser mode, so they can be re-made whenever the settings screen changes.

It drives a headless Edge over the Chrome DevTools Protocol, adds the widget the way the
Add-widget menu does, draws the red numbered arrows, crops, and writes the PNGs. No npm
dependencies: Node's built-in `WebSocket` and `fetch`, plus the Edge in the DevVM image.

## Prerequisites

The dev app running, both processes (see the `run-app` skill): `renderer` on
`http://localhost:5173` and `main` on `127.0.0.1:8584`. Nothing needs the game.

## Run

From `renderer/`:

```shell
npm run doc-images -- --background <game screenshot.png>
```

- `--background <png>` puts a 16:9 game screenshot behind the overlay, so the UI sits
  over the Runeshape panel. Leave it out for a plain dark background.
  The screenshot is not part of the repo (it is megabytes); pass it by path each time.
- `--only <file.png>` renders one image.
- `--out <dir>` writes elsewhere (default `docs/reference-images/`).
- `--base <url>` points at a different dev server.

The page is 1920x1080, so the Expedition region's fractions line up with the background.
Each run removes any Expedition widget from the app's config first and again at the end,
so the app is left as it was found.

## Add or change an image

Everything is in `images.mjs`: one entry per PNG with the `steps` that put the page in
the right state, the `marks` (arrow number, target element, side) and the `crop`.
The header of that file explains each field. Targets are found by visible text or a
stable class; a missing one makes the run fail rather than draw a wrong picture.
Look at every image after a run: the settings screen scrolls, and a long section can
need a different crop.

Files: `render.mjs` (the run), `cdp.mjs` (the Edge driver), `annotate.js` (arrows, injected
into the page), `images.mjs` (the list).
