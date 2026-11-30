import type { Member, Round } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { ConfirmSheet } from "../../../ui/ConfirmSheet";
import type { RoundScreenModel } from "../hooks/use-round-screen";
import { holdsSpot, presenceCounts } from "../model/presence-card";
import type { RoundSettingsView } from "../model/round-detail";
import { adminPresence } from "../model/round-screen-view";
import { OrganizerPresence } from "./PresenceCard";

const { presence } = strings.rounds;

export interface AdminPresenceProps {
  readonly round: Round;
  readonly settings: RoundSettingsView | null;
  readonly members: readonly Member[];
  readonly model: RoundScreenModel;
}

/**
 * "Sua presença" of who organizes, on screen 06 (E6.12, S5): the card of screen 26 with its buttons, sent
 * through the same `model.respond` (`PUT /rounds/{roundId}/attendance/me`). Nothing while the attendance is
 * off or the round is canceled or over.
 */
export function AdminPresence({ round, settings, members, model }: AdminPresenceProps) {
  const card = adminPresence(round, settings, members, model.now);
  if (card === null || settings === null) return null;
  return (
    <OrganizerPresence
      view={card}
      counts={presenceCounts(round, settings.values)}
      going={holdsSpot(round)}
      actions={card.actions}
      pending={model.responding}
      onRespond={model.respond}
      onAskLeave={() => {
        model.dispatch({ type: "leave-asked" });
      }}
    />
  );
}

/** "Sair da lista?" of the own answer, the same confirmation as screen 26 (E6.12, criterion 31). */
export function AdminLeaveSheet({ round, settings, members, model }: AdminPresenceProps) {
  const card = adminPresence(round, settings, members, model.now);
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
