import { strings } from "../../../strings/pt-BR";
import { BottomSheet } from "../../../ui/BottomSheet";
import { Button } from "../../../ui/Button";
import { Text } from "../../../ui/Text";

const { closeOtherAccount: texts } = strings.draw.preGame;

export interface CloseOtherAccountSheetProps {
  readonly visible: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

/**
 * "Fechar a partida de outra conta?" over the 08 (R104): the match another account left open on this
 * phone is closed here, with nothing written to it, and then this one starts. Its points stay stored.
 */
export function CloseOtherAccountSheet({
  visible,
  onConfirm,
  onCancel,
}: CloseOtherAccountSheetProps) {
  return (
    <BottomSheet visible={visible} title={texts.title} closeLabel={texts.cancel} onClose={onCancel}>
      <Text variant="body">{texts.body}</Text>
      <Text variant="muted">{texts.note}</Text>
      <Button label={texts.confirm} onPress={onConfirm} />
      <Button label={texts.cancel} variant="secondary" onPress={onCancel} />
    </BottomSheet>
  );
}
