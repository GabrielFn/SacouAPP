import type { CourtSessionOrigin } from "../ports/court-event-log";
import type { CourtMatchRules } from "../ports/court-match-rules";
import type { CourtRoundSettings } from "../ports/court-round-settings";

/**
 * Whether every point of the match needs an author (R105, criterion 41). The rule is read from the
 * settings of the round the first time the match is on screen and stored with it; from then on the
 * stored rule wins, so a change of the setting applies from the next match. Without an origin (a
 * sample session) there is no rule.
 */
export async function resolveAuthorRequired(
  rules: CourtMatchRules,
  settings: CourtRoundSettings,
  origin: CourtSessionOrigin | null,
  courtSessionId: string,
  matchId: string,
): Promise<boolean> {
  const stored = await rules.findAuthorRequired(courtSessionId, matchId);
  if (stored !== null) {
    return stored;
  }
  const required = origin !== null && settings.individualPointsRequired(origin);
  await rules.rememberAuthorRequired(courtSessionId, matchId, required);
  return required;
}
