import type { ScreenReaderAnnouncer } from "../features/court/ports/screen-reader-announcer";

export interface FakeScreenReaderAnnouncer extends ScreenReaderAnnouncer {
  /** Everything read out, in order. */
  readonly announced: () => readonly string[];
}

export function createFakeScreenReaderAnnouncer(): FakeScreenReaderAnnouncer {
  const state: { value: readonly string[] } = { value: [] };
  return {
    announced: () => state.value,
    announce: (text) => {
      state.value = [...state.value, text];
    },
  };
}
