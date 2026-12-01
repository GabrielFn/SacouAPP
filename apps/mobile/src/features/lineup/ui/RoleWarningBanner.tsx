import { View } from "react-native";

import { lineupStrings as texts } from "../../../strings/lineup.pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { Button } from "../../../ui/Button";
import { WarningIcon } from "../../../ui/Icons";
import { Text } from "../../../ui/Text";

export interface RoleWarningBannerProps {
  readonly text: string;
  /** One line under the title for each member out of order. */
  readonly reasons?: readonly string[];
  /** "Corrigir", or `null` for a notice with nothing to fix (a base that moved). */
  readonly onFix: (() => void) | null;
}

/** The yellow strip "Lia e Ana estão fora de ordem" with "Corrigir" (Escalacao.dc.html, D4). */
export function RoleWarningBanner({ text, reasons = [], onFix }: RoleWarningBannerProps) {
  const { colors, tokens } = useTheme();
  return (
    <View
      accessibilityRole="alert"
      accessibilityLabel={[text, ...reasons].join(texts.reasonSeparator)}
      style={{
        minHeight: tokens.sizes.orderCell,
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing.s10,
        paddingVertical: tokens.spacing.xs,
        paddingLeft: tokens.spacing.m,
        paddingRight: tokens.spacing.xs,
        borderRadius: tokens.radii.button,
        borderWidth: tokens.borderWidths.thin,
        borderColor: colors.text,
        backgroundColor: colors.accent,
      }}
    >
      <WarningIcon color={colors.text} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{text}</Text>
        {reasons.map((reason) => (
          <Text key={reason} variant="muted">
            {reason}
          </Text>
        ))}
      </View>
      {onFix === null ? null : (
        <Button label={texts.fixRoles} variant="secondary" onPress={onFix} />
      )}
    </View>
  );
}
