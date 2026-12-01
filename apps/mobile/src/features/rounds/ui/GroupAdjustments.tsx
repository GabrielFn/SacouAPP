import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import type { GroupRole } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { fontFamilies } from "../../../theme/tokens.data";
import { BottomSheet } from "../../../ui/BottomSheet";
import { Button } from "../../../ui/Button";
import { ConfirmSheet } from "../../../ui/ConfirmSheet";
import { ErrorStrip } from "../../../ui/ErrorStrip";
import { ChevronRightIcon } from "../../../ui/Icons";
import { Text } from "../../../ui/Text";
import { TextField } from "../../../ui/TextField";
import { adjustmentRows, type AdjustmentRow } from "../../groups/model/group-adjustments";
import type { GroupAdjustmentsModel } from "../hooks/use-group-adjustments";
import { SectionTitle } from "./SectionTitle";

const { adjustments, rename } = strings.rounds.groupRounds;
const leaveTexts = strings.members.sheet;

export interface AdjustmentLineProps {
  readonly label: string;
  readonly value: string | null;
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
}

/** One line of the section: the whole line is the target (≥ 44), with the value and a chevron at the right. */
function AdjustmentLine({ label, value, accessibilityLabel, onPress }: AdjustmentLineProps) {
  const { colors, tokens } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing.s10,
        minHeight: tokens.sizes.settingRowMin,
        paddingHorizontal: tokens.spacing.s14,
        borderTopWidth: tokens.borderWidths.thin,
        borderTopColor: colors.borderDivider,
      }}
    >
      <Text variant="bodyStrong" style={{ flexShrink: 0 }}>
        {label}
      </Text>
      {/* The value gives way to the label: it is cut in its own box, at the end, never over the label. */}
      <View style={{ flex: 1, overflow: "hidden" }}>
        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          style={{
            textAlign: "right",
            color: colors.textMuted,
            fontFamily: fontFamilies.body600,
          }}
        >
          {value ?? ""}
        </Text>
      </View>
      <ChevronRightIcon color={colors.textMuted} />
    </Pressable>
  );
}

export interface GroupAdjustmentsProps {
  readonly role: GroupRole | undefined;
  readonly name: string | undefined;
  readonly model: GroupAdjustmentsModel;
  readonly onRules: () => void;
  readonly onLeft: () => void;
  /** What closes the section after the lines: "Excluir grupo" and "Denunciar grupo" (E6.12, S9). */
  readonly children?: ReactNode;
}

/**
 * "Ajustes do grupo" at the end of the group screen (E6.12, S4 and S9): Como jogamos, the name for who may
 * rename and "Sair do grupo", with the name sheet and the same leave confirmation as sheet 19c; then the
 * `children` (excluir and denunciar, each with its own rule of who sees it).
 */
export function GroupAdjustments({
  role,
  name,
  model,
  onRules,
  onLeft,
  children,
}: GroupAdjustmentsProps) {
  const { tokens } = useTheme();
  const { dispatch } = model;
  const lineOf = (row: AdjustmentRow) => {
    switch (row) {
      case "rules":
        return (
          <AdjustmentLine
            key={row}
            label={adjustments.rules}
            value={adjustments.rulesHint}
            accessibilityLabel={adjustments.rulesLabel}
            onPress={onRules}
          />
        );
      case "name":
        return (
          <AdjustmentLine
            key={row}
            label={adjustments.name}
            value={name ?? null}
            accessibilityLabel={adjustments.nameLabel(name ?? "")}
            onPress={() => {
              if (name !== undefined) dispatch({ type: "rename-opened", name });
            }}
          />
        );
      case "leave":
        return (
          <AdjustmentLine
            key={row}
            label={adjustments.leave}
            value={null}
            accessibilityLabel={adjustments.leave}
            onPress={() => {
              dispatch({ type: "leave-asked" });
            }}
          />
        );
    }
  };
  const rows = adjustmentRows(role);
  if (rows.length === 0) return null;
  return (
    <View style={{ gap: tokens.spacing.s10 }}>
      <SectionTitle>{adjustments.title}</SectionTitle>
      <View>{rows.map(lineOf)}</View>
      {model.leaveErrorText === null ? null : <ErrorStrip text={model.leaveErrorText} />}
      {children}
      <RenameSheet model={model} />
      <ConfirmSheet
        visible={model.state.kind === "leave"}
        title={leaveTexts.leaveConfirmTitle}
        body={leaveTexts.leaveConfirmBody}
        confirmLabel={leaveTexts.leaveConfirm}
        cancelLabel={leaveTexts.cancel}
        onConfirm={() => {
          model.leave(onLeft);
        }}
        onCancel={() => {
          dispatch({ type: "closed" });
        }}
      />
    </View>
  );
}

export interface RenameSheetProps {
  readonly model: GroupAdjustmentsModel;
}

/** The sheet "Nome do grupo": the field already filled, "Salvar" and "Cancelar" (criteria 22 and 23). */
function RenameSheet({ model }: RenameSheetProps) {
  const { state, dispatch } = model;
  const open = state.kind === "rename";
  const close = () => {
    dispatch({ type: "closed" });
  };
  return (
    <BottomSheet visible={open} title={rename.title} onClose={close}>
      <TextField
        label={rename.field}
        value={open ? state.draft : ""}
        error={open ? (state.errorText ?? undefined) : undefined}
        onChangeText={(text) => {
          dispatch({ type: "name-typed", text });
        }}
      />
      <Button
        label={rename.save}
        disabled={!model.canSave}
        busy={open && state.saving}
        onPress={model.save}
      />
      <Button label={rename.cancel} variant="link" onPress={close} />
    </BottomSheet>
  );
}
