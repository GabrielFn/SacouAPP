import { View } from "react-native";

import { strings } from "../../../strings/pt-BR";
import { useTheme } from "../../../theme/theme-context";
import { Button } from "../../../ui/Button";
import { Text } from "../../../ui/Text";
import { useMyMatches } from "../hooks/use-my-matches";
import { matchesSectionOf, tabCaptionOf, type MatchesSectionModel } from "../model/match-history";
import { MatchLineRow } from "./MatchRow";
import { MatchList } from "./MatchList";

const texts = strings.profile.me.matches;

export interface MyMatchesSectionProps {
  readonly onSeeAll: () => void;
}

/**
 * "Suas partidas" on the "Eu" tab (R105, criteria 1 and 9): up to ten matches, most recent first, and
 * "Ver todas" past ten. Nothing while the list has not come or the season has no match; the strip of
 * the tab already says when it is the list of the last time.
 */
export function MyMatchesSection({ onSeeAll }: MyMatchesSectionProps) {
  const { view } = useMyMatches();
  const section = matchesSectionOf(view.kind === "ready" ? view.report : undefined);
  return section === null ? null : <MatchesSectionBody section={section} onSeeAll={onSeeAll} />;
}

export interface MatchesSectionBodyProps extends MyMatchesSectionProps {
  readonly section: MatchesSectionModel;
}

export function MatchesSectionBody({ section, onSeeAll }: MatchesSectionBodyProps) {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.s }}>
      <Text variant="title" accessibilityRole="header">
        {texts.title}
      </Text>
      <MatchList>
        {section.lines.map((line, index) => (
          <MatchLineRow key={line.key} line={line} last={index === section.lines.length - 1}>
            {tabCaptionOf(line)}
          </MatchLineRow>
        ))}
      </MatchList>
      {section.hasMore ? <Button label={texts.seeAll} variant="link" onPress={onSeeAll} /> : null}
    </View>
  );
}
