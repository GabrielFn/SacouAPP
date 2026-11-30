import { strings } from "../../../strings/pt-BR";
import { dateSubtitle } from "../../rounds/model/round-dates";
import type { RatingReviewModel } from "../hooks/use-rating-review";

const texts = strings.ratings.review;

/** What the screen can show yet: nothing for Placar and Jogador, a wait, or the cards. */
export type ReviewGate =
  | { readonly kind: "forbidden" }
  | { readonly kind: "waiting"; readonly failure: Error | null }
  | { readonly kind: "ready" };

/**
 * Opened from the draw, the round is one more read: until its list arrives nothing is listed, and if it
 * fails the error shows, never the pending of the whole group (criterion 68).
 */
export function reviewGate(model: RatingReviewModel): ReviewGate {
  if (model.group.data !== undefined && !model.allowed) return { kind: "forbidden" };
  const reads = readsOf(model);
  const loaded = reads.every((read) => read.data !== undefined);
  const failure = reads.find((read) => read.error !== null)?.error ?? null;
  return loaded ? { kind: "ready" } : { kind: "waiting", failure };
}

interface Read {
  readonly data: unknown;
  readonly error: Error | null;
}

/** Every read the cards need: the group, its members, the levels and, from the draw, the round. */
function readsOf({ group, members, levels, round }: RatingReviewModel): readonly Read[] {
  return round === null ? [group, members, levels] : [group, members, levels, round];
}

/** "Racha de terça · membros", or "Racha de terça · rodada de ter 3/12" when opened from the draw. */
export function reviewHeader(model: RatingReviewModel): string {
  const name = model.group.data?.name ?? "";
  const localDate = model.round?.data?.localDate;
  return localDate === undefined
    ? texts.header(name)
    : texts.roundHeader(name, dateSubtitle(localDate).toLowerCase());
}
