import type { RoundEnd } from "../../court/ports/round-end-lookup";
import type { OtherRoundCourt } from "../../court/session/other-round-court";
import { heldByAnotherAccount, type RoundCourt } from "../../court/session/round-court";
import { hasRoundEnded } from "../../court/session/round-end";
import type { StartFromDrawError } from "../session/start-from-draw";

/** What the 08 does about a match open in another round on this device (R97, D2 and D5; R104). */
export type OtherCourtView =
  | { readonly kind: "none" }
  /** This account's, its round still on (or not known): "Abrir a partida aberta", the start stays off. */
  | { readonly kind: "open"; readonly courtSessionId: string }
  /** Its round ended and it is this account's: "Começar" asks to end it first (the sheet). */
  | {
      readonly kind: "forgotten";
      readonly courtSessionId: string;
      /** The local date of its round ("2026-11-19"), when the cache still lists it. */
      readonly localDate: string | null;
    }
  /**
   * Another account (or none) opened it: it never holds this account back, whatever its round (R104).
   * "Começar" asks to close it on this phone first, with nothing written to it (D8).
   */
  | { readonly kind: "other-account"; readonly courtSessionId: string };

/** The match the start closes first, confirmed on its sheet: one of this account, or of another. */
export type CloseFirst = Pick<
  Extract<OtherCourtView, { kind: "forgotten" | "other-account" }>,
  "kind" | "courtSessionId"
>;

const NONE: OtherCourtView = { kind: "none" };

/**
 * The decision of the 08 over the court of another round. A match of another account never blocks:
 * this account cannot open nor end it, so it is only closed here, on the sheet (R104). One of the
 * account signed in is ended from here only when its round has ended; a sample session has no round,
 * so it is always "open" (ended from its own Menu).
 */
export function otherCourtView(
  other: OtherRoundCourt | null,
  end: RoundEnd,
  now: number,
): OtherCourtView {
  if (other === null) return NONE;
  if (other.ownership !== "own") {
    return { kind: "other-account", courtSessionId: other.courtSessionId };
  }
  const ended = other.origin === null ? null : hasRoundEnded(end, now);
  if (ended !== true) return { kind: "open", courtSessionId: other.courtSessionId };
  return {
    kind: "forgotten",
    courtSessionId: other.courtSessionId,
    localDate: end.kind === "listed" ? end.localDate : null,
  };
}

/**
 * The court of this round, opened here by another account, that the last start found with nothing on
 * the server (`other-account-unsent`): the same sheet closes it (R104). `null` otherwise.
 */
export function unsentForeignCourt(
  court: RoundCourt | null,
  startError: StartFromDrawError | null,
): OtherCourtView | null {
  return startError === "other-account-unsent" && heldByAnotherAccount(court)
    ? { kind: "other-account", courtSessionId: court.courtSessionId }
    : null;
}

/**
 * The match the 08 deals with first. One of this account still open in another round keeps the start
 * off, so it comes before the court of this round another account left unsent: that one is never
 * closed for a start that would fail anyway.
 */
export function courtToSettle(
  other: OtherCourtView,
  unsentForeign: OtherCourtView | null,
): OtherCourtView {
  return other.kind === "open" ? other : (unsentForeign ?? other);
}

/** The match "Começar partida" asks about before starting, or `null` when it starts at once. */
export function closeFirstOf(other: OtherCourtView): CloseFirst | null {
  return other.kind === "forgotten" || other.kind === "other-account"
    ? { kind: other.kind, courtSessionId: other.courtSessionId }
    : null;
}

/** Whether `confirmed`, asked on a sheet before, is still the match the 08 sees now. */
export function stillToClose(other: OtherCourtView, confirmed: CloseFirst | null): boolean {
  const current = closeFirstOf(other);
  return (
    confirmed !== null &&
    current?.kind === confirmed.kind &&
    current.courtSessionId === confirmed.courtSessionId
  );
}

/** Which confirmation lies over the 08: each kind of match has its own sheet. */
export type CloseSheet = "none" | CloseFirst["kind"];

export function closeSheetOf(asked: boolean, other: OtherCourtView): CloseSheet {
  if (!asked) return "none";
  return closeFirstOf(other)?.kind ?? "none";
}
