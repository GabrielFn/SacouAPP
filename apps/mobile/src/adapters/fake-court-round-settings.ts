import type { CourtSessionOrigin } from "../features/court/ports/court-event-log";
import type { CourtRoundSettings } from "../features/court/ports/court-round-settings";

/**
 * The settings of the rounds a test turns "Ponto individual" on for, by round ID, and, of those,
 * the ones that also ask for an author on every point.
 */
export function createFakeCourtRoundSettings(
  roundsWithIndividualPoints: readonly string[] = [],
  roundsWithRequiredAuthor: readonly string[] = [],
): CourtRoundSettings {
  return {
    individualPoints: ({ roundId }: CourtSessionOrigin) =>
      roundsWithIndividualPoints.includes(roundId),
    individualPointsRequired: ({ roundId }: CourtSessionOrigin) =>
      roundsWithIndividualPoints.includes(roundId) && roundsWithRequiredAuthor.includes(roundId),
  };
}
