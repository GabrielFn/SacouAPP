import type { ViewStyle } from "react-native";

import type { Theme } from "../../../theme/themes";
import type { ScaledTokens } from "../../../theme/scale";

/** A line of the cards of the "Eu" tab ("Por grupo", "Suas partidas"): a row with a divider, none under the last. */
export function listRowStyle(colors: Theme, tokens: ScaledTokens, last: boolean): ViewStyle {
  return {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing.s10,
    paddingVertical: tokens.spacing.s10,
    paddingHorizontal: tokens.spacing.m,
    borderBottomWidth: last ? undefined : tokens.borderWidths.thin,
    borderBottomColor: colors.borderDivider,
  };
}
