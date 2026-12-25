// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

import { watch } from "vue";

interface RegionLike {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The region as a primitive, so a watcher compares VALUES. Watching the region
 * object compares identity, and identity changes without the values changing:
 * on window blur OverlayWindow.vue saves the config, main broadcasts
 * `config-changed` back, and Config.ts replaces the whole config with a JSON
 * copy - a new region object every time (as does settings' Save). Observed
 * failure: drag the widget, toggle the overlay with Shift+Space, and it jumped
 * back beside the region; the same churn restarted the scan timer.
 */
export function regionKey(r: RegionLike | undefined | null): string | null {
  return r ? `${r.x},${r.y},${r.width},${r.height}` : null;
}

/** Calls `onChange` when the region's values change - not when its identity does. */
export function followRegion(
  getRegion: () => RegionLike | undefined | null,
  onChange: (region: RegionLike) => void,
) {
  watch(
    () => regionKey(getRegion()),
    () => {
      const r = getRegion();
      if (r) onChange(r);
    },
  );
}
