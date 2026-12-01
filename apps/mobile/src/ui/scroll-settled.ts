import { createContext, useContext } from "react";

/**
 * What a scrolling screen tells whoever listens: its scroll came to rest (the tutorial measures again the
 * buttons the scroll brought into view). A screen with no listener above it tells no one.
 */
export interface ScrollSettled {
  readonly onScrollSettled: () => void;
}

function nothing(): void {
  /* nobody listens: the scroll of a screen rendered alone changes nothing */
}

export const ScrollSettledContext = createContext<ScrollSettled>({ onScrollSettled: nothing });

export function useScrollSettled(): ScrollSettled {
  return useContext(ScrollSettledContext);
}
