import * as SecureStore from "expo-secure-store";

import {
  INVITE_LINK_TYPES,
  type InviteLinkStore,
} from "../features/groups/ports/invite-link-store";
import type { MemberType } from "../services/api/sacou-api";
import {
  decodeIndex,
  decodeInviteLink,
  encodeInviteLink,
  INVITE_INDEX_KEY,
  inviteKeyOf,
} from "./invite-link-codec";

/** Only on this phone, and only while it is unlocked: never in a backup (ADR 0049, D7). */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

async function readIndex(): Promise<readonly string[]> {
  return decodeIndex(await SecureStore.getItemAsync(INVITE_INDEX_KEY, OPTIONS));
}

async function writeIndex(groupIds: readonly string[]): Promise<void> {
  await SecureStore.setItemAsync(INVITE_INDEX_KEY, JSON.stringify(groupIds), OPTIONS);
}

async function dropFromIndex(groupId: string): Promise<void> {
  const index = await readIndex();
  if (index.includes(groupId)) await writeIndex(index.filter((id) => id !== groupId));
}

async function forgetKey(groupId: string, memberType: MemberType): Promise<void> {
  const key = inviteKeyOf(groupId, memberType);
  if (key !== null) await SecureStore.deleteItemAsync(key, OPTIONS);
}

/** Both keys of the group; rejects if either one could not be deleted. */
async function forgetGroup(groupId: string): Promise<void> {
  const results = await Promise.allSettled(
    INVITE_LINK_TYPES.map((memberType) => forgetKey(groupId, memberType)),
  );
  if (results.some((result) => result.status === "rejected")) {
    throw new Error("An invite key could not be deleted.");
  }
}

async function readLink(groupId: string, memberType: MemberType) {
  const key = inviteKeyOf(groupId, memberType);
  if (key === null) return null;
  try {
    return decodeInviteLink(await SecureStore.getItemAsync(key, OPTIONS));
  } catch {
    // A store the system cannot open again (a new lock screen) reads as empty: a new link is made.
    return null;
  }
}

/** An index the system cannot read again is as if empty: sign-out still goes on. */
async function readIndexOrEmpty(): Promise<readonly string[]> {
  try {
    return await readIndex();
  } catch {
    return [];
  }
}

/** The groups whose keys could not all be deleted: they stay in the index for the next sign-out. */
async function forgetAll(groupIds: readonly string[]): Promise<readonly string[]> {
  const results = await Promise.allSettled(groupIds.map(forgetGroup));
  return groupIds.filter((_, position) => results[position]?.status === "rejected");
}

/** The token in the encrypted store of the system (Keystore on Android, Keychain on iOS). */
export const secureStoreInviteLinkStore: InviteLinkStore = {
  read: readLink,
  save: async (groupId, memberType, link) => {
    const key = inviteKeyOf(groupId, memberType);
    if (key === null) return;
    // The index first: a key is never stored without `clearAll` knowing of it.
    const index = await readIndex();
    if (!index.includes(groupId)) await writeIndex([...index, groupId]);
    await SecureStore.setItemAsync(key, encodeInviteLink(link), OPTIONS);
  },
  forget: async (groupId, memberType) => {
    await forgetKey(groupId, memberType);
    // The group leaves the index only when its other link is gone too.
    const others = INVITE_LINK_TYPES.filter((type) => type !== memberType);
    const kept = await Promise.all(others.map((type) => readLink(groupId, type)));
    if (kept.every((link) => link === null)) await dropFromIndex(groupId);
  },
  remove: async (groupId) => {
    await forgetGroup(groupId);
    await dropFromIndex(groupId);
  },
  /** Tries every key and never rejects, so one stuck key does not stop the sign-out. */
  clearAll: async () => {
    const left = await forgetAll(await readIndexOrEmpty());
    try {
      if (left.length === 0) await SecureStore.deleteItemAsync(INVITE_INDEX_KEY, OPTIONS);
      else await writeIndex(left);
    } catch {
      // Nothing else to do here: the next sign-out tries again.
    }
  },
};
