import type { CourtSessionTimeline } from "@sacou/match-engine";
import { useMemo } from "react";

import { asksOverTheCourt } from "../attribution/scored-point";
import type { AttributionSheetModel } from "../attribution/attribution-selectors";
import type { PlayCommand } from "../session/command-drafts";
import type { CommandResult } from "../session/court-session-controller";
import { useAttributionSheet, type AttributionSheetHandle } from "./use-attribution-sheet";
import { useAuthorRequired } from "./use-author-required";
import { useIndividualPoints } from "./use-individual-points";
import {
  useMandatoryAttribution,
  type MandatoryAttributionHandle,
} from "./use-mandatory-attribution";

export interface CourtAttribution {
  /** "Ponto individual" of the round: a point is followed by "De quem foi?". */
  readonly individualPoints: boolean;
  /** Whether a point opens the optional sheet (the mandatory one is read from the log instead). */
  readonly asksAfterPoint: boolean;
  /** The optional sheet (screen 31) over the court, or `null`. */
  readonly optionalSheet: AttributionSheetModel | null;
  readonly optional: AttributionSheetHandle;
  /** The sheet of the group that asks for an author on every point (R105). */
  readonly mandatory: MandatoryAttributionHandle;
  /** The press of the back button while the mandatory sheet is open, else `undefined`. */
  readonly onBackAttempt: (() => void) | undefined;
}

/**
 * Both variants of "De quem foi?" for the court route: the optional sheet, opened by a point and
 * closed by "Pular", and the mandatory one of R105, derived from the points nobody answered. At most
 * one of them is ever in front, depending on the rule the match started with.
 */
export function useCourtAttribution(
  timeline: CourtSessionTimeline | null,
  dispatch: (command: PlayCommand) => Promise<CommandResult>,
): CourtAttribution {
  const individualPoints = useIndividualPoints();
  const authorRequired = useAuthorRequired(timeline, individualPoints);
  const optional = useAttributionSheet(timeline, dispatch);
  const mandatory = useMandatoryAttribution(timeline, dispatch, authorRequired);
  const sheet = optional.model;
  const optionalSheet = useMemo(
    () =>
      !authorRequired &&
      timeline !== null &&
      sheet !== null &&
      asksOverTheCourt(timeline, sheet.pointEventId)
        ? sheet
        : null,
    [authorRequired, timeline, sheet],
  );
  return {
    individualPoints,
    asksAfterPoint: individualPoints && !authorRequired,
    optionalSheet,
    optional,
    mandatory,
    onBackAttempt: mandatory.model === null ? undefined : mandatory.onCloseAttempt,
  };
}
