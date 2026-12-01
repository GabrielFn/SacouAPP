import { strings } from "../../../strings/pt-BR";
import { CloseConfirmSheet } from "./CloseConfirmSheet";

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
export function CloseOtherAccountSheet(props: CloseOtherAccountSheetProps) {
  return <CloseConfirmSheet {...props} texts={texts} body={texts.body} />;
}
