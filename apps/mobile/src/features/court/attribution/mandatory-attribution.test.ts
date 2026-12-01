import {
  getRecentPoints,
  getUnattributedPoints,
  POINT_SCORED_EVENT_TYPE,
} from "@sacou/match-engine";
import { describe, expect, test } from "vitest";

import { SAMPLE_ORANGE_LINEUP } from "../dev/sample-match.data";
import { score, startScenario, type Scenario } from "../model/screen-scenarios.test.fixture";
import { canUndoAskedPoint } from "./mandatory-undo";

const PEDRO = SAMPLE_ORANGE_LINEUP[0] ?? null;

function pendingIds(scenario: Scenario): readonly string[] {
  return getUnattributedPoints(scenario.timeline()).map(({ eventId }) => eventId);
}

function pointIds(scenario: Scenario): readonly string[] {
  const snapshot = scenario.controller.getSnapshot();
  const events = snapshot.status === "ready" ? snapshot.events : [];
  return events
    .filter(({ type }) => type === POINT_SCORED_EVENT_TYPE)
    .map(({ eventId }) => eventId);
}

/**
 * The mandatory sheet asks about `getUnattributedPoints(...)[0]`: these are the facts of the log it
 * leans on (R105, criteria 40, 43 and 44).
 */
describe("which point the mandatory sheet asks about, read from the log", () => {
  test("a point nobody answered is the one asked about; answering it clears the question", async () => {
    const scenario = await startScenario();
    await score(scenario, "a");
    const [first] = pointIds(scenario);
    expect(pendingIds(scenario)).toEqual([first]);
    await scenario.controller.dispatch({
      type: "attribute-point",
      pointEventId: first ?? "",
      authorship: { kind: "attack", author: PEDRO },
    });
    expect(pendingIds(scenario)).toEqual([]);
  });

  test("an error of the opponent is an answer, with no author", async () => {
    const scenario = await startScenario();
    await score(scenario, "a");
    const [first] = pointIds(scenario);
    await scenario.controller.dispatch({
      type: "attribute-point",
      pointEventId: first ?? "",
      authorship: { kind: "opponent-error", author: null },
    });
    expect(pendingIds(scenario)).toEqual([]);
  });

  test("DESFAZER right after the answer takes only the answer: the same point is asked again", async () => {
    const scenario = await startScenario();
    await score(scenario, "a");
    const [first] = pointIds(scenario);
    await scenario.controller.dispatch({
      type: "attribute-point",
      pointEventId: first ?? "",
      authorship: { kind: "attack", author: PEDRO },
    });
    await scenario.controller.dispatch({ type: "undo" });
    expect(pendingIds(scenario)).toEqual([first]);
    await scenario.controller.dispatch({ type: "undo" });
    expect(pendingIds(scenario)).toEqual([]);
    expect(getRecentPoints(scenario.timeline())).toEqual([]);
  });

  test("points left without an answer are asked oldest first, one at a time", async () => {
    const scenario = await startScenario();
    await score(scenario, "a");
    await score(scenario, "a");
    await score(scenario, "b");
    const [oldest, middle] = pointIds(scenario);
    expect(pendingIds(scenario)[0]).toBe(oldest);
    await scenario.controller.dispatch({
      type: "attribute-point",
      pointEventId: oldest ?? "",
      authorship: { kind: "opponent-error", author: null },
    });
    expect(pendingIds(scenario)[0]).toBe(middle);
  });
});

describe("'Desfazer ponto' on the mandatory sheet (R105)", () => {
  test("offered when the point asked about is the last action", async () => {
    const scenario = await startScenario();
    await score(scenario, "a");
    expect(canUndoAskedPoint(scenario.timeline(), pendingIds(scenario)[0] ?? null)).toBe(true);
  });

  test("not offered when newer points wait too: DESFAZER would take the newest", async () => {
    const scenario = await startScenario();
    await score(scenario, "a");
    await score(scenario, "b");
    const [oldest, newest] = pointIds(scenario);
    expect(pendingIds(scenario)[0]).toBe(oldest);
    expect(canUndoAskedPoint(scenario.timeline(), oldest ?? null)).toBe(false);
    expect(canUndoAskedPoint(scenario.timeline(), newest ?? null)).toBe(true);
  });

  test("'Outro' with an author is an answer (criterion 40)", async () => {
    const scenario = await startScenario();
    await score(scenario, "a");
    const [first] = pointIds(scenario);
    const result = await scenario.controller.dispatch({
      type: "attribute-point",
      pointEventId: first ?? "",
      authorship: { kind: "other", author: PEDRO },
    });
    expect(result.ok).toBe(true);
    expect(pendingIds(scenario)).toEqual([]);
  });

  test("not offered with no point asked about", async () => {
    const scenario = await startScenario();
    expect(canUndoAskedPoint(scenario.timeline(), null)).toBe(false);
    expect(canUndoAskedPoint(null, "any")).toBe(false);
  });
});
