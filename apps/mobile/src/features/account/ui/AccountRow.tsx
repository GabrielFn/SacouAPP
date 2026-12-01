import type { ReactNode } from "react";
import { Pressable, useWindowDimensions, View } from "react-native";

import { keyColumnBasis } from "../model/key-column";
import { useTheme } from "../../../theme/theme-context";
import { ChevronRightIcon } from "../../../ui/Icons";
import { Text } from "../../../ui/Text";

export interface AccountCardProps {
  readonly title: string;
  readonly children: ReactNode;
}

/** A titled white card of rows (Conta.dc.html `.gh` and `.cd`). */
export function AccountCard({ title, children }: AccountCardProps) {
  const { colors, tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.s6 }}>
      <Text variant="muted" style={{ fontSize: tokens.fontSizes.small }} accessibilityRole="header">
        {title}
      </Text>
      <View
        style={{
          backgroundColor: colors.surface,
          borderWidth: tokens.borderWidths.thin,
          borderColor: colors.borderCard,
          borderRadius: tokens.radii.tile,
          overflow: "hidden",
        }}
      >
        {children}
      </View>
    </View>
  );
}

export interface RowNoteProps {
  readonly note: string | undefined;
}

/** The grey note takes the rest of the row, so the label beside it keeps its words whole at a large font. */
function RowNote({ note }: RowNoteProps) {
  const { tokens } = useTheme();
  if (note === undefined) return null;
  return (
    <Text variant="muted" style={{ fontSize: tokens.fontSizes.small, flex: 1, textAlign: "right" }}>
      {note}
    </Text>
  );
}

export interface RowLabelProps {
  readonly label: string;
  readonly description: string | undefined;
  readonly oneLine: boolean;
  readonly hasNote: boolean;
}

/** The bold label of a row, with its grey description in lines under it when there is one. */
export function RowLabel({ label, description, oneLine, hasNote }: RowLabelProps) {
  const { tokens } = useTheme();
  if (description !== undefined) {
    return (
      <View style={{ flex: 1, paddingVertical: tokens.spacing.s10, gap: tokens.spacing.s6 }}>
        <Text variant="bodyStrong">{label}</Text>
        <Text variant="muted" style={{ fontSize: tokens.fontSizes.small }}>
          {description}
        </Text>
      </View>
    );
  }
  return (
    <Text
      variant="bodyStrong"
      numberOfLines={oneLine ? 1 : undefined}
      style={hasNote ? { flexShrink: 0 } : { flex: 1 }}
    >
      {label}
    </Text>
  );
}

export interface AccountRowProps {
  /** The grey key of "Seus dados" ("E-mail"), before the value. */
  readonly keyLabel?: string;
  /** The value or the label of the row, in bold. */
  readonly label: string;
  /** The grey note before the arrow ("Lista, espera, times"). */
  readonly note?: string;
  /** A longer explanation, grey, in lines under the label (a note would squeeze it beside the label). */
  readonly description?: string;
  readonly icon?: ReactNode;
  /** Drawn between the key and the value (the "G" of the login). */
  readonly valueIcon?: ReactNode;
  /** Without it the row is read only (the e-mail and the login come from the phone). */
  readonly onPress?: () => void;
  readonly accessibilityLabel?: string;
  /** The arrow of a row that opens a screen; off for "Sair". */
  readonly chevron?: boolean;
  readonly last?: boolean;
}

/** A row of 48 of screen 30 (Conta.dc.html `.r`). */
export function AccountRow({
  keyLabel,
  label,
  note,
  description,
  icon,
  valueIcon,
  onPress,
  accessibilityLabel,
  chevron = onPress !== undefined,
  last = false,
}: AccountRowProps) {
  const { colors, tokens } = useTheme();
  const { fontScale } = useWindowDimensions();
  const content = (
    <>
      {icon}
      {keyLabel === undefined ? null : (
        <Text variant="muted" style={{ flexBasis: keyColumnBasis(fontScale), flexShrink: 0 }}>
          {keyLabel}
        </Text>
      )}
      {valueIcon}
      <RowLabel
        label={label}
        description={description}
        oneLine={keyLabel !== undefined}
        hasNote={note !== undefined}
      />
      <RowNote note={note} />

      {chevron ? <ChevronRightIcon /> : null}
    </>
  );
  const style = {
    flexDirection: "row",
    alignItems: "center",
    gap: tokens.spacing.s10,
    minHeight: tokens.sizes.settingRowMin,
    paddingHorizontal: tokens.spacing.s14,
    borderBottomWidth: last ? 0 : tokens.borderWidths.thin,
    borderBottomColor: colors.borderDivider,
  } as const;
  if (onPress === undefined) {
    return (
      <View style={style} accessible accessibilityLabel={accessibilityLabel}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={style}
    >
      {content}
    </Pressable>
  );
}
