import { shallowRef, type ShallowRef } from "vue";

export interface OcrStatus {
  language?: string;
  error?: string;
  at: number;
}

// Module-level on purpose: the widget and the settings panel render in the same
// renderer page, so one ref lets settings show what the last real scan said
// without a second IPC channel.
export const ocrStatus: ShallowRef<OcrStatus | null> = shallowRef(null);

// Pure so the three rules are testable without the widget:
// - a `skipped` reply (game not in front) is no information: neither sets nor
//   clears an error, or opening settings would hide a broken check;
// - an error keeps the last known language so settings can still name it;
// - the next real success clears the error.
export function nextOcrStatus(
  prev: OcrStatus | null,
  reply: { skipped?: boolean; error?: string; engineLanguage?: string },
  now: number,
): OcrStatus | null {
  if (reply.skipped) return prev;
  if (reply.error) {
    return { error: reply.error, language: prev?.language, at: now };
  }
  return {
    language: reply.engineLanguage ?? prev?.language,
    error: undefined,
    at: now,
  };
}
