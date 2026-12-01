import { onlineManager, QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, test, vi } from "vitest";

import { courtSummaryQuery } from "./use-court-summary";

const ORIGIN = { groupId: "g-1", roundId: "r-1" };
const OFFLINE_ANSWER = { status: "failed", reason: "offline" } as const;

afterEach(() => {
  onlineManager.setOnline(true);
});

describe("the court summary query (R103, F3)", () => {
  test("reads even when TanStack takes the phone as offline: the reader answers offline itself", async () => {
    onlineManager.setOnline(false);
    const read = vi.fn(() => Promise.resolve(OFFLINE_ANSWER));
    const client = new QueryClient();
    const observer = new QueryObserver(client, courtSummaryQuery(ORIGIN, read));
    const unsubscribe = observer.subscribe(() => undefined);

    await vi.waitFor(() => {
      expect(observer.getCurrentResult().data).toEqual(OFFLINE_ANSWER);
    });
    expect(observer.getCurrentResult().fetchStatus).not.toBe("paused");
    expect(read).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});
