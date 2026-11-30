import { strings } from "../../../strings/pt-BR";
import { dateSubtitle } from "../../rounds/model/round-dates";

const texts = strings.ratings.review;

interface Read {
  readonly data: unknown;
  readonly error: Error | null;
}

/** The reads of 19b the gate and the header look at; the hook's model satisfies it. */
export interface ReviewReads {
  readonly group: {
    readonly data: { readonly name: string } | undefined;
    readonly error: Error | null;
  };
  readonly members: Read;
  readonly levels: Read;
  /** The round of the draw; `null` for the whole group. */
  readonly round: {
    readonly data: { readonly localDate: string } | undefined;
    readonly error: Error | null;
  } | null;
  readonly allowed: boolean;
}

/** What the screen can show yet: nothing for Placar and Jogador, a wait, or the cards. */
export type ReviewGate =
  | { readonly kind: "forbidden" }
  | { readonly kind: "waiting"; readonly failure: Error | null }
  | { readonly kind: "ready" };

/**
 * Opened from the draw, the round is one more read: until its list arrives nothing is listed, and if it
 * fails the error shows, never the pending of the whole group (criterion 68).
 */
export function reviewGate(model: ReviewReads): ReviewGate {
  if (model.group.data !== undefined && !model.allowed) return { kind: "forbidden" };
  const reads = readsOf(model);
  const loaded = reads.every((read) => read.data !== undefined);
  const failure = reads.find((read) => read.error !== null)?.error ?? null;
  return loaded ? { kind: "ready" } : { kind: "waiting", failure };
}

/** Every read the cards need: the group, its members, the levels and, from the draw, the round. */
function readsOf({ group, members, levels, round }: ReviewReads): readonly Read[] {
  return round === null ? [group, members, levels] : [group, members, levels, round];
}

/** "Racha de terça · membros", or "Racha de terça · rodada de qui 3/12" when opened from the draw. */
export function reviewHeader(model: ReviewReads): string {
  const name = model.group.data?.name ?? "";
  const localDate = model.round?.data?.localDate;
  return localDate === undefined
    ? texts.header(name)
    : texts.roundHeader(name, dateSubtitle(localDate).toLowerCase());
}
