import { describe, expect, it } from "vitest";

import { initialLineupEditorState, lineupEditorReducer } from "./lineup-editor.reducer";
import { lineupView } from "./lineup-selectors";
import type { LineupSource } from "./lineup-source";
import { baseOf, CANVAS_POSITIONS, CANVAS_TEAM, sourceOf, teamSource } from "./lineup.test.fixture";

function selectedHint(source: LineupSource, memberId: string) {
  const base = baseOf(CANVAS_TEAM);
  const state = lineupEditorReducer(initialLineupEditorState("a"), {
    type: "player-tapped",
    base,
    memberId,
  });
  return lineupView(state, source).team?.hintLines;
}

describe("R102 S7/S8 edge cases", () => {
  it("lists every one of 4 members out of order, one line each, with the count title", () => {
    const positions = { ...CANVAS_POSITIONS, pedro: "outsideHitter", marcos: "setter" };
    const view = lineupView(
      initialLineupEditorState("a"),
      sourceOf(teamSource("a", baseOf(CANVAS_TEAM)), teamSource("b", null), positions),
    );
    const warning = view.team?.warning;
    expect(warning?.title).toBe("4 jogadores fora de ordem");
    expect(warning?.reasons).toHaveLength(4);
    expect(new Set(warning?.reasons).size).toBe(4);
  });

  it("keeps accents in names and positions of the sentence", () => {
    const source: LineupSource = {
      ...sourceOf(teamSource("a", baseOf(CANVAS_TEAM)), teamSource("b", null)),
      nameOf: (id) => (id === "ana" ? "Ângela" : id),
      positionsOf: () => ({ primary: "libero", others: [] }),
    };
    expect(selectedHint(source, "ana")?.[0]).toBe("Ângela joga de líbero.");
  });

  it("a member without other positions says only the main one", () => {
    const source = sourceOf(teamSource("a", baseOf(CANVAS_TEAM)), teamSource("b", null));
    expect(selectedHint(source, "lia")?.[0]).toBe("Lia joga de ponteiro.");
  });

  it("a member without profile says so and does not invent positions", () => {
    const source: LineupSource = {
      ...sourceOf(teamSource("a", baseOf(CANVAS_TEAM)), teamSource("b", null)),
      positionsOf: () => ({ primary: null, others: [] }),
    };
    const hint = selectedHint(source, "ana");
    expect(hint?.[0]).toBe("Ana não informou a posição.");
    expect(hint?.[0]).not.toContain("joga de");
  });

  it("shows no positions while nobody is selected", () => {
    const source = sourceOf(teamSource("a", baseOf(CANVAS_TEAM)), teamSource("b", null));
    const view = lineupView(initialLineupEditorState("a"), source);
    expect(view.team?.hintLines).toEqual(["Toque em dois jogadores para trocar"]);
  });
});
