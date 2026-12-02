import type { MatchStats, MatchTeamStats, MyMatches } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { formatSigned } from "../../profile/model/player-card";
import type { TeamColor } from "../../draw/model/team-identity";
import { matchLineOf } from "../../profile/model/match-history";
import { sideLook, type SummarySide } from "../../summary/model/summary-texts";

const texts = strings.stats.match;
const PERCENT = 100;
/** Room around the lines of a chart, as a share of its grid, so a line on the edge is not cut. */
const CHART_MARGIN = 0.04;
/** The margin goes on both edges of each axis. */
const EDGES = 2;
const SIDES: readonly SummarySide[] = ["a", "b"];
const KINDS = ["attack", "block", "ace", "other", "opponentError", "unattributed"] as const;

type Tally = MatchTeamStats["serve"];
type TeamPoints = NonNullable<MatchTeamStats["pointsByKind"]>;

/** A side as the screen paints it: "A Laranja" in orange. */
export interface TeamTag {
  readonly side: SummarySide;
  readonly label: string;
  readonly color: TeamColor;
}

/** One figure of a team: "A Laranja" and "18 de 30 · 60%". */
export interface TeamFigure extends TeamTag {
  readonly figure: string;
}

/** A number the two teams are compared by ("Pontos no saque"): one figure per team, A first. */
export interface TeamComparison {
  readonly title: string;
  readonly figures: readonly TeamFigure[];
}

/** A line of a team's list ("Rotação 1", "Ataque"): its label and its figure. */
export interface TeamListLine {
  readonly key: string;
  readonly label: string;
  readonly figure: string;
}

/** A team and its lines ("Por rotação", "De onde vieram os pontos"), with a note above the lines. */
export interface TeamList extends TeamTag {
  readonly note: string | null;
  readonly lines: readonly TeamListLine[];
}

/** The score of a team along a set, in the units of the chart: x the rally, y its points then. */
export interface ScorePath extends TeamTag {
  readonly points: readonly { readonly x: number; readonly y: number }[];
}

/** "You in this match" (R105 S3): the person only; `lines` is empty for who did not step on the court. */
interface YouBase {
  readonly team: TeamTag;
  readonly status: string;
  readonly accessibilityLabel: string;
}

export interface YouOnCourtModel extends YouBase {
  readonly kind: "onCourt";
  readonly note: null;
  readonly lines: readonly TeamListLine[];
}

export interface YouBenchModel extends YouBase {
  readonly kind: "bench";
  readonly note: string;
  readonly lines: readonly [];
}

export type YouModel = YouOnCourtModel | YouBenchModel;

/** A set: "1º set", "25 × 21", and the evolution of the score drawn on a `width` by `height` grid. */
export interface SetModel {
  readonly key: string;
  readonly title: string;
  readonly score: string;
  readonly scoreLabel: string;
  readonly width: number;
  readonly height: number;
  /** The grid with its margin, for the `viewBox` of the chart. */
  readonly viewBox: string;
  readonly paths: readonly ScorePath[];
  readonly chartLabel: string;
}

/** Everything screen "Partida" says, already in pt-BR; the blocks the match has no data for are `null`. */
export interface MatchStatsModel {
  readonly outcome: string;
  readonly sets: readonly SetModel[];
  /** `null` for who was in no team of the match. */
  readonly you: YouModel | null;
  readonly comparisons: readonly TeamComparison[];
  /** Only when the rotation of a team was on (criterion 14). */
  readonly rotations: readonly TeamList[] | null;
  /** Only with "Pontos individuais" on in the round (criteria 15 and 16). */
  readonly points: readonly TeamList[] | null;
}

export function teamTagOf(side: SummarySide): TeamTag {
  const look = sideLook(side);
  return { side, label: look.label, color: look.color };
}

/** "18 de 30 · 60%"; no percent without a rally. */
export function tallyFigureOf({ won, rallies }: Tally): string {
  const tally = texts.tally(won, rallies);
  if (rallies === 0) return tally;
  return [tally, texts.percent(Math.round((won * PERCENT) / rallies))].join(texts.separator);
}

/** Each side's points after each rally, from 0 before the first: what the chart of a set draws. */
export function scorePathsOf(rallies: readonly SummarySide[]): readonly ScorePath[] {
  return SIDES.map((side) => {
    const points = rallies.reduce<readonly { x: number; y: number }[]>(
      (path, winner, index) => [
        ...path,
        { x: index + 1, y: (path.at(-1)?.y ?? 0) + (winner === side ? 1 : 0) },
      ],
      [{ x: 0, y: 0 }],
    );
    return { ...teamTagOf(side), points };
  });
}

/** The grid of a chart with its margin: "-0.12 -0.08 3.24 2.16" for 3 rallies and 2 points. */
export function viewBoxOf(width: number, height: number): string {
  const marginX = width * CHART_MARGIN;
  const marginY = height * CHART_MARGIN;
  return [-marginX, -marginY, width + EDGES * marginX, height + EDGES * marginY].join(" ");
}

function setOf(set: MatchStats["sets"][number], index: number): SetModel {
  const title = texts.set(index + 1);
  const width = Math.max(set.rallies.length, 1);
  const height = Math.max(set.pointsA, set.pointsB, 1);
  const [a, b] = [teamTagOf("a"), teamTagOf("b")];
  return {
    key: String(index),
    title,
    score: texts.score(set.pointsA, set.pointsB),
    scoreLabel: texts.scoreLabel(set.pointsA, set.pointsB),
    width,
    height,
    viewBox: viewBoxOf(width, height),
    paths: scorePathsOf(set.rallies),
    chartLabel: texts.evolutionLabel(title, a.label, set.pointsA, b.label, set.pointsB),
  };
}

function comparisonOf(
  title: string,
  teams: MatchStats["teams"],
  figure: (team: MatchTeamStats) => string,
): TeamComparison {
  return {
    title,
    figures: SIDES.map((side) => ({ ...teamTagOf(side), figure: figure(teams[side]) })),
  };
}

function rotationsOf(teams: MatchStats["teams"]): readonly TeamList[] | null {
  if (teams.a.rotations === null && teams.b.rotations === null) return null;
  return SIDES.flatMap((side) => {
    const rotations = teams[side].rotations;
    if (rotations === null) return [];
    return [
      {
        ...teamTagOf(side),
        note: rotations.length === 0 ? texts.noRotationRally : null,
        lines: rotations.map((rotation) => ({
          key: String(rotation.index),
          label: texts.rotation(rotation.index),
          figure: tallyFigureOf(rotation),
        })),
      },
    ];
  });
}

function pointsListOf(side: SummarySide, points: number, kinds: TeamPoints): TeamList {
  return {
    ...teamTagOf(side),
    note: texts.coverage(points - kinds.unattributed, points),
    lines: KINDS.map((kind) => ({
      key: kind,
      label: texts.kinds[kind],
      figure: String(kinds[kind]),
    })),
  };
}

function pointsOf(stats: MatchStats): readonly TeamList[] | null {
  if (!stats.individualPoints) return null;
  return SIDES.flatMap((side) => {
    const team = stats.teams[side];
    return team.pointsByKind === null ? [] : [pointsListOf(side, team.points, team.pointsByKind)];
  });
}

const POINT_KINDS = ["attack", "block", "ace"] as const;

function serveLinesOf(serves: number, servePointsWon: number): readonly TeamListLine[] {
  const you = texts.you;
  return [
    { key: "serves", label: you.serves, figure: String(serves) },
    {
      key: "servePoints",
      label: you.servePoints,
      figure: tallyFigureOf({ won: servePointsWon, rallies: serves }),
    },
  ];
}

function youLinesOf(me: NonNullable<MatchStats["me"]>): readonly TeamListLine[] {
  const { serves, servePointsWon, pointsByKind } = me;
  const serveLines =
    serves === null || servePointsWon === null ? [] : serveLinesOf(serves, servePointsWon);
  const you = texts.you;
  return [
    { key: "plusMinus", label: you.plusMinus, figure: formatSigned(me.plusMinus) },
    ...serveLines,
    ...(pointsByKind === null
      ? []
      : [
          {
            key: "pointsByKind",
            label: you.pointsByKind,
            figure: POINT_KINDS.map((kind) =>
              you.kindFigure(you.kinds[kind], pointsByKind[kind]),
            ).join(texts.separator),
          },
        ]),
  ];
}

/** "Você nesta partida" from `me`: a bench player has no numbers, only that they did not play (honest coverage). */
export function youOf(me: MatchStats["me"]): YouModel | null {
  if (me === null) return null;
  const team = teamTagOf(me.side);
  const side = texts.you.side(sideLook(me.side).name);
  if (!me.onCourt) {
    return {
      kind: "bench",
      team,
      status: texts.you.bench,
      note: texts.you.notPlayed,
      lines: [],
      accessibilityLabel: [texts.you.title, `${side}. ${texts.you.notPlayed}.`].join(
        texts.separator,
      ),
    };
  }
  const lines = youLinesOf(me);
  return {
    kind: "onCourt",
    team,
    status: texts.you.onCourt,
    note: null,
    lines,
    accessibilityLabel: [
      texts.you.title,
      side,
      texts.you.onCourt,
      ...lines.map((line) => `${line.label} ${line.figure}`),
    ].join(texts.separator),
  };
}

export function matchStatsModelOf(stats: MatchStats): MatchStatsModel {
  const { teams } = stats;
  return {
    outcome: stats.winner === null ? texts.noWinner : texts.winner(sideLook(stats.winner).name),
    sets: stats.sets.map(setOf),
    you: youOf(stats.me),
    comparisons: [
      comparisonOf(texts.longestRun, teams, (team) => texts.run(team.longestRun)),
      comparisonOf(texts.serve, teams, (team) => tallyFigureOf(team.serve)),
      comparisonOf(texts.reception, teams, (team) => tallyFigureOf(team.reception)),
    ],
    rotations: rotationsOf(teams),
    points: pointsOf(stats),
  };
}

/**
 * The line under the title: "ter., 24 de nov. · Racha de terça", from the person's list of matches in the
 * cache (one record: the match answer has no date nor group name); `null` when that list does not have it.
 */
export function matchCaptionOf(report: MyMatches | undefined, matchId: string): string | null {
  const match = report?.matches.find((candidate) => candidate.matchId === matchId);
  if (match === undefined) return null;
  const line = matchLineOf(match);
  return [line.day, line.group].join(texts.separator);
}
