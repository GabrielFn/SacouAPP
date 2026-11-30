import type { MemberType } from "../../../services/api/sacou-api";

/** The two types a group's link can have: the two links a phone may keep for a group, and the two it forgets. */
export const INVITE_LINK_TYPES: readonly MemberType[] = ["dropIn", "regular"];

/** The invite this phone created for a group and a type: the token is shown again without asking the server. */
export interface StoredInviteLink {
  readonly inviteId: string;
  readonly token: string;
}

/**
 * Where the token of an invite lives on the phone, and the only place (ADR 0049, D7): never the query
 * cache, a reducer, a route parameter nor a log. The real one is the encrypted store of the system. One
 * link per group and type (ADR 0090, door 3), so switching the type on screen 19d never makes a new one.
 */
export interface InviteLinkStore {
  read(groupId: string, memberType: MemberType): Promise<StoredInviteLink | null>;
  save(groupId: string, memberType: MemberType, link: StoredInviteLink): Promise<void>;
  /** Forgets the link of one type; the other one stays. */
  forget(groupId: string, memberType: MemberType): Promise<void>;
  /** Forgets both links of the group (left it, lost the power to invite, deleted it). */
  remove(groupId: string): Promise<void>;
  /** Sign-out forgets every group's links (`clearSession`). */
  clearAll(): Promise<void>;
}
