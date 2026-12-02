import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import type { MatchStats, MatchTeamStats } from "../../../services/api/sacou-api";
import { createScaledTokens } from "../../../theme/scale";
import { accessibilityFloors } from "../../../theme/tokens.data";
import { matchStatsModelOf } from "../model/match-stats-model";
import { MatchStatsBody, MatchStatsReady, MatchStatsScreen } from "./MatchStatsScreen";

const EMPTY = vi.hoisted(() => function EmptyState() {});
const LOADING = vi.hoisted(() => function LoadingState() {});
const BANNER = vi.hoisted(() => function OfflineBanner() {});
const TEXT = vi.hoisted(() => function Text() {});
const BACK_BAR = vi.hoisted(() => function BackBar() {});
const USE_STATS = vi.hoisted(() => vi.fn());
const POLYLINE = vi.hoisted(() => function Polyline() {});
const TOKENS = vi.hoisted(() => ({
  spacing: {},
  borderWidths: {},
  radii: {},
  sizes: { minTouchTarget: "touch-floor" },
}));
const LEAVES: readonly unknown[] = [BACK_BAR, EMPTY, LOADING, BANNER, TEXT, POLYLINE];

vi.mock("react-native", () => ({ View: "View" }));
vi.mock("react-native-svg", () => ({ default: "Svg", Polyline: POLYLINE }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({ colors: {}, tokens: TOKENS }),
}));
vi.mock("../../../ui/Text", () => ({ Text: TEXT }));
vi.mock("../../../ui/EmptyState", () => ({ EmptyState: EMPTY }));
vi.mock("../../../ui/LoadingState", () => ({ LoadingState: LOADING }));
vi.mock("../../../ui/OfflineBanner", () => ({ OfflineBanner: BANNER }));
vi.mock("../../../ui/BackBar", () => ({ BackBar: BACK_BAR }));
vi.mock("../../../ui/Screen", () => ({ Screen: () => null }));
vi.mock("../hooks/use-match-stats", () => ({ useMatchStats: USE_STATS }));

interface Props {
  readonly children?: ReactNode;
  readonly title?: string;
  readonly numberOfLines?: number;
  readonly style?: { readonly minHeight?: unknown };
  readonly actions?: readonly { readonly label: string; readonly onPress: () => void }[];
}

function render(node: ReactNode): ReactNode {
  if (Array.isArray(node)) return node.map((child: ReactNode) => render(child));
  if (!isValidElement(node)) return node;
  const element = node as ReactElement<Props>;
  if (typeof element.type === "function" && !LEAVES.includes(element.type)) {
    return render((element.type as (props: Props) => ReactNode)(element.props));
  }
  return { ...element, props: { ...element.props, children: render(element.props.children) } };
}

function propsOf(node: ReactNode, type: unknown): readonly Props[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => propsOf(child, type));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<Props>;
  return [
    ...(element.type === type ? [element.props] : []),
    ...propsOf(element.props.children, type),
  ];
}

const texts = (node: ReactNode) =>
  propsOf(node, TEXT).flatMap((props) =>
    typeof props.children === "string" ? [props.children] : [],
  );

const TEAM: MatchTeamStats = {
  points: 2,
  longestRun: 2,
  serve: { rallies: 2, won: 1 },
  reception: { rallies: 1, won: 1 },
  rotations: null,
  pointsByKind: null,
};
const STATS: MatchStats = {
  matchId: "m1",
  roundId: "r1",
  modality: "indoor-6x6",
  winner: "a",
  individualPoints: false,
  sets: [{ pointsA: 2, pointsB: 1, rallies: ["a", "b", "a"] }],
  teams: { a: TEAM, b: { ...TEAM, points: 1, longestRun: 1 } },
  me: null,
};

function ready(stats: MatchStats, stale = false): ReactNode {
  return render(MatchStatsReady({ model: matchStatsModelOf(stats), stale }));
}

describe("screen 'Partida' (R105 S2, criteria 11, 14 to 16 and 19)", () => {
  test("the score by set with its chart, then the three comparisons, and no optional block", () => {
    const shown = ready(STATS);
    expect(texts(shown)).toEqual(
      expect.arrayContaining([
        "Vitória do time Laranja",
        "1º set",
        "2 × 1",
        "Maior sequência de pontos",
        "Pontos no saque",
        "1 de 2 · 50%",
        "Pontos na recepção",
      ]),
    );
    expect(propsOf(shown, POLYLINE)).toHaveLength(2);
    expect(texts(shown)).not.toContain("Por rotação");
    expect(texts(shown)).not.toContain("De onde vieram os pontos");
    expect(propsOf(shown, BANNER)).toEqual([]);
  });

  test("'Por rotação' and 'De onde vieram os pontos' show only with their data", () => {
    const kinds = { attack: 1, block: 0, ace: 0, other: 0, opponentError: 0, unattributed: 1 };
    const shown = ready({
      ...STATS,
      individualPoints: true,
      teams: {
        a: { ...TEAM, rotations: [{ index: 1, rallies: 3, won: 2 }], pointsByKind: kinds },
        b: { ...TEAM, pointsByKind: { ...kinds, attack: 0 } },
      },
    });
    expect(texts(shown)).toEqual(
      expect.arrayContaining([
        "Por rotação",
        "Rotação 1",
        "De onde vieram os pontos",
        "Sem resposta",
      ]),
    );
    expect(texts(shown)).toContain('1 de 2 pontos marcados no "De quem foi?"');
  });

  test("a numeric figure is never cut, and each line is at least the touch floor", () => {
    const shown = ready(STATS);
    const figure = propsOf(shown, TEXT).find((props) => props.children === "1 de 2 · 50%");
    expect(figure?.numberOfLines).toBeUndefined();
    expect(
      propsOf(shown, "View").filter((props) => props.style?.minHeight === "touch-floor").length,
    ).toBeGreaterThan(0);
    for (const windowWidth of [360, 390, 430]) {
      const { sizes } = createScaledTokens({ windowWidth, fontScale: 1.3 });
      expect(sizes.minTouchTarget).toBeGreaterThanOrEqual(accessibilityFloors.touchTarget);
    }
  });

  test("with the match of the last time and no network, the 'Sem conexão' strip shows above it", () => {
    expect(propsOf(ready(STATS, true), BANNER)).toHaveLength(1);
  });

  test("without a match yet: loading, then offline or the error, each with 'Tentar de novo'", () => {
    const onRetry = vi.fn();
    expect(
      propsOf(render(MatchStatsBody({ view: { kind: "loading" }, onRetry })), LOADING),
    ).toHaveLength(1);
    const offline = propsOf(
      render(MatchStatsBody({ view: { kind: "offline-empty" }, onRetry })),
      EMPTY,
    );
    expect(offline[0]?.title).toBe("Sem conexão.");
    const busy = propsOf(
      render(
        MatchStatsBody({
          view: {
            kind: "error",
            error: { kind: "problem", status: 503, code: "matches.court-busy" },
          },
          onRetry,
        }),
      ),
      EMPTY,
    );
    expect(busy[0]?.title).toBe("Não deu para abrir a partida");
    expect(busy[0]?.actions?.map((action) => action.label)).toEqual(["Tentar de novo"]);
    busy[0]?.actions?.[0]?.onPress();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe("card 'Você nesta partida' on the screen (R105 S3, criteria 21 and 22)", () => {
  const ME: NonNullable<MatchStats["me"]> = {
    side: "a",
    onCourt: true,
    plusMinus: 4,
    serves: 6,
    servePointsWon: 4,
    pointsByKind: { attack: 4, block: 1, ace: 2, other: 0 },
  };

  test("me null: the card does not show", () => {
    expect(texts(ready({ ...STATS, me: null }))).not.toContain("Você nesta partida");
  });

  test("a player: the card shows, with the status and the balance", () => {
    const shown = texts(ready({ ...STATS, me: ME }));
    expect(shown).toEqual(expect.arrayContaining(["Você nesta partida", "Em quadra", "+4"]));
  });

  test("a bench player: 'No banco' and the note, no balance", () => {
    const shown = texts(ready({ ...STATS, me: { ...ME, onCourt: false } }));
    expect(shown).toEqual(
      expect.arrayContaining(["Você nesta partida", "No banco", "Você não entrou em quadra"]),
    );
    expect(shown).not.toContain("+4");
  });
});

describe("title of the back bar", () => {
  const target = { groupId: "g", roundId: "r", matchId: "m" };
  const titleWith = (caption: string | null): string | undefined => {
    USE_STATS.mockReturnValue({ view: { kind: "loading" }, caption, retry: vi.fn() });
    return propsOf(MatchStatsScreen({ target }), BACK_BAR)[0]?.title;
  };

  test("is the date and the group when the list is cached", () => {
    expect(titleWith("ter., 24 de nov. · Racha de terça")).toBe(
      "ter., 24 de nov. · Racha de terça",
    );
  });

  test("is the neutral 'Partida' with no caption (deep link, reopened offline)", () => {
    expect(titleWith(null)).toBe("Partida");
  });
});
