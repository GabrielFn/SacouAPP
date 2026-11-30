/**
 * The phrases of the five whole levels (`perfil-e-nota.md`): the one source the profile (screen 27) and the
 * sheet 19a read, so the admin sees the same scale the player chose from (E6.12, criterion 70).
 */
export const skillLevelsStrings = {
  /** From level 1 to level 5. */
  names: [
    "Tô aprendendo",
    "Jogo de vez em quando",
    "Me viro bem",
    "Sou dos bons da pelada",
    "Jogo federado",
  ],
  /** A level between two whole ones: `Entre "Me viro bem" e "Sou dos bons da pelada"`. */
  between: (lower: string, upper: string) => `Entre "${lower}" e "${upper}"`,
} as const;
