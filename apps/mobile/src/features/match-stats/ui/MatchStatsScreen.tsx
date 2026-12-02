import { View } from "react-native";

import { apiErrorText } from "../../../services/api/api-error-text";
import type { MatchStats } from "../../../services/api/sacou-api";
import { offlineTexts } from "../../../strings/api-errors.pt-BR";
import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { BackBar } from "../../../ui/BackBar";
import { EmptyState } from "../../../ui/EmptyState";
import { LoadingState } from "../../../ui/LoadingState";
import { OfflineBanner } from "../../../ui/OfflineBanner";
import { Screen } from "../../../ui/Screen";
import { Text } from "../../../ui/Text";
import { meRoutes } from "../../profile/navigation";
import type { CachedReportView } from "../../profile/model/my-matches-view";
import { useMatchStats } from "../hooks/use-match-stats";
import { matchStatsModelOf, type MatchStatsModel, type TeamList } from "../model/match-stats-model";
import type { MatchTarget } from "../queries/match-stats-queries";
import { SetChart, StatsCard, TeamFigureLine, TeamListBlock } from "./MatchStatsParts";

const texts = strings.stats.match;

export interface MatchStatsScreenProps {
  readonly target: MatchTarget;
}

/** Screen "Partida" (R105 S2): the numbers of one finished match, read from the server and only formatted here. */
export function MatchStatsScreen({ target }: MatchStatsScreenProps) {
  const { view, caption, retry } = useMatchStats(target);
  const { tokens } = useTheme();
  return (
    <Screen scroll>
      <View style={{ gap: tokens.spacing.xs }}>
        <BackBar title={caption ?? ""} fallbackHref={meRoutes.matches} />
        <Text variant="display" displaySize="summaryTitle" accessibilityRole="header">
          {texts.title}
        </Text>
      </View>
      <MatchStatsBody view={view} onRetry={retry} />
    </Screen>
  );
}

export interface MatchStatsBodyProps {
  readonly view: CachedReportView<MatchStats>;
  readonly onRetry: () => void;
}

/** Criteria 17 and 19: the match, kept or fresh; or why it is not here, with "Tentar de novo". */
export function MatchStatsBody({ view, onRetry }: MatchStatsBodyProps) {
  if (view.kind === "ready") {
    return <MatchStatsReady model={matchStatsModelOf(view.report)} stale={view.stale} />;
  }
  if (view.kind === "loading") return <LoadingState accessibilityLabel={texts.loading} />;
  const actions = [{ label: texts.retry, variant: "secondary" as const, onPress: onRetry }];
  if (view.kind === "offline-empty") {
    return <EmptyState title={texts.offlineTitle} body={texts.offlineBody} actions={actions} />;
  }
  return (
    <EmptyState alert title={texts.loadFailed} body={apiErrorText(view.error)} actions={actions} />
  );
}

export interface MatchStatsReadyProps {
  readonly model: MatchStatsModel;
  readonly stale: boolean;
}

export function MatchStatsReady({ model, stale }: MatchStatsReadyProps) {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.s10 }}>
      {stale ? <OfflineBanner text={offlineTexts.bannerNow} /> : null}
      <StatsCard title={model.outcome}>
        {model.sets.length === 0 ? <Text variant="muted">{texts.noSets}</Text> : null}
        {model.sets.map((set) => (
          <SetChart key={set.key} set={set} />
        ))}
      </StatsCard>
      {/* R105 S3: "Você nesta partida" (`me` of the answer) comes in here, between the score and the teams. */}
      {model.comparisons.map((comparison) => (
        <StatsCard key={comparison.title} title={comparison.title}>
          {comparison.figures.map((figure) => (
            <TeamFigureLine key={figure.side} figure={figure} />
          ))}
        </StatsCard>
      ))}
      {model.rotations === null ? null : (
        <TeamListsCard title={texts.rotationsTitle} lists={model.rotations} />
      )}
      {model.points === null ? null : (
        <TeamListsCard title={texts.pointsTitle} lists={model.points} />
      )}
    </View>
  );
}

export interface TeamListsCardProps {
  readonly title: string;
  readonly lists: readonly TeamList[];
}

function TeamListsCard({ title, lists }: TeamListsCardProps) {
  return (
    <StatsCard title={title}>
      {lists.map((list) => (
        <TeamListBlock key={list.side} list={list} />
      ))}
    </StatsCard>
  );
}
