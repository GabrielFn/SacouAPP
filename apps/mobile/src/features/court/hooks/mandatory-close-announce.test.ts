import { describe, expect, test } from "vitest";

import { createFakeScreenReaderAnnouncer } from "../../../adapters/fake-screen-reader-announcer";
import { strings } from "../../../strings/pt-BR";
import {
  attributionSheetReducer,
  INITIAL_ATTRIBUTION_SHEET,
} from "../attribution/attribution-sheet.reducer";
import { announceCloseWarning } from "./use-mandatory-attribution";

const { mandatory } = strings.courtPlayers.attribution;

describe("each attempt to close the mandatory sheet is read out (R105)", () => {
  test("the first warning is left to the live region; the same warning again is announced", () => {
    const screenReader = createFakeScreenReaderAnnouncer();
    const shown = attributionSheetReducer(INITIAL_ATTRIBUTION_SHEET, {
      type: "point-shown",
      pointEventId: "p1",
      at: 0,
    });
    announceCloseWarning(screenReader, shown);
    const warned = attributionSheetReducer(shown, { type: "close-attempted" });
    announceCloseWarning(screenReader, warned);
    expect(screenReader.announced()).toEqual([mandatory.warningChooseKindAndAuthor]);
  });

  test("with a type picked, a repeated attempt tells only the author is missing", () => {
    const screenReader = createFakeScreenReaderAnnouncer();
    const shown = attributionSheetReducer(INITIAL_ATTRIBUTION_SHEET, {
      type: "point-shown",
      pointEventId: "p1",
      at: 0,
    });
    const picked = attributionSheetReducer(shown, { type: "kind-chosen", kind: "attack" });
    announceCloseWarning(screenReader, picked);
    expect(screenReader.announced()).toEqual([]);
    announceCloseWarning(
      screenReader,
      attributionSheetReducer(picked, { type: "close-attempted" }),
    );
    expect(screenReader.announced()).toEqual([mandatory.warningChooseAuthor]);
  });
});
