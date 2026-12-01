import { BackHandler } from "react-native";

import type { BackPress } from "../features/tour/ports/back-press";

const HARDWARE_BACK = "hardwareBackPress";

/** The newest handler is asked first, so the open balloon takes the press before the router does. */
export const reactNativeBackPress: BackPress = {
  onBack(handler) {
    const subscription = BackHandler.addEventListener(HARDWARE_BACK, handler);
    return () => {
      subscription.remove();
    };
  },
};
