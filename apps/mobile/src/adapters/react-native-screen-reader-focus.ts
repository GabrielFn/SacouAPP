import { AccessibilityInfo, type HostInstance } from "react-native";

import type { ScreenReaderFocus } from "../features/tour/ports/screen-reader-focus";

export const reactNativeScreenReaderFocus: ScreenReaderFocus = {
  moveTo(node) {
    if (node === null || node === undefined) return;
    AccessibilityInfo.sendAccessibilityEvent(node as HostInstance, "focus");
  },
};
