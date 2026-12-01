import type { CourtSessionOrigin } from "../ports/court-event-log";
import type { CourtMatchRules } from "../ports/court-match-rules";
import type { CourtRoundSettings } from "../ports/court-round-settings";

/**
 * The rule of a match as read: the one stored with it, one read just now from the settings of the
 * round (to be stored), or no answer yet (the round is not on the phone).
 */
export type MatchRuleReading =
  | { readonly kind: "stored"; readonly required: boolean }
  | { readonly kind: "read"; readonly required: boolean }
  | { readonly kind: "unknown" };

/**
 * Whether every point of the match needs an author (R105, criterion 41). The stored rule wins, so a
 * change of the setting applies from the next match. Without one, the settings of the round answer;
 * the caller stores that answer (`rememberMatchRule`), never this read. Without an origin (a sample
 * session) the rule is off. A round not on the phone is no answer: nothing is stored, and the court
 * reads again later, instead of keeping "off" for good.
 */
export async function readAuthorRequired(
  rules: CourtMatchRules,
  settings: CourtRoundSettings,
  origin: CourtSessionOrigin | null,
  courtSessionId: string,
  matchId: string,
): Promise<MatchRuleReading> {
  const stored = await rules.findAuthorRequired(courtSessionId, matchId);
  if (stored !== null) {
    return { kind: "stored", required: stored };
  }
  if (origin === null) {
    return { kind: "read", required: false };
  }
  const required = settings.individualPointsRequired(origin);
  return required === null ? { kind: "unknown" } : { kind: "read", required };
}

/** Stores a rule read from the settings; a stored rule, or no answer, stores nothing. */
export async function rememberMatchRule(
  rules: CourtMatchRules,
  reading: MatchRuleReading,
  courtSessionId: string,
  matchId: string,
): Promise<void> {
  if (reading.kind === "read") {
    await rules.rememberAuthorRequired(courtSessionId, matchId, reading.required);
  }
}

/** Whether the reading asks for an author; no answer yet counts as no. */
export function isAuthorRequired(reading: MatchRuleReading | undefined): boolean {
  return reading !== undefined && reading.kind !== "unknown" && reading.required;
}
