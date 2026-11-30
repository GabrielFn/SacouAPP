import { strings } from "../../../strings/pt-BR";
import { ConfirmSheet } from "../../../ui/ConfirmSheet";
import type { RoundScreenModel } from "../hooks/use-round-screen";
import type { PresenceCardView } from "../model/presence-card";

const { presence } = strings.rounds;

export interface LeaveListSheetProps {
  readonly card: PresenceCardView | null;
  readonly model: RoundScreenModel;
}

/** "Sair da lista?" of the own answer, on screens 26 and 06 alike (E6.12, criterion 31). */
export function LeaveListSheet({ card, model }: LeaveListSheetProps) {
  return (
    <ConfirmSheet
      visible={model.state.sheet.kind === "leave"}
      title={presence.leaveTitle}
      body={card?.actions.kind === "leave" ? (card.actions.leaveBody ?? "") : ""}
      confirmLabel={presence.leaveConfirm}
      cancelLabel={presence.keep}
      onConfirm={() => {
        model.respond("notGoing");
      }}
      onCancel={() => {
        model.dispatch({ type: "sheet-closed" });
      }}
    />
  );
}
