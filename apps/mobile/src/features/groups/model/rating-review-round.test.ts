import { describe, expect, test } from "vitest";

import type { MemberLevel } from "../../../services/api/sacou-api";
import { g1Members, g1Round } from "../../draw/model/draw.test.fixture";
import { cardsOf, confirmAllItems } from "../hooks/use-rating-review";
import { groupRatingsHref } from "../navigation";
import { initialRatingReviewState } from "./rating-review.reducer";

const members = g1Members();
const pendingIds = ["ana", "joao", "davi", "sofia"];
const levels: readonly MemberLevel[] = members.map((member) => ({
  memberId: member.memberId,
  adminLevel: pendingIds.includes(member.memberId) ? null : 3,
  reviewed: !pendingIds.includes(member.memberId),
  suggestedLevel: null,
}));
/** Ana and João are confirmed in this round; Davi and Sofia are pending but stayed out. */
const round = g1Round(["ana", "joao", "pedro", "lia"]);

const ids = (cards: ReturnType<typeof cardsOf>) => cards.map((card) => card.member.memberId);

describe("19b opened from the draw (criterion 68)", () => {
  test("only the pending among the confirmed of the round", () => {
    expect(ids(cardsOf(members, levels, round)).sort()).toEqual(["ana", "joao"]);
  });

  test("Confirmar todas (K) sends only those K", () => {
    const items = confirmAllItems(cardsOf(members, levels, round), initialRatingReviewState);
    expect(items.map((item) => item.memberId).sort()).toEqual(["ana", "joao"]);
  });

  test("the round not loaded (or failed): no card, never the pending of the whole group", () => {
    expect(cardsOf(members, levels, undefined)).toEqual([]);
  });

  test("without a round: every pending of the group, as before", () => {
    expect(ids(cardsOf(members, levels, null)).sort()).toEqual(pendingIds.slice().sort());
  });

  test("the route carries only the group and the round", () => {
    expect(groupRatingsHref("g", "r")).toEqual({
      pathname: "/groups/[groupId]/ratings",
      params: { groupId: "g", roundId: "r" },
    });
    expect(groupRatingsHref("g")).toEqual({
      pathname: "/groups/[groupId]/ratings",
      params: { groupId: "g" },
    });
  });
});
