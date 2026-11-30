import type { ScreenReaderFocus } from "../features/tour/ports/screen-reader-focus";

export interface FakeScreenReaderFocus extends ScreenReaderFocus {
  /** Every node the focus was moved to, in order. */
  readonly moved: readonly unknown[];
}

export function createFakeScreenReaderFocus(): FakeScreenReaderFocus {
  const log = { value: [] as readonly unknown[] };
  return {
    get moved() {
      return log.value;
    },
    moveTo(node) {
      log.value = [...log.value, node];
    },
  };
}
