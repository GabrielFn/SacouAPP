import { describe, expect, test } from "vitest";

import type { RoundEnd } from "../../court/ports/round-end-lookup";
import type { OtherRoundCourt } from "../../court/session/other-round-court";
import { closeOtherBody } from "./close-other-text";
import type { RoundCourt } from "../../court/session/round-court";
import {
  closeFirstOf,
  closeSheetOf,
  courtToSettle,
  otherCourtView,
  stillToClose,
  unsentForeignCourt,
  type OtherCourtView,
} from "./other-court-view";
import { initialDrawFlowState } from "./draw-flow.reducer";
import { preGameReducer } from "./pre-game.reducer";
import { canStart, startBlocker } from "./pre-game-selectors";
import { startBlockerText, startErrorText } from "./pre-game-texts";
import { drawStrings } from "../../../strings/draw.pt-BR";

const ENDS_AT = Date.parse("2026-11-19T23:00:00Z");
const LISTED: RoundEnd = {
  kind: "listed",
  endsAt: ENDS_AT,
  localDate: "2026-11-19",
  canceled: false,
};
const OTHER: OtherRoundCourt = {
  courtSessionId: "old",
  origin: { groupId: "g1", roundId: "r-old" },
  openedAt: null,
  ownership: "own",
};

describe("otherCourtView: what the 08 does with a match of another round (R97, D2, D5)", () => {
  test("no other match, no notice", () => {
    expect(otherCourtView(null, LISTED, ENDS_AT)).toEqual({ kind: "none" });
  });

  test("its round still on: the link, never the sheet (D2)", () => {
    expect(otherCourtView(OTHER, LISTED, ENDS_AT - 1)).toEqual({
      kind: "open",
      courtSessionId: "old",
    });
  });

  test("its round not known (offline, no cache): the link, never closed here", () => {
    expect(otherCourtView(OTHER, { kind: "unknown" }, ENDS_AT)).toEqual({
      kind: "open",
      courtSessionId: "old",
    });
  });

  test("its round ended, this account's: forgotten, from the exact end on", () => {
    expect(otherCourtView(OTHER, LISTED, ENDS_AT)).toEqual({
      kind: "forgotten",
      courtSessionId: "old",
      localDate: "2026-11-19",
    });
    expect(otherCourtView(OTHER, { kind: "gone" }, ENDS_AT)).toEqual({
      kind: "forgotten",
      courtSessionId: "old",
      localDate: null,
    });
  });

  test("a sample session is always the link", () => {
    const sample: OtherRoundCourt = { ...OTHER, origin: null };
    expect(otherCourtView(sample, { kind: "gone" }, ENDS_AT).kind).toBe("open");
  });
});

describe("otherCourtView: a match of another account never holds this one back (R104)", () => {
  const FOREIGN: OtherRoundCourt = { ...OTHER, ownership: "other-account" };
  const CLOSED_HERE = { kind: "other-account", courtSessionId: "old" };
  const ENDS: readonly (readonly [string, RoundEnd, number])[] = [
    ["not known (no list in cache)", { kind: "unknown" }, ENDS_AT],
    ["ended", LISTED, ENDS_AT],
    ["ended early (gone from the list)", { kind: "gone" }, ENDS_AT - 1],
    ["canceled", { ...LISTED, canceled: true }, ENDS_AT - 1],
    ["still on", LISTED, ENDS_AT - 1],
  ];

  test.each(ENDS)("its round %s: closed here on the sheet, never a block", (_name, end, now) => {
    const view = otherCourtView(FOREIGN, end, now);
    expect(view).toEqual(CLOSED_HERE);
    expect(startBlocker(0, null, view)).toBeNull();
    expect(canStart(0, null, view)).toBe(true);
    expect(closeFirstOf(view)).toEqual(CLOSED_HERE);
  });

  test.each(ENDS)("without an owner, its round %s: the same", (_name, end, now) => {
    const view = otherCourtView({ ...OTHER, ownership: "unowned" }, end, now);
    expect(view).toEqual(CLOSED_HERE);
    expect(canStart(0, null, view)).toBe(true);
  });

  test("an account not read yet does not block either: the tap reads it again", () => {
    const view = otherCourtView({ ...OTHER, ownership: "account-pending" }, LISTED, ENDS_AT - 1);
    expect(view).toEqual(CLOSED_HERE);
    expect(canStart(0, null, view)).toBe(true);
  });

  test("a sample session of another round is this account's: still the link", () => {
    expect(otherCourtView({ ...OTHER, origin: null }, { kind: "unknown" }, ENDS_AT).kind).toBe(
      "open",
    );
  });

  test("each kind of match asks on its own sheet, and only once asked", () => {
    const foreign = otherCourtView(FOREIGN, LISTED, ENDS_AT - 1);
    const forgotten = otherCourtView(OTHER, LISTED, ENDS_AT);
    const open = otherCourtView(OTHER, LISTED, ENDS_AT - 1);
    expect(closeSheetOf(true, foreign)).toBe("other-account");
    expect(closeSheetOf(true, forgotten)).toBe("forgotten");
    expect(closeSheetOf(false, foreign)).toBe("none");
    expect(closeSheetOf(true, open)).toBe("none");
    expect(closeFirstOf(open)).toBeNull();
    expect(closeFirstOf(forgotten)).toEqual({ kind: "forgotten", courtSessionId: "old" });
  });

  test("a confirmation holds only for the same match of the same kind", () => {
    const foreign = otherCourtView(FOREIGN, LISTED, ENDS_AT);
    const confirmed = closeFirstOf(foreign);
    expect(stillToClose(foreign, confirmed)).toBe(true);
    expect(stillToClose(foreign, null)).toBe(false);
    expect(stillToClose({ kind: "none" }, confirmed)).toBe(false);
    expect(stillToClose(otherCourtView(OTHER, LISTED, ENDS_AT), confirmed)).toBe(false);
    expect(stillToClose({ kind: "other-account", courtSessionId: "another" }, confirmed)).toBe(
      false,
    );
  });
});

describe("the same account's match of another round stays as it was (R97)", () => {
  test("round still on or not known: the block and the link", () => {
    expect(startBlocker(0, null, otherCourtView(OTHER, LISTED, ENDS_AT - 1))).toBe(
      "other-round-open",
    );
    expect(startBlocker(0, null, otherCourtView(OTHER, { kind: "unknown" }, ENDS_AT))).toBe(
      "other-round-open",
    );
  });
});

describe("the start of the 08 with another round's match (R97, D2, D5)", () => {
  test("an open one blocks before the tap, with its own text", () => {
    const open = otherCourtView(OTHER, LISTED, ENDS_AT - 1);
    expect(startBlocker(0, null, open)).toBe("other-round-open");
    expect(canStart(0, null, open)).toBe(false);
    expect(startBlockerText("other-round-open")).toBe(
      "Há uma partida aberta em outra rodada. Abra e encerre pelo Menu antes de começar esta.",
    );
  });

  test("a forgotten one does not block: the start asks first", () => {
    expect(canStart(0, null, otherCourtView(OTHER, LISTED, ENDS_AT))).toBe(true);
  });

  test("the list that changed still comes first", () => {
    expect(startBlocker(1, null, otherCourtView(OTHER, LISTED, ENDS_AT - 1))).toBe("stale");
  });

  test("the sheet names the round by its date, or says it ended", () => {
    expect(closeOtherBody(otherCourtView(OTHER, LISTED, ENDS_AT))).toBe(
      "Há uma partida aberta da rodada de qui, 19/11. Encerrar a antiga e começar esta?",
    );
    expect(closeOtherBody(otherCourtView(OTHER, { kind: "gone" }, ENDS_AT))).toBe(
      "Há uma partida aberta de uma rodada que já terminou. Encerrar a antiga e começar esta?",
    );
  });
});

describe("the sheet 'Encerrar a partida antiga?' in the flow (R97, D5)", () => {
  const onPreGame = { ...initialDrawFlowState, sheet: "pre-game" as const };

  test("opens only over the 08 and goes back to it", () => {
    const asked = preGameReducer(onPreGame, { type: "close-other-asked" });
    expect(asked.sheet).toBe("close-other");
    expect(preGameReducer(asked, { type: "close-other-dismissed" }).sheet).toBe("pre-game");
  });

  test("cancelling changes nothing else, and outside the 08 nothing opens", () => {
    const asked = preGameReducer(onPreGame, { type: "close-other-asked" });
    expect(preGameReducer(asked, { type: "close-other-dismissed" })).toEqual(onPreGame);
    expect(preGameReducer(initialDrawFlowState, { type: "close-other-asked" })).toBe(
      initialDrawFlowState,
    );
  });
});

describe("the court of this round, opened here by another account (R104)", () => {
  const COURT: RoundCourt = {
    courtSessionId: "same-round",
    startedMatches: 1,
    openMatch: true,
    batch: 1,
    takenOver: false,
    refusedUnseen: false,
    unsentPoints: 0,
    ownership: "other-account",
  };
  const OWN: RoundCourt = { ...COURT, ownership: "own" };

  test("its open match does not turn the start off; this account's own still does", () => {
    expect(startBlocker(0, COURT)).toBeNull();
    expect(startBlocker(0, { ...COURT, ownership: "unowned" })).toBeNull();
    expect(startBlocker(0, OWN)).toBe("open-match");
    // The account not read yet: whose it is is not known, so it stays as this account's.
    expect(startBlocker(0, { ...COURT, ownership: "account-pending" })).toBe("open-match");
  });

  test("with nothing of it on the server, its sheet is the one of another account", () => {
    const view = unsentForeignCourt(COURT, "other-account-unsent");
    expect(view).toEqual({ kind: "other-account", courtSessionId: "same-round" });
    expect(closeSheetOf(true, view ?? { kind: "none" })).toBe("other-account");
  });

  test("any other answer of the start, or a court of this account, asks nothing", () => {
    expect(unsentForeignCourt(COURT, null)).toBeNull();
    expect(unsentForeignCourt(COURT, "other-account")).toBeNull();
    expect(unsentForeignCourt(OWN, "other-account-unsent")).toBeNull();
    expect(unsentForeignCourt(null, "other-account-unsent")).toBeNull();
  });

  test("this account's match open in another round comes before closing the unsent court", () => {
    const unsent = unsentForeignCourt(COURT, "other-account-unsent");
    const open: OtherCourtView = { kind: "open", courtSessionId: "old" };
    const settled = courtToSettle(open, unsent);
    expect(settled).toEqual(open);
    // The start stays blocked and no sheet offers to close the court of the other account.
    expect(closeFirstOf(settled)).toBeNull();
    expect(closeSheetOf(true, settled)).toBe("none");
  });

  test("with no match of this account open elsewhere, the unsent court is the one to close", () => {
    const unsent = unsentForeignCourt(COURT, "other-account-unsent");
    expect(courtToSettle({ kind: "none" }, unsent)).toEqual(unsent);
    const forgotten: OtherCourtView = { kind: "forgotten", courtSessionId: "old", localDate: null };
    expect(courtToSettle(forgotten, unsent)).toEqual(unsent);
    expect(courtToSettle(forgotten, null)).toEqual(forgotten);
  });

  test("the note of the sheet promises nothing a session without an owner cannot keep", () => {
    const { note } = drawStrings.preGame.closeOtherAccount;
    expect(note).toContain("ficam guardados neste celular");
    // Nothing ever sends a session opened without an account: no "the account that opened it sends".
    expect(note).not.toMatch(/conta que abriu|envia quando/);
  });

  test("each reason has its own words", () => {
    expect(startErrorText("other-account")).toContain("assumir a quadra");
    expect(startErrorText("other-account-unsent")).toContain("feche-a aqui");
  });
});
