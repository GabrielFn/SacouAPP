/** Blocks the back button of the phone while the court is in front. */
export interface BackGuard {
  /**
   * Starts blocking; the returned function stops it. `onAttempt` runs on each press of the back
   * button while blocked (the mandatory author sheet answers it with a warning, R105).
   */
  block(onAttempt?: () => void): () => void;
}
