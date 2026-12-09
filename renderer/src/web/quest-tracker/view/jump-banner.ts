// What the Guide's jump banner shows: the open offer, the offer dismissed, or the
// "ticked, undo" notice after Yes. Pure, so the rules are testable without Vue.
// Origin: written for this fork (PHASE_3 final fixes, F1). The engine knows only the
// open offer; "dismissed" and "done" are widget state and are never saved.
// Read notes/quest-tracker/SOURCES.md before updating.

export interface JumpUi {
  /** Set by Yes: the notice stays until the next action, so Undo has something to undo. */
  done: { character: string; count: number } | null;
  /** The count of the offer the player waved away; a different offer shows again. */
  dismissed: number | null;
}

export type JumpBanner =
  | { kind: "offer"; count: number }
  | { kind: "done"; count: number }
  | null;

export function jumpBanner(
  jump: { count: number } | null,
  character: string | null,
  ui: JumpUi,
): JumpBanner {
  if (jump) {
    return ui.dismissed === jump.count
      ? null
      : { kind: "offer", count: jump.count };
  }
  if (ui.done && ui.done.character === character) {
    return { kind: "done", count: ui.done.count };
  }
  return null;
}

/** Drops state that no longer applies; call after every view rebuild. */
export function reconcileJumpUi(
  ui: JumpUi,
  jump: { count: number } | null,
  character: string | null,
): JumpUi {
  return {
    // A new offer replaces the notice; so does a change of the shown character.
    done: ui.done && !jump && ui.done.character === character ? ui.done : null,
    // Gone offer or a different count: the next one is shown again.
    dismissed: jump && ui.dismissed === jump.count ? ui.dismissed : null,
  };
}
