import { Text } from "../../../ui/Text";
import { useMyMatches } from "../hooks/use-my-matches";
import { trendOf } from "../model/trend";

/** The trend of the last rounds under the numbers of "Estatísticas" (R105 S3); nothing without matches. */
export function TrendLine() {
  const { view } = useMyMatches();
  const trend = trendOf(view.kind === "ready" ? view.report : undefined);
  return trend === null ? null : <Text variant="muted">{trend.line}</Text>;
}
