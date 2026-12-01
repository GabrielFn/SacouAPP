import type { ScreenReaderAnnouncer } from "../features/court/ports/screen-reader-announcer";

export interface FakeScreenReaderAnnouncer extends ScreenReaderAnnouncer {
  /** Everything read out, in order. */
  readonly announced: readonly string[];
}

export function createFakeScreenReaderAnnouncer(): FakeScreenReaderAnnouncer {
  const announced: string[] = [];
  return {
    announced,
    announce: (text) => {
      announced.push(text);
    },
  };
}
