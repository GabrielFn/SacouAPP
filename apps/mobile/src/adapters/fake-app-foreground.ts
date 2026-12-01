import type { AppForeground } from "../features/court/ports/app-foreground";
import { createListeners } from "./listeners";

export interface FakeAppForeground extends AppForeground {
  /** As if the person came back to the app. */
  bringToFront(): void;
  /** As if the person left the app open and went to another one. */
  sendToBack(): void;
}

export function createFakeAppForeground(): FakeAppForeground {
  const listeners = createListeners();
  const front = { value: true };
  return {
    subscribe: listeners.add,
    isInFront: () => front.value,
    bringToFront: () => {
      front.value = true;
      listeners.notify();
    },
    sendToBack: () => {
      front.value = false;
    },
  };
}
