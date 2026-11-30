import type { Member, Round } from "../../../services/api/sacou-api";
import type { RoundScreenModel } from "../hooks/use-round-screen";
import { holdsSpot, presenceCounts } from "../model/presence-card";
import type { RoundSettingsView } from "../model/round-detail";
import { adminPresence } from "../model/round-screen-view";
import { LeaveListSheet } from "./LeaveListSheet";
import { OrganizerPresence } from "./PresenceCard";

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

/** "Sair da lista?" of the own answer on screen 06, with the body the card of who organizes gives. */
export function AdminLeaveSheet({ round, settings, members, model }: AdminPresenceProps) {
  return <LeaveListSheet card={adminPresence(round, settings, members, model.now)} model={model} />;
}
