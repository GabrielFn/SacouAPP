import { describe, expect, test } from "vitest";

import { ApiFailure } from "../../../services/api/api-error";
import type { MyMatches } from "../../../services/api/sacou-api";
import { myMatchesView } from "./my-matches-view";
import type { QuerySnapshot } from "./profile-view";

const REPORT: MyMatches = { year: 2026, matches: [] };

function snapshot(overrides: Partial<QuerySnapshot<MyMatches>>): QuerySnapshot<MyMatches> {
  return { status: "pending", fetchStatus: "fetching", data: undefined, error: null, ...overrides };
}

describe("the state of 'Suas partidas' (R105, criterion 8)", () => {
  test("a list in the cache shows; offline, with the strip", () => {
    const cached = snapshot({ status: "success", fetchStatus: "idle", data: REPORT });
    expect(myMatchesView(cached, true)).toEqual({ kind: "ready", report: REPORT, stale: false });
    expect(myMatchesView(cached, false)).toEqual({ kind: "ready", report: REPORT, stale: true });
  });

  test("a failed refetch keeps the list of the cache", () => {
    const kept = snapshot({
      status: "error",
      data: REPORT,
      error: new ApiFailure({ kind: "offline" }),
    });
    expect(myMatchesView(kept, false).kind).toBe("ready");
  });

  test("no cache and offline: the empty state with 'Tentar de novo'", () => {
    expect(myMatchesView(snapshot({ fetchStatus: "paused" }), false)).toEqual({
      kind: "offline-empty",
    });
    expect(
      myMatchesView(
        snapshot({ status: "error", error: new ApiFailure({ kind: "offline" }) }),
        false,
      ),
    ).toEqual({ kind: "offline-empty" });
  });

  test("no cache, fetching: loading; another failure: the error", () => {
    expect(myMatchesView(snapshot({}), true)).toEqual({ kind: "loading" });
    const failed = myMatchesView(snapshot({ status: "error", error: new Error("x") }), true);
    expect(failed).toEqual({ kind: "error", error: { kind: "unexpected", status: 0 } });
  });
});
