/** Moves the screen reader's focus to a node on screen (the counter of the balloon, when a step shows). */
export interface ScreenReaderFocus {
  /** `node` is the ref of a native view; `null` (not mounted yet) does nothing. */
  moveTo(node: unknown): void;
}
