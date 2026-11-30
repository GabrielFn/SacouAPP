import { View } from "react-native";

import type { GroupRole } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { BottomSheet } from "../../../ui/BottomSheet";
import { Button } from "../../../ui/Button";
import { ErrorStrip } from "../../../ui/ErrorStrip";
import { Text } from "../../../ui/Text";
import { TextField } from "../../../ui/TextField";
import { useDeleteGroup, type DeleteGroupModel } from "../hooks/use-delete-group";
import { canDeleteGroup } from "../model/delete-group";

const texts = strings.deleteGroup;

export interface DeleteGroupRowProps {
  readonly onPress: () => void;
}

/** "Excluir grupo" in "Ajustes do grupo" of the group screen (E6.10, criterion 12; E6.12, S9), with its help under it. */
export function DeleteGroupRow({ onPress }: DeleteGroupRowProps) {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.s }}>
      <Button label={texts.action} variant="dangerOutline" onPress={onPress} />
      <Text variant="muted" style={{ textAlign: "center" }}>
        {texts.actionHelp}
      </Text>
    </View>
  );
}

export interface DeleteGroupDialogProps {
  readonly groupName: string;
  readonly deletion: DeleteGroupModel;
}

/**
 * The confirmation (criteria 13 to 19): what goes away, the name to type and the red button, off until the name
 * confirms and while the call is on its way. Mounted only while open, so it starts empty each time.
 */
export function DeleteGroupDialog({ groupName, deletion }: DeleteGroupDialogProps) {
  if (deletion.dialog.kind === "closed") return null;
  return (
    <BottomSheet visible title={texts.title(groupName)} onClose={deletion.close}>
      <Text variant="muted">{texts.body}</Text>
      <TextField
        label={texts.confirmLabel}
        placeholder={groupName}
        value={deletion.dialog.typed}
        onChangeText={deletion.type}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
      />
      {deletion.errorText !== null ? <ErrorStrip text={deletion.errorText} /> : null}
      <Button
        label={texts.confirm}
        variant="danger"
        disabled={!deletion.canConfirm}
        busy={deletion.pending}
        onPress={deletion.confirm}
      />
      <Button
        label={texts.cancel}
        variant="outline"
        disabled={deletion.pending}
        onPress={deletion.close}
      />
    </BottomSheet>
  );
}

export interface DeleteGroupSectionProps {
  readonly groupId: string;
  readonly groupName: string;
  readonly role: GroupRole;
  /** After the deletion, or the 404 of a group already gone: the screen goes to the list of groups. */
  readonly onDeleted: () => void;
}

/** "Ajustes do grupo" for the admin: the line and, while it is open, the dialog. Nothing for the other roles. */
export function DeleteGroupSection({
  groupId,
  groupName,
  role,
  onDeleted,
}: DeleteGroupSectionProps) {
  const deletion = useDeleteGroup(groupId, groupName, onDeleted);
  if (!canDeleteGroup(role)) return null;
  return (
    <>
      <DeleteGroupRow onPress={deletion.open} />
      <DeleteGroupDialog groupName={groupName} deletion={deletion} />
    </>
  );
}
