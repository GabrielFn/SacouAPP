import { AccessibilityInfo } from "react-native";

import type { ScreenReaderAnnouncer } from "../features/court/ports/screen-reader-announcer";

/** TalkBack reads the text; with no screen reader on, the call does nothing. */
export function createReactNativeScreenReaderAnnouncer(): ScreenReaderAnnouncer {
  return {
    announce: (text) => {
      AccessibilityInfo.announceForAccessibility(text);
    },
  };
}
