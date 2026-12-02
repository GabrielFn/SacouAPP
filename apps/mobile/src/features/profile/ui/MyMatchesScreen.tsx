import { View } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { BackBar } from "../../../ui/BackBar";
import { Screen } from "../../../ui/Screen";
import { Text } from "../../../ui/Text";
import { meHref } from "../../groups/navigation";
import { useMyMatches } from "../hooks/use-my-matches";
import { matchRoundsOf, roundCaptionOf, type MatchRoundModel } from "../model/match-history";
import type { MyMatchesView } from "../model/my-matches-view";
import { CachedReportFallback, StaleReportBanner } from "./CachedReportFallback";
import { MatchLineRow } from "./MatchRow";
import { MatchList } from "./MatchList";

const texts = strings.profile.me.matches;

/** "Suas partidas" (R105, criteria 2 and 8): every match of the season, grouped by round. */
export function MyMatchesScreen() {
  const { view, retry } = useMyMatches();
  return (
    <Screen scroll>
      <BackBar title={texts.title} fallbackHref={meHref} look="heading" />
      <MyMatchesBody view={view} onRetry={retry} />
    </Screen>
  );
}

export interface MyMatchesBodyProps {
  readonly view: MyMatchesView;
  readonly onRetry: () => void;
}

export function MyMatchesBody({ view, onRetry }: MyMatchesBodyProps) {
  if (view.kind === "ready") {
    return <MatchRounds rounds={matchRoundsOf(view.report)} stale={view.stale} />;
  }
  return <CachedReportFallback view={view} texts={texts} onRetry={onRetry} />;
}

export interface MatchRoundsProps {
  readonly rounds: readonly MatchRoundModel[];
  readonly stale: boolean;
}

function MatchRounds({ rounds, stale }: MatchRoundsProps) {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.xl }}>
      <StaleReportBanner stale={stale} />
      {rounds.length === 0 ? <Text variant="muted">{texts.empty}</Text> : null}
      {rounds.map((round) => (
        <View key={round.key} style={{ gap: tokens.spacing.s }}>
          <Text variant="bodyStrong" accessibilityRole="header">
            {round.title}
          </Text>
          <MatchList>
            {round.lines.map((line, index) => (
              <MatchLineRow key={line.key} line={line} last={index === round.lines.length - 1}>
                {roundCaptionOf(line)}
              </MatchLineRow>
            ))}
          </MatchList>
        </View>
      ))}
    </View>
  );
}
