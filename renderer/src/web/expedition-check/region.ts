// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

import type { ExpeditionCaptureRegion } from "@/web/overlay/widgets";

/**
 * The box a new widget starts with, and what Reset region goes back to.
 *
 * The game scales its panel with the window's HEIGHT, so the box is measured in heights too:
 * the rows run from 0.047 to 0.503 of the height, on a full 3840x2160 screenshot. It used to be
 * stored as shares of the WIDTH, which fits one screen shape only: it cut every reward name on
 * 16:9 (FINDINGS R65).
 *
 * It frames the rows and their rune symbols tightly, as rune reading needs: a wider box makes
 * the rows too low for their width, and rune detection then finds none, while prices keep
 * working (`minRowHeightFraction` in main's panel-detector.ts).
 *
 * In browser mode the window is the browser's, so the box fits only when its shape is the game's.
 */
export function defaultRegion(
  win = { width: window.innerWidth, height: window.innerHeight },
): ExpeditionCaptureRegion {
  const heightsToWidth = win.height / win.width;
  return {
    x: 0.0445 * heightsToWidth,
    y: 0.13107754279959719,
    width: 0.4635 * heightsToWidth,
    height: 0.49925478348439073,
  };
}

/**
 * Where the "fit the box" guide goes while the box is dragged: beside the box, on the side
 * with more room, and never so low that it leaves the screen.
 */
export function guidePosition(region: ExpeditionCaptureRegion): Record<string, string> {
  const percent = (v: number) => `${Math.round(v * 1000) / 10}%`;
  const right = region.x + region.width;
  const side: Record<string, string> =
    1 - right >= region.x
      ? { left: `calc(${percent(right)} + 1.5rem)` }
      : { right: `calc(${percent(1 - region.x)} + 1.5rem)` };
  return { ...side, top: percent(Math.min(region.y, 0.4)) };
}
