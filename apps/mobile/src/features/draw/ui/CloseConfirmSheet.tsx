import { BottomSheet } from "../../../ui/BottomSheet";
import { Button } from "../../../ui/Button";
import { Text } from "../../../ui/Text";

export interface CloseConfirmTexts {
  readonly title: string;
  readonly note: string;
  readonly confirm: string;
  readonly cancel: string;
}

export interface CloseConfirmSheetProps {
  readonly visible: boolean;
  readonly texts: CloseConfirmTexts;
  /** The question of the sheet: which match is closed before this one starts. */
  readonly body: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

/** The layout of the confirmations "Começar partida" asks over the 08 (R97, D5; R104). */
export function CloseConfirmSheet({
  visible,
  texts,
  body,
  onConfirm,
  onCancel,
}: CloseConfirmSheetProps) {
  return (
    <BottomSheet visible={visible} title={texts.title} closeLabel={texts.cancel} onClose={onCancel}>
      <Text variant="body">{body}</Text>
      <Text variant="muted">{texts.note}</Text>
      <Button label={texts.confirm} onPress={onConfirm} />
      <Button label={texts.cancel} variant="secondary" onPress={onCancel} />
    </BottomSheet>
  );
}
