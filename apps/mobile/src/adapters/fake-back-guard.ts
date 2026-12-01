import type { BackGuard } from "../features/court/ports/back-guard";

export interface FakeBackGuard extends BackGuard {
  /** Is the back button blocked right now? */
  isBlocking(): boolean;
  /** Presses the back button: the attempts of the blockers run, and the press is always handled. */
  pressBack(): void;
}

interface Blocker {
  readonly onAttempt: (() => void) | undefined;
}

export function createFakeBackGuard(): FakeBackGuard {
  const blockers = { value: [] as readonly Blocker[] };
  return {
    block(onAttempt) {
      const blocker: Blocker = { onAttempt };
      blockers.value = [...blockers.value, blocker];
      return () => {
        blockers.value = blockers.value.filter((candidate) => candidate !== blocker);
      };
    },
    isBlocking: () => blockers.value.length > 0,
    pressBack() {
      blockers.value.forEach(({ onAttempt }) => onAttempt?.());
    },
  };
}
