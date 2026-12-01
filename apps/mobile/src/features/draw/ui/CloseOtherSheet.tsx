import { strings } from "../../../strings/pt-BR";
import { closeOtherBody } from "../model/close-other-text";
import type { OtherCourtView } from "../model/other-court-view";
import { CloseConfirmSheet } from "./CloseConfirmSheet";

const { closeOther: texts } = strings.draw.preGame;

export interface CloseOtherSheetProps {
  readonly visible: boolean;
  readonly other: OtherCourtView;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

/**
 * "Encerrar a partida antiga?" over the 08 (R97, D5): the match forgotten in a round that already
 * ended is ended by hand and closed, and then this one starts. Its points keep being sent.
 */
export function CloseOtherSheet({ visible, other, onConfirm, onCancel }: CloseOtherSheetProps) {
  return (
    <CloseConfirmSheet
      visible={visible}
      texts={texts}
      body={closeOtherBody(other)}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
