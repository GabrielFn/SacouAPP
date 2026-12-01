import type { PreGameModel } from "../hooks/use-pre-game";
import { closeSheetOf } from "../model/other-court-view";
import { CloseOtherAccountSheet } from "./CloseOtherAccountSheet";
import { CloseOtherSheet } from "./CloseOtherSheet";

export interface PreGameCloseSheetsProps {
  /** The flow of the 07 has the confirmation open over the 08. */
  readonly asked: boolean;
  readonly pre: Pick<PreGameModel, "otherCourt" | "confirmCloseOther" | "cancelCloseOther">;
}

/**
 * The confirmations "Começar partida" asks before closing a match of another round: one sheet for a
 * forgotten match of this account (R97, D5), another for a match of another account (R104).
 */
export function PreGameCloseSheets({ asked, pre }: PreGameCloseSheetsProps) {
  const sheet = closeSheetOf(asked, pre.otherCourt);
  return (
    <>
      <CloseOtherSheet
        visible={sheet === "forgotten"}
        other={pre.otherCourt}
        onConfirm={pre.confirmCloseOther}
        onCancel={pre.cancelCloseOther}
      />
      <CloseOtherAccountSheet
        visible={sheet === "other-account"}
        onConfirm={pre.confirmCloseOther}
        onCancel={pre.cancelCloseOther}
      />
    </>
  );
}
