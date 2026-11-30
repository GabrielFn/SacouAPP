/// <reference types="vite/client" />
import { readdirSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { apiErrorTexts } from "./api-errors.pt-BR";
import { strings } from "./pt-BR";

/**
 * One name for each thing (E6.12, S6, criterion 36; the glossary in `docs/dominio/glossario.md`): "convite",
 * "convidar" and "convidado" are only the invite of the group. Every text of `src/strings/` is walked; a
 * function is read by its source, so the words of a template count too.
 */
interface Leaf {
  readonly path: string;
  readonly text: string;
}

function leavesOf(value: unknown, path: string): readonly Leaf[] {
  if (typeof value === "string") return [{ path, text: value }];
  if (typeof value === "function") return [{ path, text: value.toString() }];
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, child]) =>
    leavesOf(child, path === "" ? key : `${path}.${key}`),
  );
}

const TEXT_FILE = /.pt-BR.ts$/;
const textFiles = readdirSync(__dirname).filter((file) => TEXT_FILE.test(file));
const modules = import.meta.glob<Record<string, unknown>>("./*.pt-BR.ts", { eager: true });

/** Every export of every `*.pt-BR.ts` file of the folder, by the name of the export. */
const ALL_TEXTS: readonly Leaf[] = Object.values(modules).flatMap((module) =>
  Object.entries(module).flatMap(([name, value]) => leavesOf(value, name)),
);

/** The closed list of the texts of the invite of the group: screen 19d, the group screen, 19 and its errors. */
const GROUP_INVITE_KEYS: readonly RegExp[] = [
  /^invite\./,
  /^members\.inviteToGroup$/,
  /^members\.onlyYou\.body$/,
  /^members\.sheet\.removeHelp$/,
  /^apiErrors\.groups\.invite-/,
  /^deleteGroup\.body$/,
];

const INVITE_WORD = /convid|convit/i;
const NO_ACCOUNT_PLAYER = /jogador(es)? sem conta/i;

/** `membersStrings.x` and `strings.members.x` are the same text: `members.x`; `apiErrorTexts.x` is `apiErrors.x`. */
function logicalPath(path: string): string {
  return path
    .replace(/^strings\./, "")
    .replace(/^apiErrorTexts\./, "apiErrors.")
    .replace(/^(\w+)Strings\./, "$1.");
}

function isGroupInviteKey(path: string): boolean {
  return GROUP_INVITE_KEYS.some((key) => key.test(logicalPath(path)));
}

/** The texts that break the rule, by path. */
function misnamedTexts(leaves: readonly Leaf[]): readonly string[] {
  return leaves
    .filter(
      (leaf) =>
        (INVITE_WORD.test(leaf.text) && !isGroupInviteKey(leaf.path)) ||
        NO_ACCOUNT_PLAYER.test(leaf.text),
    )
    .map((leaf) => leaf.path);
}

describe("one name for each thing in the app (criterion 36)", () => {
  test("the walk reaches the texts it guards", () => {
    const paths = ALL_TEXTS.map((leaf) => logicalPath(leaf.path));
    expect(paths).toContain("members.inviteToGroup");
    expect(paths).toContain("rounds.guest.open");
    expect(paths).toContain("apiErrors.groups.role-needs-account");
  });

  test("every *.pt-BR.ts file of the folder was read", () => {
    expect(textFiles.length).toBeGreaterThan(0);
    expect(Object.keys(modules)).toHaveLength(textFiles.length);
  });

  test("no text says convite or convidar outside the invite of the group", () => {
    expect(misnamedTexts(ALL_TEXTS)).toEqual([]);
  });

  test.each([
    ["rounds.guest.open", "Adicionar convidado", ["rounds.guest.open"]],
    ["members.sections.noAccount", "Jogadores sem conta (1)", ["members.sections.noAccount"]],
    ["invite.title", "Jogador sem conta entra", ["invite.title"]],
    ["members.inviteToGroup", "Convidar para o grupo", []],
    ["invite.whatsapp", "Mandar convite no WhatsApp", []],
  ])("%s = %j → %j", (path, text, refused) => {
    expect(misnamedTexts([{ path, text }])).toEqual(refused);
  });
});

describe("the new names (criteria 33, 34, 35 and 38)", () => {
  test.each([
    [strings.rounds.create.publish, "Publicar e mandar link da rodada"],
    [strings.rounds.create.publishAccessibility, "Publicar a rodada e mandar o link no WhatsApp"],
    [strings.invite.title, "Convidar para o grupo"],
    [strings.invite.whatsapp, "Mandar convite no WhatsApp"],
    [
      strings.invite.intro,
      "Quem abrir o link ou ler o QR entra no grupo como avulso. Você muda para mensalista em Membros.",
    ],
    [strings.rounds.guest.blockTitle, "Sem conta no app"],
    [strings.rounds.guest.open, "Adicionar alguém sem conta"],
    [strings.rounds.guest.title, "Adicionar alguém sem conta"],
    [strings.rounds.guest.nameRequired, "Escreva o nome ou apelido de quem não tem o app."],
    [apiErrorTexts["groups.role-needs-account"], "Quem não tem conta no app só pode ser jogador."],
    [strings.groups.home.noRoundsTitle, "Nenhuma rodada marcada."],
    [strings.groups.home.noRoundsBody, "Quando uma rodada for marcada, ela aparece aqui."],
  ])("%s", (text, expected) => {
    expect(text).toBe(expected);
  });
});
