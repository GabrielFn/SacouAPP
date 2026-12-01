import { describe, expect, test, vi } from "vitest";

import { drawSettings } from "../model/draw.test.fixture";
import { initialDrawFlowState } from "../model/draw-flow.reducer";
import { g1UuidArrangement } from "../model/pre-game.test.fixture";
import { usePreGame } from "./use-pre-game";

interface Options {
  onSuccess: (result: unknown) => void;
}
const captured = vi.hoisted<{ options: unknown }>(() => ({ options: null }));
const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));

vi.mock("../../../services/services-context", () => ({
  useServices: () => ({
    coinFlip: { flip: () => "a" },
    roundEnds: { endOf: () => ({ kind: "unknown" }) },
  }),
}));
vi.mock("../../court/hooks/court-runtime-context", () => ({ useCourtRuntime: () => ({}) }));
vi.mock("../../court/hooks/use-round-court", () => ({
  useRoundCourt: () => ({ status: "reading" }),
}));
vi.mock("../../court/hooks/use-other-round-court", () => ({
  useOtherRoundCourt: () => ({ status: "reading" }),
}));
vi.mock("../../court/hooks/use-court-summary-lookup", () => ({
  useCourtSummaryLookup: () => ({ lookup: undefined, fetching: false, refresh: vi.fn() }),
}));
vi.mock("../../../services/api/use-online", () => ({ useOnline: () => false }));
vi.mock("expo-router", () => ({ useRouter: () => router }));
vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: unknown) => {
    captured.options = options;
    return {
      isPending: false,
      submittedAt: 0,
      data: undefined,
      variables: undefined,
      error: null,
      mutate: vi.fn(),
    };
  },
}));

function useSetup() {
  const dispatch = vi.fn();
  usePreGame({
    groupId: "g1",
    roundId: "r1",
    state: initialDrawFlowState,
    dispatch,
    arrangement: g1UuidArrangement(),
    settings: drawSettings(),
    members: [],
  });
  return { dispatch, onSuccess: (captured.options as Options).onSuccess };
}

describe("the start settles with the court of another account unsent (R104)", () => {
  test("other-account-unsent opens the sheet to close it here", () => {
    const { dispatch, onSuccess } = useSetup();
    onSuccess({ ok: false, error: "other-account-unsent" });
    expect(dispatch).toHaveBeenCalledWith({ type: "close-other-asked" });
    expect(router.replace).not.toHaveBeenCalled();
  });

  test.each(["failed", "court-unread", "other-account", "close-other-failed", "no-account"])(
    "%s does not open the sheet",
    (error) => {
      const { dispatch, onSuccess } = useSetup();
      onSuccess({ ok: false, error });
      expect(dispatch).not.toHaveBeenCalled();
    },
  );

  test("a started court goes to the court, no sheet", () => {
    const { dispatch, onSuccess } = useSetup();
    onSuccess({ ok: true, value: { kind: "court", courtSessionId: "s1" } });
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
