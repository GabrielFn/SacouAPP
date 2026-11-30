import { describe, expect, test } from "vitest";

import { strings } from "../strings/pt-BR";
import { levelDescription } from "./level-description";

describe("the phrase of a level on the sheet 19a (criterion 70)", () => {
  test.each([
    [10, "Tô aprendendo"],
    [15, 'Entre "Tô aprendendo" e "Jogo de vez em quando"'],
    [30, "Me viro bem"],
    [35, 'Entre "Me viro bem" e "Sou dos bons da pelada"'],
    [49, 'Entre "Sou dos bons da pelada" e "Jogo federado"'],
    [50, "Jogo federado"],
  ])("%s tenths → %s", (tenths, expected) => {
    expect(levelDescription(tenths)).toBe(expected);
  });

  test("the profile reads the very same phrases, not a copy", () => {
    expect(strings.profile.levels).toBe(strings.skillLevels.names);
  });
});
