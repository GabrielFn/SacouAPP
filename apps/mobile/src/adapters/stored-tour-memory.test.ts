import { describe, expect, test } from "vitest";

import type { KeyValueStore } from "../services/query/key-value-store";
import { createMemoryKeyValueStore } from "./memory-key-value-store";
import { createStoredTourMemory, TOUR_KEY } from "./stored-tour-memory";

const CLOSED = { v: 1, done: [], skipped: true };

describe("createStoredTourMemory", () => {
  test("no row reads as no record", async () => {
    expect(await createStoredTourMemory(createMemoryKeyValueStore()).load()).toBeNull();
  });

  test("a valid record is read back", async () => {
    const store = createMemoryKeyValueStore();
    await store.setItem(TOUR_KEY, '{"v":1,"done":["createGroup","invite"],"skipped":false}');
    expect(await createStoredTourMemory(store).load()).toEqual({
      v: 1,
      done: ["createGroup", "invite"],
      skipped: false,
    });
  });

  test("text that is not JSON, or another version, closes the tour", async () => {
    const store = createMemoryKeyValueStore();
    const memory = createStoredTourMemory(store);
    await store.setItem(TOUR_KEY, "lixo");
    expect(await memory.load()).toEqual(CLOSED);
    await store.setItem(TOUR_KEY, '{"v":2,"done":[],"skipped":false}');
    expect(await memory.load()).toEqual(CLOSED);
    await store.setItem(TOUR_KEY, "[1]");
    expect(await memory.load()).toEqual(CLOSED);
  });

  test("an unknown step id is ignored and the rest holds", async () => {
    const store = createMemoryKeyValueStore();
    await store.setItem(TOUR_KEY, '{"v":1,"done":["xyz","court"],"skipped":false}');
    expect(await createStoredTourMemory(store).load()).toEqual({
      v: 1,
      done: ["court"],
      skipped: false,
    });
  });

  test("a read that fails rejects, for the tour to close", async () => {
    const broken: KeyValueStore = {
      getItem: () => Promise.reject(new Error("db")),
      setItem: () => Promise.resolve(),
      removeItem: () => Promise.resolve(),
    };
    await expect(createStoredTourMemory(broken).load()).rejects.toThrow();
  });

  test("save writes the exact JSON of the record", async () => {
    const store = createMemoryKeyValueStore();
    await createStoredTourMemory(store).save({ v: 1, done: ["createGroup"], skipped: false });
    expect(store.entries().get(TOUR_KEY)).toBe('{"v":1,"done":["createGroup"],"skipped":false}');
  });
});
