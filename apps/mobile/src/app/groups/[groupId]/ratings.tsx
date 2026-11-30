import { useLocalSearchParams } from "expo-router";

import { RatingReviewScreen } from "../../../features/groups/ui/RatingReviewScreen";

/** Screen 19b: the draw notes to check in one group, or in one round from the draw (admins and co-admins). */
export default function GroupRatingsRoute() {
  const { groupId, roundId } = useLocalSearchParams<{ groupId: string; roundId?: string }>();
  return <RatingReviewScreen groupId={groupId} roundId={roundId ?? null} />;
}
