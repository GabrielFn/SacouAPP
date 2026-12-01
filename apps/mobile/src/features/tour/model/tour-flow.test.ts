import { describe, expect, test } from "vitest";

import { createMemoryKeyValueStore } from "../../../adapters/memory-key-value-store";
import { createStoredTourMemory, TOUR_KEY } from "../../../adapters/stored-tour-memory";
import type { KeyValueStore } from "../../../services/query/key-value-store";
import type { TourMemory } from "../ports/tour-memory";
import {
  initialTourState,
  sameRecord,
  toRecord,
  tourReducer,
  type TourAction,
  type TourState,
} from "./tour.reducer";
import { currentStep } from "./tour.selectors";
import type { TargetRect } from "./tour-steps";

const VIEW = { window: { width: 390, height: 844 }, keyboardOpen: false };
const RECT: TargetRect = { x: 16, y: 300, width: 358, height: 56 };
const SETTLE = 0;

/** One action the way the provider handles it: the pure reducer, then the write when the record changed. */
function applyTourAction(memory: TourMemory, before: TourState, action: TourAction): TourState {
  const after = tourReducer(before, action);
  const previous = toRecord(before);
  const record = toRecord(after);
  if (previous !== null && record !== null && !sameRecord(previous, record)) {
    memory.save(record).catch(() => undefined);
  }
  return after;
}

/** Runs the actions the way the provider does, then lets the write (a promise) finish. */
async function play(
  memory: TourMemory,
  actions: readonly TourAction[],
  from: TourState = initialTourState,
): Promise<TourState> {
  const end = actions.reduce((state, action) => applyTourAction(memory, state, action), from);
  await new Promise((resolve) => setTimeout(resolve, SETTLE));
  return end;
}

async function open(memory: TourMemory): Promise<TourState> {
  return play(memory, [{ type: "loaded", record: await memory.load() }]);
}

describe("S1: the balloon of Criar grupo on the home", () => {
  test("a new account sees step 1; Próximo writes it and a new opening does not show it again", async () => {
    const store = createMemoryKeyValueStore();
    const memory = createStoredTourMemory(store);
    const first = await play(
      memory,
      [
        { type: "firstHome", groupCount: 0 },
        { type: "targetShown", step: "createGroup", rect: RECT },
      ],
      await open(memory),
    );
    expect(currentStep(first, VIEW)).toMatchObject({ step: "createGroup", number: 1 });

    const done = await play(memory, [{ type: "stepDone", step: "createGroup" }], first);
    expect(store.entries().get(TOUR_KEY)).toBe('{"v":1,"done":["createGroup"],"skipped":false}');
    expect(currentStep(done, VIEW)).toBeNull();

    const reopened = await play(
      memory,
      [
        { type: "firstHome", groupCount: 1 },
        { type: "targetShown", step: "createGroup", rect: RECT },
      ],
      await open(memory),
    );
    expect(currentStep(reopened, VIEW)).toBeNull();
  });

  test("Pular writes skipped and no step shows until the tour restarts", async () => {
    const store = createMemoryKeyValueStore();
    const memory = createStoredTourMemory(store);
    const skipped = await play(
      memory,
      [
        { type: "firstHome", groupCount: 0 },
        { type: "targetShown", step: "invite", rect: RECT },
        { type: "skipped" },
      ],
      await open(memory),
    );
    expect(store.entries().get(TOUR_KEY)).toBe('{"v":1,"done":[],"skipped":true}');
    expect(currentStep(skipped, VIEW)).toBeNull();
    const again = await play(memory, [{ type: "restarted" }], skipped);
    expect(store.entries().get(TOUR_KEY)).toBe('{"v":1,"done":[],"skipped":false}');
    expect(currentStep(again, VIEW)?.step).toBe("invite");
  });

  test("a read that fails shows no balloon; a write that fails keeps the step done in memory", async () => {
    const broken: KeyValueStore = {
      getItem: () => Promise.reject(new Error("read")),
      setItem: () => Promise.reject(new Error("write")),
      removeItem: () => Promise.resolve(),
    };
    const memory = createStoredTourMemory(broken);
    const failed = await play(memory, [{ type: "loadFailed" }]);
    expect(currentStep(play0(failed, "createGroup"), VIEW)).toBeNull();

    const ready = await play(memory, [
      { type: "loaded", record: { v: 1, done: [], skipped: false } },
      { type: "targetShown", step: "createGroup", rect: RECT },
    ]);
    expect(currentStep(ready, VIEW)?.step).toBe("createGroup");
    const next = await play(memory, [{ type: "stepDone", step: "createGroup" }], ready);
    expect(currentStep(next, VIEW)).toBeNull();
  });

  test("a veteran with no record is closed and written as skipped", async () => {
    const store = createMemoryKeyValueStore();
    const memory = createStoredTourMemory(store);
    await play(memory, [{ type: "firstHome", groupCount: 2 }], await open(memory));
    expect(store.entries().get(TOUR_KEY)).toBe('{"v":1,"done":[],"skipped":true}');
  });
});

describe("S2: Convidar para o grupo, then Nova rodada, on the group screen", () => {
  const settled: readonly TourAction[] = [
    { type: "loaded", record: { v: 1, done: ["createGroup"], skipped: false } },
    { type: "targetShown", step: "invite", rect: RECT },
    { type: "targetShown", step: "newRound", rect: { ...RECT, y: 420 } },
  ];

  test("step 2 shows first, then step 3 on the same screen after Próximo", async () => {
    const memory = createStoredTourMemory(createMemoryKeyValueStore());
    const state = await play(memory, settled);
    expect(currentStep(state, VIEW)).toMatchObject({ step: "invite", number: 2 });
    const next = await play(memory, [{ type: "stepDone", step: "invite" }], state);
    expect(currentStep(next, VIEW)).toMatchObject({ step: "newRound", number: 3 });
  });

  test("with no invite button the tour goes straight to step 3 without marking step 2", async () => {
    const memory = createStoredTourMemory(createMemoryKeyValueStore());
    const state = await play(memory, [
      settled[0] as TourAction,
      { type: "targetShown", step: "newRound", rect: RECT },
    ]);
    expect(currentStep(state, VIEW)?.step).toBe("newRound");
    expect(state.progress).toMatchObject({ done: ["createGroup"] });
  });

  test("a player gets no step 2 or 3: with no target registered there is nothing to show", async () => {
    const memory = createStoredTourMemory(createMemoryKeyValueStore());
    const state = await play(memory, [settled[0] as TourAction]);
    expect(currentStep(state, VIEW)).toBeNull();
  });

  test("step 2 shows even when step 1 was never done (another way into the group)", async () => {
    const memory = createStoredTourMemory(createMemoryKeyValueStore());
    const state = await play(memory, [
      { type: "loaded", record: { v: 1, done: [], skipped: false } },
      { type: "targetShown", step: "invite", rect: RECT },
    ]);
    expect(currentStep(state, VIEW)).toMatchObject({ step: "invite", number: 2 });
  });

  test("the lit ring follows the button when the card pushes it down", async () => {
    const memory = createStoredTourMemory(createMemoryKeyValueStore());
    const state = await play(memory, settled);
    const moved = await play(
      memory,
      [{ type: "targetShown", step: "invite", rect: { ...RECT, y: 500 } }],
      state,
    );
    expect(currentStep(moved, VIEW)?.rect.y).toBe(500);
  });
});

function play0(state: TourState, step: "createGroup"): TourState {
  return applyTourAction(createStoredTourMemory(createMemoryKeyValueStore()), state, {
    type: "targetShown",
    step,
    rect: RECT,
  });
}
