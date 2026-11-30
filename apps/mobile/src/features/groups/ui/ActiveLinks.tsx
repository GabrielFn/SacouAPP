import { Pressable, View } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { fontFamilies } from "../../../theme/tokens.data";
import { ConfirmSheet } from "../../../ui/ConfirmSheet";
import { ErrorStrip } from "../../../ui/ErrorStrip";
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
  /** Touching "Desativar" only asks; nothing is turned off before the confirmation. */
  readonly onAsk: (inviteId: string) => void;
  readonly confirmingInviteId: string | null;
  readonly errorText: string | null;
  readonly onConfirm: (inviteId: string) => void;
  readonly onCancel: () => void;
}

/** "Links valendo (N)": every valid link with its type and "Desativar"; no section when there are none (criterion 54). */
export function ActiveLinks({
  rows,
  disabled,
  onAsk,
  confirmingInviteId,
  errorText,
  onConfirm,
  onCancel,
}: ActiveLinksProps) {
  const { colors, tokens } = useTheme();
  if (rows.length === 0) return null;
  return (
    <View style={{ gap: tokens.spacing.s10 }}>
      <Text variant="bodyStrong" accessibilityRole="header">
        {texts.title(rows.length)}
      </Text>
      {errorText === null ? null : <ErrorStrip text={errorText} />}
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
              onAsk(row.inviteId);
            }}
          />
        ))}
      </View>
      <ConfirmSheet
        visible={confirmingInviteId !== null}
        title={texts.confirmTitle}
        body={texts.confirmBody}
        confirmLabel={texts.confirm}
        cancelLabel={texts.cancel}
        onConfirm={() => {
          if (confirmingInviteId !== null) onConfirm(confirmingInviteId);
        }}
        onCancel={onCancel}
      />
    </View>
  );
}
