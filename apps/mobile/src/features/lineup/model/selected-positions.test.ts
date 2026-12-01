import { describe, expect, it } from "vitest";

import { initialLineupEditorState, lineupEditorReducer } from "./lineup-editor.reducer";
import { lineupView, positionsLine } from "./lineup-selectors";
import { baseOf, CANVAS_TEAM, sourceOf, teamSource } from "./lineup.test.fixture";

describe("positions of the selected member (R102 S8)", () => {
  it("lists the main position and the others", () => {
    expect(
      positionsLine("Ana", { primary: "middleBlocker", others: ["outsideHitter", "opposite"] }),
    ).toBe("Ana joga de central; também ponteiro e oposto.");
    expect(
      positionsLine("Ana", {
        primary: "middleBlocker",
        others: ["setter", "outsideHitter", "opposite"],
      }),
    ).toBe("Ana joga de central; também levantador, ponteiro e oposto.");
  });

  it("says only the main one without others, and drops a repeated main", () => {
    expect(positionsLine("Ana", { primary: "outsideHitter", others: [] })).toBe(
      "Ana joga de ponteiro.",
    );
    expect(
      positionsLine("Ana", { primary: "outsideHitter", others: ["outsideHitter", "opposite"] }),
    ).toBe("Ana joga de ponteiro; também oposto.");
  });

  it("handles any and no profile", () => {
    expect(positionsLine("Ana", { primary: "any", others: [] })).toBe(
      "Ana joga em qualquer posição.",
    );
    expect(positionsLine("Ana", { primary: null, others: [] })).toBe("Ana não informou a posição.");
  });

  it("swaps the hint for the positions while selected and brings it back after", () => {
    const source = sourceOf(teamSource("a", baseOf(CANVAS_TEAM)), teamSource("b", null));
    const idle = initialLineupEditorState("a");
    expect(lineupView(idle, source).team?.hintLines).toEqual([
      "Toque em dois jogadores para trocar",
    ]);
    const selected = lineupEditorReducer(idle, {
      type: "player-tapped",
      base: baseOf(CANVAS_TEAM),
      memberId: "ana",
    });
    expect(lineupView(selected, source).team?.hintLines).toEqual([
      "Ana joga de central; também ponteiro e oposto.",
      "Toque em outro jogador para trocar.",
    ]);
    const again = lineupEditorReducer(selected, {
      type: "player-tapped",
      base: baseOf(CANVAS_TEAM),
      memberId: "ana",
    });
    expect(lineupView(again, source).team?.hintLines).toEqual([
      "Toque em dois jogadores para trocar",
    ]);
  });
});
