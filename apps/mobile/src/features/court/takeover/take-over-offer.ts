import type { GroupRole } from "../../../services/api/sacou-api";

/** The roles the API lets write the court (`WriteCourt`): the others never see "Assumir" (R103, F2). */
const COURT_WRITERS: ReadonlySet<GroupRole> = new Set(["admin", "coAdmin", "scorekeeper"]);

export function writesCourt(role: GroupRole): boolean {
  return COURT_WRITERS.has(role);
}

/**
 * Whether a blocked court offers "Assumir a quadra" (or "Assumir de volta"):
 * - `offered`: the round is known and the role of this account writes the court;
 * - `not-allowed`: the role does not (a player), so only "Sair da quadra", with a text that says why;
 * - `pending`: the round or the role is not read yet, so no button that the API could refuse.
 */
export type TakeOverOffer =
  | { readonly kind: "offered"; readonly onTakeOver: () => void }
  | { readonly kind: "not-allowed" }
  | { readonly kind: "pending" };

export function takeOverOfferOf(
  role: GroupRole | undefined,
  onTakeOver: (() => void) | null,
): TakeOverOffer {
  if (role !== undefined && !writesCourt(role)) return { kind: "not-allowed" };
  if (role === undefined || onTakeOver === null) return { kind: "pending" };
  return { kind: "offered", onTakeOver };
}

/** The action of the offer, or `null` when there is no button to draw. */
export function takeOverActionOf(offer: TakeOverOffer): (() => void) | null {
  return offer.kind === "offered" ? offer.onTakeOver : null;
}
