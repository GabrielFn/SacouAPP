import type { GroupRole } from "../../../services/api/sacou-api";

/** The roles the API lets write the court (`WriteCourt`): the others never see "Assumir" (R103, F2). */
const COURT_WRITERS: ReadonlySet<GroupRole> = new Set(["admin", "coAdmin", "scorekeeper"]);

export function writesCourt(role: GroupRole): boolean {
  return COURT_WRITERS.has(role);
}

/**
 * The role of this account in the group of the round, as the group query has it: a role already read
 * wins over a later error; an error with no role (not a member any more, no network and no cache) is
 * `unread`, never a wait without end.
 */
export type RoleRead =
  | { readonly status: "known"; readonly role: GroupRole }
  | { readonly status: "reading" }
  | { readonly status: "unread" };

export interface RoleQuery {
  readonly data?: { readonly role: GroupRole } | undefined;
  readonly isError: boolean;
}

export function roleReadOf(query: RoleQuery): RoleRead {
  if (query.data !== undefined) return { status: "known", role: query.data.role };
  return query.isError ? { status: "unread" } : { status: "reading" };
}

/**
 * Whether a blocked court offers "Assumir a quadra" (or "Assumir de volta"):
 * - `offered`: the round is known and the role of this account writes the court;
 * - `not-allowed`: the role does not (a player), so only "Sair da quadra", with a text that says why;
 * - `unconfirmed`: the role could not be read, so no button, and a text that does not talk of taking over;
 * - `pending`: the round or the role is not read yet, so no button that the API could refuse.
 */
export type TakeOverOffer =
  | { readonly kind: "offered"; readonly onTakeOver: () => void }
  | { readonly kind: "not-allowed" }
  | { readonly kind: "unconfirmed" }
  | { readonly kind: "pending" };

export function takeOverOfferOf(role: RoleRead, onTakeOver: (() => void) | null): TakeOverOffer {
  if (role.status === "unread") return { kind: "unconfirmed" };
  if (role.status === "reading") return { kind: "pending" };
  if (!writesCourt(role.role)) return { kind: "not-allowed" };
  return onTakeOver === null ? { kind: "pending" } : { kind: "offered", onTakeOver };
}

/** The action of the offer, or `null` when there is no button to draw. */
export function takeOverActionOf(offer: TakeOverOffer): (() => void) | null {
  return offer.kind === "offered" ? offer.onTakeOver : null;
}
