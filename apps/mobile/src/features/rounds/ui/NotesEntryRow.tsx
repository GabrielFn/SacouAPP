import { Pressable } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { BalanceIcon, ChevronRightIcon } from "../../../ui/Icons";
import { Text } from "../../../ui/Text";

const { groupEntry } = strings.ratings;

export interface NotesEntryRowProps {
  /** How many draw notes wait; the screen draws the row only when there is one or more. */
  readonly count: number;
  readonly onPress: () => void;
}

/** "Notas do sorteio · 3 para conferir" on the group screen, opening 19b (E6.12, criterion 61). */
export function NotesEntryRow({ count, onPress }: NotesEntryRowProps) {
  const { colors, tokens } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={groupEntry.label(count)}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing.s10,
        minHeight: tokens.sizes.minTouchTarget,
        paddingHorizontal: tokens.spacing.m,
        backgroundColor: colors.surface,
        borderWidth: tokens.borderWidths.thin,
        borderColor: colors.borderCard,
        borderRadius: tokens.radii.tile,
      }}
    >
      <BalanceIcon />
      <Text variant="bodyStrong" style={{ flex: 1 }}>
        {groupEntry.text(count)}
      </Text>
      <ChevronRightIcon color={colors.textMuted} />
    </Pressable>
  );
}
