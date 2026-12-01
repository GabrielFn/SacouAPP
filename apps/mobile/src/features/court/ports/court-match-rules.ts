/**
 * The rule each match of a court session started with, kept on the phone outside the event stream
 * (R105 S6, criterion 41): a change of the setting in the middle of a match applies from the next one,
 * and the rule survives closing the app.
 */
export interface CourtMatchRules {
  /** Whether every point of the match needs an author; `null` when the match has no rule stored yet. */
  findAuthorRequired(courtSessionId: string, matchId: string): Promise<boolean | null>;
  /** Stores the rule of the match unless it has one already (the first answer stands). */
  rememberAuthorRequired(
    courtSessionId: string,
    matchId: string,
    required: boolean,
  ): Promise<void>;
}
