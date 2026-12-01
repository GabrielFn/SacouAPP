/**
 * Reads a sentence out with the screen reader, now. For a warning repeated with the same text, which
 * a live region does not read again (R105: each attempt to close the mandatory sheet).
 */
export interface ScreenReaderAnnouncer {
  announce(text: string): void;
}
