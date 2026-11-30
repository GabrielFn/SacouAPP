import { beforeEach, describe, expect, test, vi } from "vitest";

import type { MemberType } from "../services/api/sacou-api";
import { INVITE_INDEX_KEY, inviteKeyOf } from "./invite-link-codec";
import { secureStoreInviteLinkStore } from "./secure-store-invite-link-store";

const store = vi.hoisted(() => ({
  items: new Map<string, string>(),
  writes: [] as string[],
  failingDeletes: new Set<string>(),
  failingWrites: new Set<string>(),
}));

vi.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
  getItemAsync: (key: string) => Promise.resolve(store.items.get(key) ?? null),
  setItemAsync: (key: string, value: string) => {
    if (store.failingWrites.has(key)) return Promise.reject(new Error("store locked"));
    store.writes.push(key);
    store.items.set(key, value);
    return Promise.resolve();
  },
  deleteItemAsync: (key: string) => {
    if (store.failingDeletes.has(key)) return Promise.reject(new Error("store locked"));
    store.items.delete(key);
    return Promise.resolve();
  },
}));

const GROUP_A = "group-a";
const GROUP_B = "group-b";
const LINK = { inviteId: "invite-1", token: "secret-token" };
const REGULAR_LINK = { inviteId: "invite-2", token: "other-secret-token" };

function keyOf(groupId: string, memberType: MemberType = "dropIn"): string {
  const key = inviteKeyOf(groupId, memberType);
  if (key === null) throw new Error("unsafe test id");
  return key;
}

describe("secureStoreInviteLinkStore", () => {
  beforeEach(() => {
    store.items.clear();
    store.writes = [];
    store.failingDeletes.clear();
    store.failingWrites.clear();
  });

  test("save writes the index before the token, so clearAll always knows of the key", async () => {
    await secureStoreInviteLinkStore.save(GROUP_A, "dropIn", LINK);
    expect(store.writes).toEqual([INVITE_INDEX_KEY, keyOf(GROUP_A)]);
  });

  test("a save that fails after the index leaves no token behind for clearAll to miss", async () => {
    store.failingWrites.add(keyOf(GROUP_A));
    await expect(secureStoreInviteLinkStore.save(GROUP_A, "dropIn", LINK)).rejects.toThrow();
    expect(store.items.has(keyOf(GROUP_A))).toBe(false);
    expect(store.items.get(INVITE_INDEX_KEY)).toBe(JSON.stringify([GROUP_A]));
  });

  test("clearAll tries every key and does not reject when one of them fails", async () => {
    await secureStoreInviteLinkStore.save(GROUP_A, "dropIn", LINK);
    await secureStoreInviteLinkStore.save(GROUP_B, "dropIn", LINK);
    store.failingDeletes.add(keyOf(GROUP_A));

    await expect(secureStoreInviteLinkStore.clearAll()).resolves.toBeUndefined();

    expect(store.items.has(keyOf(GROUP_B))).toBe(false);
    expect(store.items.get(INVITE_INDEX_KEY)).toBe(JSON.stringify([GROUP_A]));
  });

  test("clearAll forgets every key and the index when nothing fails", async () => {
    await secureStoreInviteLinkStore.save(GROUP_A, "dropIn", LINK);
    await secureStoreInviteLinkStore.save(GROUP_B, "dropIn", LINK);

    await secureStoreInviteLinkStore.clearAll();

    expect(store.items.size).toBe(0);
  });

  test("clearAll does not reject when the index itself cannot be deleted", async () => {
    await secureStoreInviteLinkStore.save(GROUP_A, "dropIn", LINK);
    store.failingDeletes.add(INVITE_INDEX_KEY);

    await expect(secureStoreInviteLinkStore.clearAll()).resolves.toBeUndefined();
    expect(store.items.has(keyOf(GROUP_A))).toBe(false);
  });
});

/** ADR 0090, door 3 (criterion 51): one key per type, one index entry per group. */
describe("the two links of a group", () => {
  beforeEach(() => {
    store.items.clear();
    store.writes = [];
    store.failingDeletes.clear();
    store.failingWrites.clear();
  });

  test("each type reads back its own link, under its own key", async () => {
    await secureStoreInviteLinkStore.save(GROUP_A, "dropIn", LINK);
    await secureStoreInviteLinkStore.save(GROUP_A, "regular", REGULAR_LINK);

    expect(await secureStoreInviteLinkStore.read(GROUP_A, "dropIn")).toEqual(LINK);
    expect(await secureStoreInviteLinkStore.read(GROUP_A, "regular")).toEqual(REGULAR_LINK);
    expect(store.items.get(INVITE_INDEX_KEY)).toBe(JSON.stringify([GROUP_A]));
  });

  test("a link stored under the key of before reads as the avulso one, never as the mensalista one", async () => {
    store.items.set(keyOf(GROUP_A), JSON.stringify(LINK));

    expect(await secureStoreInviteLinkStore.read(GROUP_A, "dropIn")).toEqual(LINK);
    expect(await secureStoreInviteLinkStore.read(GROUP_A, "regular")).toBeNull();
  });

  test("forgetting one type keeps the other and the index; forgetting the last drops the index entry", async () => {
    await secureStoreInviteLinkStore.save(GROUP_A, "dropIn", LINK);
    await secureStoreInviteLinkStore.save(GROUP_A, "regular", REGULAR_LINK);

    await secureStoreInviteLinkStore.forget(GROUP_A, "regular");
    expect(await secureStoreInviteLinkStore.read(GROUP_A, "dropIn")).toEqual(LINK);
    expect(store.items.get(INVITE_INDEX_KEY)).toBe(JSON.stringify([GROUP_A]));

    await secureStoreInviteLinkStore.forget(GROUP_A, "dropIn");
    expect(store.items.get(INVITE_INDEX_KEY)).toBe(JSON.stringify([]));
  });

  test("remove forgets both links of the group", async () => {
    await secureStoreInviteLinkStore.save(GROUP_A, "dropIn", LINK);
    await secureStoreInviteLinkStore.save(GROUP_A, "regular", REGULAR_LINK);

    await secureStoreInviteLinkStore.remove(GROUP_A);

    expect(store.items.has(keyOf(GROUP_A))).toBe(false);
    expect(store.items.has(keyOf(GROUP_A, "regular"))).toBe(false);
  });

  test("sign-out deletes both keys of every group", async () => {
    await secureStoreInviteLinkStore.save(GROUP_A, "dropIn", LINK);
    await secureStoreInviteLinkStore.save(GROUP_A, "regular", REGULAR_LINK);
    await secureStoreInviteLinkStore.save(GROUP_B, "regular", REGULAR_LINK);

    await secureStoreInviteLinkStore.clearAll();

    expect(store.items.size).toBe(0);
  });

  test("a mensalista key that cannot be deleted keeps the group in the index for the next sign-out", async () => {
    await secureStoreInviteLinkStore.save(GROUP_A, "regular", REGULAR_LINK);
    store.failingDeletes.add(keyOf(GROUP_A, "regular"));

    await secureStoreInviteLinkStore.clearAll();

    expect(store.items.get(INVITE_INDEX_KEY)).toBe(JSON.stringify([GROUP_A]));
  });
});
