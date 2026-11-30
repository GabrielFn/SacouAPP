import { useEffect } from "react";

import type { GroupRole, Member, Round } from "../../../services/api/sacou-api";
import { canManageLevels } from "../../groups/model/member-actions";
import { pendingInRound } from "../../groups/model/notes-entry";
import { useMemberLevels } from "../../groups/queries/use-group-queries";
import type { DrawFlowAction } from "../model/draw-flow.reducer";
import { drawNotesStrip, shouldMarkPendingNotes, type DrawNotesStrip } from "../model/draw-notes";
import { confirmedOf } from "../model/draw-request";

export interface DrawNotesReads {
  readonly role: GroupRole | undefined;
  readonly round: Round | undefined;
  readonly members: readonly Member[] | undefined;
  /** The teams on screen came from the draw (not built by hand). */
  readonly drawn: boolean;
  readonly drawnWithPendingNotes: boolean;
}

/**
 * The strip of the draw notes of screen 07 (E6.12, criteria 67 and 69). The levels are asked only for who
 * can rate (ADR 0047); K is counted each render from their cache, among the confirmed of the round (the list
 * `drawRequest` sends). The reducer only learns that the teams showed with K > 0.
 */
export function useDrawNotes(
  groupId: string,
  reads: DrawNotesReads,
  dispatch: (action: DrawFlowAction) => void,
): DrawNotesStrip {
  const canRate = reads.role !== undefined && canManageLevels(reads.role);
  const levels = useMemberLevels(groupId, canRate);
  const confirmed = reads.round === undefined ? [] : confirmedOf(reads.round);
  const pending =
    reads.members === undefined || levels.data === undefined || reads.round === undefined
      ? undefined
      : pendingInRound(reads.members, levels.data, confirmed).length;
  const strip = drawNotesStrip({
    canRate,
    drawn: reads.drawn,
    pending,
    confirmed: confirmed.length,
    drawnWithPendingNotes: reads.drawnWithPendingNotes,
  });
  const mark = shouldMarkPendingNotes(strip, reads.drawnWithPendingNotes);
  useEffect(() => {
    if (mark) dispatch({ type: "pending-notes-shown" });
  }, [mark, dispatch]);
  return strip;
}
