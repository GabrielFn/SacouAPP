import { describe, expect, it } from "vitest";

import { misplacedMembers, misplacedReasons } from "./fix-roles";
import { initialLineupEditorState } from "./lineup-editor.reducer";
import { lineupView } from "./lineup-selectors";
import {
  baseOf,
  CANVAS_POSITIONS,
  CANVAS_TEAM,
  positionsOf,
  sourceOf,
  teamSource,
  teamState,
} from "./lineup.test.fixture";

function warningOf(
  lineup: readonly string[],
  positions: Readonly<Record<string, string | undefined>>,
  system: "5x1" | "6x2" = "5x1",
) {
  const state = teamState(lineup, 2, system);
  const view = lineupView(
    initialLineupEditorState("a"),
    sourceOf(teamSource("a", baseOf(state)), teamSource("b", null), positions),
  );
  return view.team?.warning ?? null;
}

describe("misplaced reasons (R102 S7)", () => {
  it("names what the member plays and the role of the seat, for 1 member", () => {
    const warning = warningOf(["pedro", "ana", "lia", "marcos", "bia", "joao"], {
      ...CANVAS_POSITIONS,
      lia: "middleBlocker",
    });
    expect(warning).toEqual({
      title: "Ana está fora de ordem",
      reasons: ["Ana joga de central, mas está no lugar de ponteiro."],
    });
  });

  it("gives one line per member, in the order of the diagram, for 2", () => {
    const warning = warningOf(["pedro", "ana", "lia", "marcos", "bia", "joao"], CANVAS_POSITIONS);
    expect(warning?.title).toBe("Lia e Ana estão fora de ordem");
    expect(warning?.reasons).toEqual([
      "Lia joga de ponteiro, mas está no lugar de central.",
      "Ana joga de central, mas está no lugar de ponteiro.",
    ]);
  });

  it("gives one line per member for 3 or more", () => {
    const warning = warningOf(["pedro", "ana", "lia", "marcos", "bia", "joao"], {
      ...CANVAS_POSITIONS,
      marcos: "setter",
    });
    expect(warning?.title).toBe("3 jogadores fora de ordem");
    expect(warning?.reasons).toHaveLength(3);
  });

  it("has no strip when all are in order, and never for libero or any", () => {
    expect(
      warningOf(["pedro", "lia", "ana", "marcos", "bia", "joao"], {
        ...CANVAS_POSITIONS,
        bia: "any",
        joao: "libero",
      }),
    ).toBeNull();
  });

  it("uses the opposite in the second setter seat of the 6x2 with another setter", () => {
    const positions = { pedro: "setter", ana: "setter", bia: "opposite" };
    const state = teamState(["pedro", "ana", "x2", "bia", "x3", "x4"], 2, "6x2");
    const reasons = misplacedReasons(
      state,
      misplacedMembers(state, positionsOf(positions)),
      positionsOf(positions),
    );
    expect(reasons).toContainEqual({ memberId: "bia", plays: "opposite", slot: "setter" });
  });

  it("keeps the same canvas team", () => {
    expect(CANVAS_TEAM.lineup).toHaveLength(6);
  });
});
