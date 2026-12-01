import type { ReactNode } from "react";
import { View } from "react-native";

import { useTheme } from "../../../theme/theme-context";

export interface MatchListProps {
  readonly children: ReactNode;
}

/** The card the lines of "Suas partidas" sit in, the same as the one of "Por grupo". */
export function MatchList({ children }: MatchListProps) {
  const { colors, tokens } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderWidth: tokens.borderWidths.thin,
        borderColor: colors.borderCard,
        borderRadius: tokens.radii.button,
        overflow: "hidden",
      }}
    >
      {children}
    </View>
  );
}
