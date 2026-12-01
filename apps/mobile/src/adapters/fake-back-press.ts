import type { BackPress } from "../features/tour/ports/back-press";

export interface FakeBackPress extends BackPress {
  /** Presses back; `true` when a handler took it. */
  press(): boolean;
}

export function createFakeBackPress(): FakeBackPress {
  const handlers = { value: [] as readonly (() => boolean)[] };
  return {
    onBack(handler) {
      handlers.value = [...handlers.value, handler];
      return () => {
        handlers.value = handlers.value.filter((registered) => registered !== handler);
      };
    },
    press: () => [...handlers.value].reverse().some((handler) => handler()),
  };
}
