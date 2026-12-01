import { describe, expect, test, vi, type Mock } from "vitest";

import { createFakeCoinFlip } from "../../../adapters/fake-coin-flip";
import { drawSettings } from "../model/draw.test.fixture";
import { initialDrawFlowState } from "../model/draw-flow.reducer";
import { g1UuidArrangement } from "../model/pre-game.test.fixture";
import { usePreGame } from "./use-pre-game";

const coin = vi.hoisted(() => ({ current: null as { flip(): "a" | "b" } | null }));

vi.mock("../../../services/services-context", () => ({
  useServices: () => ({ coinFlip: coin.current, roundEnds: { endOf: () => otherRound.end } }),
}));
vi.mock("../../court/hooks/court-runtime-context", () => ({ useCourtRuntime: () => ({}) }));
vi.mock("../../court/hooks/use-round-court", () => ({
  useRoundCourt: () => ({ status: "reading" }),
}));
interface OtherRoundFake {
  revisions: number[];
  /** What the log holds of another round: `null` while it is read. */
  court: { courtSessionId: string; ownership: string } | null;
  end: { kind: string; endsAt?: number; localDate?: string; canceled?: boolean };
}
const otherRound = vi.hoisted<OtherRoundFake>(() => ({
  revisions: [],
  court: null,
  end: { kind: "unknown" },
}));
interface StartAttempt {
  readonly check: string;
  readonly closeFirst: { readonly kind: string; readonly courtSessionId: string } | null;
}
interface MutationFake {
  isPending: boolean;
  submittedAt: number;
  data: unknown;
  variables: StartAttempt | undefined;
  mutate: Mock<(variables: StartAttempt) => void>;
}
const mutation = vi.hoisted<MutationFake>(() => ({
  isPending: false,
  submittedAt: 0,
  data: undefined,
  variables: undefined,
  mutate: vi.fn(),
}));
vi.mock("../../court/hooks/use-other-round-court", () => ({
  useOtherRoundCourt: (_roundId: string, revision: number) => {
    otherRound.revisions.push(revision);
    if (otherRound.court === null) return { status: "reading" };
    const origin = { groupId: "g1", roundId: "r-old" };
    return { status: "read", court: { ...otherRound.court, origin, openedAt: null } };
  },
}));
vi.mock("../../court/hooks/use-court-summary-lookup", () => ({
  useCourtSummaryLookup: () => ({ lookup: undefined, fetching: false, refresh: vi.fn() }),
}));
vi.mock("../../../services/api/use-online", () => ({ useOnline: () => false }));
const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("expo-router", () => ({ useRouter: () => router }));
vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({
    isPending: mutation.isPending,
    submittedAt: mutation.submittedAt,
    data: mutation.data,
    variables: mutation.variables,
    error: null,
    mutate: mutation.mutate,
  }),
}));

const FLIPS = 40;

describe("usePreGame: 'Sortear' asks the injected coin (D10)", () => {
  test("flip dispatches the side of the service, in order, never a random one", () => {
    coin.current = createFakeCoinFlip(["b"]);
    const dispatch = vi.fn();
    const model = usePreGame({
      groupId: "g1",
      roundId: "r1",
      state: initialDrawFlowState,
      dispatch,
      arrangement: g1UuidArrangement(),
      settings: drawSettings(),
      members: [],
    });
    for (let times = 0; times < FLIPS; times += 1) model.flip();
    expect(dispatch.mock.calls.map(([action]) => (action as { side: string }).side)).toEqual(
      new Array<string>(FLIPS).fill("b"),
    );
  });
});

describe("usePreGame: the other round is read again once a start settles (R97, D5)", () => {
  const input = {
    groupId: "g1",
    roundId: "r1",
    state: initialDrawFlowState,
    dispatch: vi.fn(),
    arrangement: g1UuidArrangement(),
    settings: drawSettings(),
    members: [],
  };
  const lastRevision = (): number | undefined => otherRound.revisions.at(-1);

  test("revision is 0 while a start runs and the time of the last submit once it settles", () => {
    const settledAt = 1_700_000_000_000;
    mutation.isPending = true;
    mutation.submittedAt = settledAt;
    usePreGame(input);
    expect(lastRevision()).toBe(0);

    mutation.isPending = false;
    usePreGame(input);
    expect(lastRevision()).toBe(settledAt);

    // A new start that settles later changes the revision, which makes the 08 read the log again.
    mutation.submittedAt = settledAt + 1;
    usePreGame(input);
    expect(lastRevision()).toBe(settledAt + 1);
  });
});

describe("usePreGame: the summary failed and no court is on this phone (R103, question 305)", () => {
  const input = {
    groupId: "g1",
    roundId: "r1",
    state: initialDrawFlowState,
    dispatch: vi.fn(),
    arrangement: g1UuidArrangement(),
    settings: drawSettings(),
    members: [],
  };
  const startFailedWith = (error: string, check: "read" | "skipped" = "read") => {
    mutation.isPending = false;
    mutation.data = { ok: false, error };
    mutation.variables = { closeFirst: null, check };
    mutation.mutate.mockClear();
  };
  const lastCheck = (): string | undefined => mutation.mutate.mock.lastCall?.[0].check;

  test("court-unread offers both; 'Tentar de novo' reads the summary again", () => {
    startFailedWith("court-unread");
    const model = usePreGame(input);
    expect(model.startRecovery).toBe("retry-or-start-anyway");
    model.start();
    expect(lastCheck()).toBe("read");
  });

  test("'Começar mesmo assim' starts the match without the summary", () => {
    startFailedWith("court-unread");
    const model = usePreGame(input);
    model.startAnyway();
    expect(mutation.mutate).toHaveBeenCalledTimes(1);
    expect(mutation.mutate.mock.lastCall?.[0]).toMatchObject({
      check: "skipped",
      closeFirst: null,
    });
  });

  test("no-account offers only 'Começar mesmo assim', and it starts", () => {
    startFailedWith("no-account");
    const model = usePreGame(input);
    expect(model.startRecovery).toBe("start-anyway");
    model.startAnyway();
    expect(lastCheck()).toBe("skipped");
  });

  test("no-permission offers nothing, and 'Começar mesmo assim' does not start", () => {
    startFailedWith("no-permission");
    const model = usePreGame(input);
    expect(model.startError).toBe("no-permission");
    expect(model.startRecovery).toBe("none");
    model.startAnyway();
    expect(mutation.mutate).not.toHaveBeenCalled();
  });

  test("a start that already skipped the summary and failed is not offered again", () => {
    startFailedWith("no-account", "skipped");
    const model = usePreGame(input);
    expect(model.startRecovery).toBe("none");
    model.startAnyway();
    expect(mutation.mutate).not.toHaveBeenCalled();
  });
});

describe("usePreGame: a match another account left open on this phone (R104)", () => {
  const FAR_FUTURE = Date.parse("2999-01-01T00:00:00Z");
  const ENDS: readonly (readonly [string, OtherRoundFake["end"]])[] = [
    ["not known", { kind: "unknown" }],
    ["ended", { kind: "listed", endsAt: 0, localDate: "2026-11-19", canceled: false }],
    ["still on", { kind: "listed", endsAt: FAR_FUTURE, localDate: "2999-01-01", canceled: false }],
  ];
  const FOREIGN = { kind: "other-account", courtSessionId: "old" };
  const setup = (ownership: string, end: OtherRoundFake["end"]) => {
    otherRound.court = { courtSessionId: "old", ownership };
    otherRound.end = end;
    mutation.isPending = false;
    mutation.data = undefined;
    mutation.variables = undefined;
    mutation.mutate.mockClear();
    router.push.mockClear();
    const dispatch = vi.fn();
    const model = usePreGame({
      groupId: "g1",
      roundId: "r1",
      state: initialDrawFlowState,
      dispatch,
      arrangement: g1UuidArrangement(),
      settings: drawSettings(),
      members: [],
    });
    return { model, dispatch };
  };
  const OWNERSHIPS = ["other-account", "unowned"] as const;
  const CASES = OWNERSHIPS.flatMap((ownership) =>
    ENDS.map(([name, end]) => [ownership, name, end] as const),
  );

  test.each(CASES)("%s, its round %s: the start asks, never blocks", (ownership, _name, end) => {
    const { model, dispatch } = setup(ownership, end);
    expect(model.otherCourt).toEqual(FOREIGN);
    model.start();
    expect(dispatch).toHaveBeenCalledWith({ type: "close-other-asked" });
    expect(mutation.mutate).not.toHaveBeenCalled();
    // No way from here into a court this account cannot use.
    model.openOther();
    expect(router.push).not.toHaveBeenCalled();
  });

  test.each(CASES)("%s, its round %s: confirming closes it and starts", (ownership, _name, end) => {
    const { model, dispatch } = setup(ownership, end);
    model.confirmCloseOther();
    expect(dispatch).toHaveBeenCalledWith({ type: "close-other-dismissed" });
    expect(mutation.mutate).toHaveBeenCalledTimes(1);
    expect(mutation.mutate.mock.lastCall?.[0]).toMatchObject({
      check: "read",
      closeFirst: FOREIGN,
    });
  });

  test("cancelling starts nothing", () => {
    const { model, dispatch } = setup("other-account", { kind: "unknown" });
    model.cancelCloseOther();
    expect(dispatch).toHaveBeenCalledWith({ type: "close-other-dismissed" });
    expect(mutation.mutate).not.toHaveBeenCalled();
  });

  test("'Começar mesmo assim' keeps the confirmation of the attempt that failed", () => {
    setup("other-account", { kind: "unknown" });
    mutation.data = { ok: false, error: "court-unread" };
    mutation.variables = { closeFirst: FOREIGN, check: "read" };
    const model = usePreGame({
      groupId: "g1",
      roundId: "r1",
      state: initialDrawFlowState,
      dispatch: vi.fn(),
      arrangement: g1UuidArrangement(),
      settings: drawSettings(),
      members: [],
    });
    model.startAnyway();
    expect(mutation.mutate.mock.lastCall?.[0]).toMatchObject({
      check: "skipped",
      closeFirst: FOREIGN,
    });
  });

  test("this account's match of a round still on, or not known, stays the link (R97)", () => {
    for (const end of [ENDS[0]?.[1], ENDS[2]?.[1]]) {
      const { model, dispatch } = setup("own", end ?? { kind: "unknown" });
      expect(model.otherCourt).toEqual({ kind: "open", courtSessionId: "old" });
      model.confirmCloseOther();
      expect(mutation.mutate).not.toHaveBeenCalled();
      model.openOther();
      expect(router.push).toHaveBeenCalledTimes(1);
      expect(dispatch).not.toHaveBeenCalledWith({ type: "close-other-asked" });
    }
  });

  test("this account's match of a round that ended is still ended first (R97)", () => {
    const { model, dispatch } = setup("own", ENDS[1]?.[1] ?? { kind: "unknown" });
    model.start();
    expect(dispatch).toHaveBeenCalledWith({ type: "close-other-asked" });
    model.confirmCloseOther();
    expect(mutation.mutate.mock.lastCall?.[0]).toMatchObject({
      closeFirst: { kind: "forgotten", courtSessionId: "old" },
    });
  });
});
