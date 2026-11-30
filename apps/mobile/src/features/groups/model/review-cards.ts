import type { Member, MemberLevel, MemberLevelItem, Round } from "../../../services/api/sacou-api";
import { confirmedOf } from "../../draw/model/draw-request";
import { reviewCards, reviewItem, type ReviewCard } from "./member-levels";
import { sortMembers } from "./members.selectors";
import { pendingInRound } from "./notes-entry";
import { draftOf, type RatingReviewState } from "./rating-review.reducer";

/** What each card sends now: its draft, else the suggestion, else `null` ("Não sei"). */
export function confirmAllItems(
  cards: readonly ReviewCard[],
  state: RatingReviewState,
): readonly MemberLevelItem[] {
  return cards.map((card) =>
    reviewItem(card.member.memberId, draftOf(state, card.member.memberId), card.suggestion),
  );
}

/**
 * The cards of 19b. Opened from the draw, only the pending ones among the confirmed of that round, the same
 * list the draw request sends (`confirmedOf`); until the round arrives, none, never the whole group.
 */
export function cardsOf(
  members: readonly Member[] | undefined,
  levels: readonly MemberLevel[] | undefined,
  round: Pick<Round, "going"> | undefined | null,
): readonly ReviewCard[] {
  if (members === undefined || levels === undefined || round === undefined) return [];
  const cards = reviewCards(sortMembers(members), levels);
  if (round === null) return cards;
  const inRound = new Set(
    pendingInRound(members, levels, confirmedOf(round)).map((member) => member.memberId),
  );
  return cards.filter((card) => inRound.has(card.member.memberId));
}
