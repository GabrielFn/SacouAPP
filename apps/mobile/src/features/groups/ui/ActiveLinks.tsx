import { Pressable, View } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { fontFamilies } from "../../../theme/tokens.data";
import { LinkIcon } from "../../../ui/Icons";
import { Text } from "../../../ui/Text";
import type { ActiveLinkRowModel } from "../model/active-links";
import { ListRowFrame } from "./ListRowFrame";

const texts = strings.invite.activeLinks;

export interface ActiveLinkRowProps {
  readonly model: ActiveLinkRowModel;
  readonly disabled: boolean;
  readonly onDisable: () => void;
}

function ActiveLinkRow({ model, disabled, onDisable }: ActiveLinkRowProps) {
  const { colors, tokens } = useTheme();
  return (
    <ListRowFrame>
      <LinkIcon color={colors.textMuted} />
      <Text style={{ flex: 1 }}>{model.text}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={model.disableLabel}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onDisable}
        style={{
          minHeight: tokens.sizes.minTouchTarget,
          paddingHorizontal: tokens.spacing.m,
          justifyContent: "center",
        }}
      >
        <Text style={{ color: colors.danger, fontFamily: fontFamilies.body700 }}>
          {texts.disable}
        </Text>
      </Pressable>
    </ListRowFrame>
  );
}

export interface ActiveLinksProps {
  readonly rows: readonly ActiveLinkRowModel[];
  readonly disabled: boolean;
  readonly onDisable: (inviteId: string) => void;
}

/** "Links valendo": the other valid links with "Desativar"; no section when there are none (provisional, S8). */
export function ActiveLinks({ rows, disabled, onDisable }: ActiveLinksProps) {
  const { colors, tokens } = useTheme();
  if (rows.length === 0) return null;
  return (
    <View style={{ gap: tokens.spacing.s10 }}>
      <Text variant="bodyStrong" accessibilityRole="header">
        {texts.title}
      </Text>
      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: tokens.radii.tile,
          borderWidth: tokens.borderWidths.thin,
          borderColor: colors.borderCard,
          overflow: "hidden",
        }}
      >
        {rows.map((row) => (
          <ActiveLinkRow
            key={row.inviteId}
            model={row}
            disabled={disabled}
            onDisable={() => {
              onDisable(row.inviteId);
            }}
          />
        ))}
      </View>
    </View>
  );
}
