import type { ReactNode } from "react";
import { View } from "react-native";
import Svg, { Polyline } from "react-native-svg";

import { useTheme } from "../../../theme/theme-context";
import { Card } from "../../../ui/Card";
import { Text } from "../../../ui/Text";
import { teamSwatch } from "../../draw/ui/team-swatch";
import { strings } from "../../../strings/pt-BR";
import type { SetModel, TeamFigure, TeamList, TeamTag, YouModel } from "../model/match-stats-model";

const texts = strings.stats.match;

/** The chart is this many times wider than tall, at any width. */
const CHART_ASPECT_RATIO = 2.4;

export interface StatsCardProps {
  readonly title: string;
  readonly children: ReactNode;
}

/** A titled white card of screen "Partida", like the cards of the summary (screen 12). */
export function StatsCard({ title, children }: StatsCardProps) {
  return (
    <Card>
      <Text variant="bodyStrong" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </Card>
  );
}

export interface TeamNameProps {
  readonly tag: TeamTag;
}

/** "A Laranja" after a square in the color of the side. */
export function TeamName({ tag }: TeamNameProps) {
  const { colors, tokens } = useTheme();
  return (
    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: tokens.spacing.s }}>
      <View
        style={{
          width: tokens.spacing.m,
          aspectRatio: 1,
          borderRadius: tokens.radii.playerChip,
          backgroundColor: teamSwatch(tag.color, colors).fill,
        }}
      />
      <Text variant="body" numberOfLines={1} style={{ flexShrink: 1 }}>
        {tag.label}
      </Text>
    </View>
  );
}

export interface FigureLineProps {
  readonly figure: string;
  /** The label on the left: a <LineLabel> or a <TeamName>. */
  readonly children: ReactNode;
}

export interface LineLabelProps {
  readonly children: string;
}

/** The words on the left of a line, which take the room the number leaves. */
export function LineLabel({ children }: LineLabelProps) {
  return (
    <Text variant="body" style={{ flex: 1 }}>
      {children}
    </Text>
  );
}

/** A line with its label on the left and its number on the right, never cut. */
export function FigureLine({ figure, children }: FigureLineProps) {
  const { tokens } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing.s,
        minHeight: tokens.sizes.minTouchTarget,
      }}
    >
      {children}
      <Text variant="bodyStrong" tabular>
        {figure}
      </Text>
    </View>
  );
}

export interface TeamFigureLineProps {
  readonly figure: TeamFigure;
}

export function TeamFigureLine({ figure }: TeamFigureLineProps) {
  return (
    <FigureLine figure={figure.figure}>
      <TeamName tag={figure} />
    </FigureLine>
  );
}

export interface TeamListBlockProps {
  readonly list: TeamList;
}

/** A team of "Por rotação" or "De onde vieram os pontos": its name, a note, then its lines. */
export function TeamListBlock({ list }: TeamListBlockProps) {
  const { tokens } = useTheme();
  return (
    <View style={{ gap: tokens.spacing.xs }}>
      <TeamName tag={list} />
      {list.note === null ? null : <Text variant="caption">{list.note}</Text>}
      {list.lines.map((line) => (
        <FigureLine key={line.key} figure={line.figure}>
          <LineLabel>{line.label}</LineLabel>
        </FigureLine>
      ))}
    </View>
  );
}

export interface SetChartProps {
  readonly set: SetModel;
}

/** The score of each side along the set, one line per side in its color (criterion 11). */
export function SetChart({ set }: SetChartProps) {
  const { colors, tokens } = useTheme();
  return (
    <View accessible accessibilityLabel={set.chartLabel} style={{ gap: tokens.spacing.xs }}>
      <FigureLine figure={set.score}>
        <LineLabel>{set.title}</LineLabel>
      </FigureLine>
      <View
        style={{
          width: "100%",
          aspectRatio: CHART_ASPECT_RATIO,
          borderBottomWidth: tokens.borderWidths.thin,
          borderLeftWidth: tokens.borderWidths.thin,
          borderColor: colors.borderDivider,
        }}
      >
        <Svg width="100%" height="100%" viewBox={set.viewBox} preserveAspectRatio="none">
          {set.paths.map((path) => (
            <Polyline
              key={path.side}
              points={path.points
                .map(({ x, y }) => `${String(x)},${String(set.height - y)}`)
                .join(" ")}
              fill="none"
              stroke={teamSwatch(path.color, colors).fill}
              strokeWidth={tokens.borderWidths.thick}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </Svg>
      </View>
    </View>
  );
}

export interface YouCardProps {
  readonly you: YouModel;
}

/** "Você nesta partida" (R105 S3): the person's team, whether they played, and their own numbers. */
export function YouCard({ you }: YouCardProps) {
  const { tokens } = useTheme();
  return (
    <View accessible accessibilityLabel={you.accessibilityLabel}>
      <StatsCard title={texts.you.title}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.spacing.s }}>
          <TeamName tag={you.team} />
          <Text variant="bodyStrong">{you.status}</Text>
        </View>
        {you.note === null ? null : <Text variant="muted">{you.note}</Text>}
        {you.lines.map((line) => (
          <FigureLine key={line.key} figure={line.figure}>
            <LineLabel>{line.label}</LineLabel>
          </FigureLine>
        ))}
      </StatsCard>
    </View>
  );
}
