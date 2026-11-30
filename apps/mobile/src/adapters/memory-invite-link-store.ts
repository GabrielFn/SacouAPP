import type { InviteLinkStore, StoredInviteLink } from "../features/groups/ports/invite-link-store";
import type { MemberType } from "../services/api/sacou-api";

export interface MemoryInviteLinkStore extends InviteLinkStore {
  /** What is stored now, by slot: the group ID for the avulso link, `<groupId>.regular` for the mensalista one. */
  readonly snapshot: () => Readonly<Record<string, StoredInviteLink>>;
  /** Every call in order, by name and slot, never with the token. */
  readonly calls: () => readonly string[];
}

/** The slot of a group's link of one type, the same split as the keys of the real store (ADR 0090, door 3). */
export function memorySlotOf(groupId: string, memberType: MemberType): string {
  return memberType === "regular" ? `${groupId}.regular` : groupId;
}

/** The fake of the tests: the same contract, in memory. */
export function createMemoryInviteLinkStore(
  initial: Readonly<Record<string, StoredInviteLink>> = {},
): MemoryInviteLinkStore {
  const links = { value: initial };
  const log = { value: [] as readonly string[] };
  const record = (call: string) => {
    log.value = [...log.value, call];
  };
  const without = (slots: readonly string[]) => {
    links.value = Object.fromEntries(
      Object.entries(links.value).filter(([slot]) => !slots.includes(slot)),
    );
  };
  return {
    read: (groupId, memberType) => {
      const slot = memorySlotOf(groupId, memberType);
      record(`read:${slot}`);
      return Promise.resolve(links.value[slot] ?? null);
    },
    save: (groupId, memberType, link) => {
      const slot = memorySlotOf(groupId, memberType);
      record(`save:${slot}`);
      links.value = { ...links.value, [slot]: link };
      return Promise.resolve();
    },
    forget: (groupId, memberType) => {
      const slot = memorySlotOf(groupId, memberType);
      record(`forget:${slot}`);
      without([slot]);
      return Promise.resolve();
    },
    remove: (groupId) => {
      record(`remove:${groupId}`);
      without([memorySlotOf(groupId, "dropIn"), memorySlotOf(groupId, "regular")]);
      return Promise.resolve();
    },
    clearAll: () => {
      record("clearAll");
      links.value = {};
      return Promise.resolve();
    },
    snapshot: () => links.value,
    calls: () => log.value,
  };
}
