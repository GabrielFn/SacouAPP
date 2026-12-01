import { describe, expect, test } from "vitest";

import { POINT_COOLDOWN_MS } from "../court.data";
import {
  acceptsSheetTouch,
  attributionSheetReducer,
  INITIAL_ATTRIBUTION_SHEET,
  type AttributionSheetAction,
  type AttributionSheetState,
} from "./attribution-sheet.reducer";

const SHOWN_AT = 10_000;

function run(...actions: readonly AttributionSheetAction[]): AttributionSheetState {
  return actions.reduce(attributionSheetReducer, INITIAL_ATTRIBUTION_SHEET);
}

const shown: AttributionSheetAction = { type: "point-shown", pointEventId: "p1", at: SHOWN_AT };

describe("the sheet of the mandatory author (R105, criteria 39 and 45)", () => {
  test("a close with nothing picked asks for the type and the player", () => {
    expect(run(shown, { type: "close-attempted" }).warning).toBe("choose-kind-and-author");
  });

  test("a close with the type picked asks only for the player", () => {
    const state = run(shown, { type: "kind-chosen", kind: "block" }, { type: "close-attempted" });
    expect(state.warning).toBe("choose-author");
    expect(state.kind).toBe("block");
  });

  test("a player tapped with no type picked asks for both", () => {
    expect(run(shown, { type: "author-attempted-without-kind" }).warning).toBe(
      "choose-kind-and-author",
    );
  });

  test("picking a type takes the warning away, and so does changing the type", () => {
    const warned = run(shown, { type: "close-attempted" });
    const picked = attributionSheetReducer(warned, { type: "kind-chosen", kind: "ace" });
    expect(picked.warning).toBeNull();
    expect(attributionSheetReducer(picked, { type: "kind-chosen", kind: "other" }).kind).toBe(
      "other",
    );
  });

  test("a refusal of the engine replaces the warning", () => {
    const state = run(shown, { type: "close-attempted" }, { type: "command-refused", text: "x" });
    expect(state).toMatchObject({ warning: null, refusal: "x" });
  });

  test("showing the same point again keeps what was done; another point starts over", () => {
    const picked = run(shown, { type: "kind-chosen", kind: "ace" });
    expect(attributionSheetReducer(picked, { ...shown, at: SHOWN_AT + 5 })).toBe(picked);
    const next = attributionSheetReducer(picked, {
      type: "point-shown",
      pointEventId: "p2",
      at: SHOWN_AT + 900,
    });
    expect(next).toMatchObject({ pointEventId: "p2", kind: null, shownAt: SHOWN_AT + 900 });
  });

  test("when no point is asked about, what was done on the last one is forgotten", () => {
    const picked = run(shown, { type: "kind-chosen", kind: "ace" });
    expect(attributionSheetReducer(picked, { type: "point-cleared" })).toEqual(
      INITIAL_ATTRIBUTION_SHEET,
    );
  });

  test("touches wait 700 ms after the point: 699 is ignored, 700 is accepted", () => {
    const state = run(shown);
    expect(acceptsSheetTouch(state, SHOWN_AT + POINT_COOLDOWN_MS - 1)).toBe(false);
    expect(acceptsSheetTouch(state, SHOWN_AT + POINT_COOLDOWN_MS)).toBe(true);
  });

  test("before the sheet is shown nothing is accepted", () => {
    expect(acceptsSheetTouch(INITIAL_ATTRIBUTION_SHEET, SHOWN_AT)).toBe(false);
  });

  test("'Outro' is a type like the others: picked, a close asks only for the player", () => {
    const state = run(shown, { type: "kind-chosen", kind: "other" }, { type: "close-attempted" });
    expect(state.warning).toBe("choose-author");
  });

  test("a close attempt never forgets the type nor the point", () => {
    const state = run(shown, { type: "kind-chosen", kind: "ace" }, { type: "close-attempted" });
    expect(state).toMatchObject({ pointEventId: "p1", kind: "ace", shownAt: SHOWN_AT });
  });

  test("the cooldown is measured from the first showing, not from a redraw", () => {
    const state = run(shown, { type: "point-shown", pointEventId: "p1", at: SHOWN_AT + 600 });
    expect(acceptsSheetTouch(state, SHOWN_AT + POINT_COOLDOWN_MS - 1)).toBe(false);
    expect(acceptsSheetTouch(state, SHOWN_AT + POINT_COOLDOWN_MS)).toBe(true);
  });

  test("another point restarts the cooldown", () => {
    const state = run(shown, { type: "point-shown", pointEventId: "p2", at: SHOWN_AT + 5_000 });
    expect(acceptsSheetTouch(state, SHOWN_AT + 5_000 + POINT_COOLDOWN_MS - 1)).toBe(false);
  });
});
