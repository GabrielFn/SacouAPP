import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { GroupIcon, RulesIcon } from "../../../ui/Icons";
import { Text } from "../../../ui/Text";
import { membersShortcutCount, membersShortcutLabel } from "../../groups/model/group-home";

const { groupRounds } = strings.rounds;

export interface ShortcutTileProps {
  readonly title: string;
  readonly hint: string | null;
  readonly accessibilityLabel: string;
  readonly icon: ReactNode;
  readonly onPress: () => void;
}

/** One tile of the group screen: a title and a line under it, as wide as half the row. */
function ShortcutTile({ title, hint, accessibilityLabel, icon, onPress }: ShortcutTileProps) {
  const { colors, tokens } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: tokens.sizes.minTouchTarget,
        gap: tokens.spacing.xs,
        padding: tokens.spacing.m,
        backgroundColor: colors.surface,
        borderWidth: tokens.borderWidths.thin,
        borderColor: colors.borderCard,
        borderRadius: tokens.radii.tile,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.spacing.s }}>
        {icon}
        <Text variant="bodyStrong">{title}</Text>
      </View>
      {hint === null ? null : <Text variant="muted">{hint}</Text>}
    </Pressable>
  );
}

export interface GroupShortcutsProps {
  /** `undefined` while the group is loading: the count is then left out, never "0 no grupo". */
  readonly activeMembers: number | undefined;
  readonly onMembers: () => void;
  readonly onSettings: () => void;
}

/** "Membros" and "Como jogamos", the two ways into the group, side by side above the rounds. */
export function GroupShortcuts({ activeMembers, onMembers, onSettings }: GroupShortcutsProps) {
  const { colors, tokens } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: tokens.spacing.s10 }}>
      <ShortcutTile
        title={groupRounds.membersShortcut}
        hint={membersShortcutCount(activeMembers)}
        accessibilityLabel={membersShortcutLabel(activeMembers)}
        icon={<GroupIcon color={colors.text} />}
        onPress={onMembers}
      />
      <ShortcutTile
        title={groupRounds.settingsShortcut}
        hint={groupRounds.settingsHint}
        accessibilityLabel={groupRounds.settingsLabel}
        icon={<RulesIcon color={colors.text} />}
        onPress={onSettings}
      />
    </View>
  );
}
