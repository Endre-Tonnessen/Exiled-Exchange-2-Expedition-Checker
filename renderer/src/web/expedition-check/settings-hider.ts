// SPDX-FileCopyrightText: 2026 Endre Sølvberg Tønnessen
// SPDX-License-Identifier: MIT
// tonna-expedition: github.com/Endre-Tonnessen/Exiled-Exchange-2-Expedition-Checker

interface Styled {
  style: { visibility: string };
}

/**
 * Hides the settings window while the capture-region box is being dragged, so
 * the box can be placed over the game without the dialog in the way.
 *
 * Uses `visibility`, not `display`: OverlayWindow.vue hides the settings window
 * with v-show (display), and the two must not fight - a drag that ended after
 * the overlay deactivated would otherwise un-hide a window v-show meant to hide.
 * It remembers the element it hid, so restore() still works if the widget list
 * changed in between; the caller restores on mouseup, on unmount and when the
 * overlay deactivates, so the window can never stay hidden.
 */
export function createSettingsHider(find: () => Styled | null) {
  let hidden: Styled | null = null;
  let previous = "";
  return {
    hide() {
      if (hidden) return;
      const el = find();
      if (!el) return;
      hidden = el;
      previous = el.style.visibility;
      el.style.visibility = "hidden";
    },
    restore() {
      if (!hidden) return;
      hidden.style.visibility = previous;
      hidden = null;
    },
  };
}
