/** The Android back button, for the one thing that may take it over: the open balloon of the tour. */
export interface BackPress {
  /** The handler returns `true` when it took the press; the result removes the handler. */
  onBack(handler: () => boolean): () => void;
}
