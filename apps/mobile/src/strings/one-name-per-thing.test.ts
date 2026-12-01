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

const TEXT_FILE = /\.pt-BR\.ts$/;
const textFiles = readdirSync(__dirname).filter((file) => TEXT_FILE.test(file));
const modules = import.meta.glob<Record<string, unknown>>("./*.pt-BR.ts", { eager: true });

/** The exports whose name does not follow `<file>Strings`: by file and export, only these. */
const IRREGULAR_ROOT: Readonly<Record<string, string>> = {
  "./api-errors.pt-BR.ts#apiErrorTexts": "apiErrors",
};

/** `./delete-group.pt-BR.ts` → `deleteGroup`. */
function camelOf(file: string): string {
  return file
    .replace(/^\.\//, "")
    .replace(TEXT_FILE, "")
    .replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());
}

/**
 * The path the app reads (`membersStrings.x` is `strings.members.x`, so `members.x`). An export only gets the
 * short root when its name matches its own file (`membersStrings` in `members.pt-BR.ts`) or the closed
 * irregular list: the same name in another file, or any other export, keeps `file#export` as its root, so it
 * never falls into the closed list of the invite of the group below.
 */
function rootOf(file: string, name: string): string {
  const key = `${file}#${name}`;
  const own = camelOf(file);
  return IRREGULAR_ROOT[key] ?? (name === `${own}Strings` ? own : key);
}

/** Every export of every `*.pt-BR.ts` file of the folder, by the path the app reads. */
const ALL_TEXTS: readonly Leaf[] = Object.entries(modules).flatMap(([file, module]) =>
  Object.entries(module).flatMap(([name, value]) => leavesOf(value, rootOf(file, name))),
);

/** The closed list of the texts of the invite of the group: screen 19d, the group screen, 19 and its errors. */
const GROUP_INVITE_KEYS: readonly RegExp[] = [
  /^invite\./,
  /^members\.inviteToGroup$/,
  /^members\.onlyYou\.body$/,
  /^members\.sheet\.removeHelp$/,
  /^apiErrors\.groups\.invite-/,
  // The deletion warns that the invites of the group stop working: it names the invite of the group itself.
  /^deleteGroup\.body$/,
  // The tour explains the invite of the group (E6.13): step 1 mentions the one that arrives, step 2 is its button.
  /^tour\.steps\.createGroup\.body$/,
  /^tour\.steps\.invite\./,
];

const INVITE_WORD = /convid|convit/i;
const NO_ACCOUNT_PLAYER = /jogador(es)? sem conta/i;

function isGroupInviteKey(path: string): boolean {
  return GROUP_INVITE_KEYS.some((key) => key.test(path));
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
    const paths = ALL_TEXTS.map((leaf) => leaf.path);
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

  test("an export named like an invite one, in another file, is not let through", () => {
    const planted = { inviteStrings: { a: "Convide alguém para a rodada" } };
    const leaves = Object.entries(planted).flatMap(([name, value]) =>
      leavesOf(value, rootOf("./rounds.pt-BR.ts", name)),
    );
    expect(misnamedTexts(leaves)).toEqual(["./rounds.pt-BR.ts#inviteStrings.a"]);
  });
});

describe("the new names (criteria 33, 34, 35 and 38)", () => {
  test.each([
    [strings.rounds.create.publish, "Publicar e mandar link da rodada"],
    [strings.rounds.create.publishAccessibility, "Publicar a rodada e mandar o link no WhatsApp"],
    [strings.invite.title, "Convidar para o grupo"],
    [strings.invite.whatsapp, "Mandar convite no WhatsApp"],
    [strings.invite.intro, "Quem entrar por este link fica no grupo e vê todas as rodadas."],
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

describe("the 19d names (criteria 53 and 54)", () => {
  test.each([
    [strings.invite.roundHint, "Só para uma rodada? Mande o link da rodada, na tela da rodada."],
    [strings.invite.activeLinks.title(2), "Links valendo (2)"],
    [
      strings.invite.activeLinks.row("Mensalista", "12 nov", 3),
      "Mensalista · criado em 12 nov · 3 entradas",
    ],
    [strings.invite.activeLinks.confirmTitle, "Desativar este link?"],
    [strings.invite.activeLinks.confirmBody, "Quem tiver este link não entra mais por ele."],
  ])("%s", (text, expected) => {
    expect(text).toBe(expected);
  });

  test("taking an invite out of use is desativar, never revogar", () => {
    expect(ALL_TEXTS.filter((leaf) => /revog/i.test(leaf.text)).map((leaf) => leaf.path)).toEqual(
      [],
    );
  });
});

/**
 * The draw level says what it does (E6.12, criteria 62 and 63; ADR 0047, D3 and D5): in the pilot the draw
 * uses only the admin's level, the suggestion or 3,0, so no text of the level screens says that the matches
 * correct it, names a "rating" or keeps the old verb "Revisar". Only the texts are read, never the keys.
 */
const LEVEL_TEXT_ROOTS: readonly string[] = [
  "ratings",
  "members",
  "profile",
  "draw",
  "skillLevels",
];
const LEVEL_WRONG_WORDS = /corrig|as partidas ajust|rating|revisar/i;

function isLevelText(path: string): boolean {
  return LEVEL_TEXT_ROOTS.some((root) => path === root || path.startsWith(`${root}.`));
}

function misleadingLevelTexts(leaves: readonly Leaf[]): readonly string[] {
  return leaves
    .filter((leaf) => isLevelText(leaf.path) && LEVEL_WRONG_WORDS.test(leaf.text))
    .map((leaf) => leaf.path);
}

describe("the draw level says what it does (criteria 62 and 63)", () => {
  test("the walk reaches the four areas of the level", () => {
    const paths = ALL_TEXTS.map((leaf) => leaf.path);
    expect(paths).toContain("ratings.review.intro");
    expect(paths).toContain("members.title");
    expect(paths).toContain("profile.privacy");
    expect(paths).toContain("draw.notes.reviewed");
  });

  test("no text of ratings, members, profile or draw promises what the pilot does not do", () => {
    expect(misleadingLevelTexts(ALL_TEXTS)).toEqual([]);
  });

  test.each([
    ["ratings.review.intro", "as partidas corrigem rápido", ["ratings.review.intro"]],
    ["ratings.pending.review", "Revisar", ["ratings.pending.review"]],
    ["members.x", "Seu rating subiu", ["members.x"]],
    ["draw.x", "As partidas ajustam a nota", ["draw.x"]],
    ["ratings.review.intro", "Quem fica sem nota entra com 3,0.", []],
    ["court.title", "Corrigir", []],
  ])("%s = %j → %j", (path, text, refused) => {
    expect(misleadingLevelTexts([{ path, text }])).toEqual(refused);
  });

  test.each([
    [strings.ratings.review.title, "Notas do sorteio"],
    [
      strings.ratings.review.intro,
      "O sorteio usa a nota de cada um para montar times parelhos. Confira a sugestão de quem entrou ou ajuste. Quem fica sem nota entra com 3,0.",
    ],
    [strings.ratings.pending.count(1), "1 nota do sorteio para conferir."],
    [strings.ratings.pending.count(3), "3 notas do sorteio para conferir."],
    [strings.ratings.pending.review, "Conferir"],
    [strings.ratings.review.confirm, "Confirmar"],
    [strings.ratings.review.confirmAll(3), "Confirmar todas (3)"],
    [strings.ratings.optionsRow.title, "Nota do sorteio"],
    [strings.ratings.optionsRow.drawOff, "Usada quando o sorteio estiver ligado."],
    [strings.ratings.privacyRow, "Só admins veem a nota. Ela serve para equilibrar os times."],
    [strings.ratings.columnHeader, "Nota do sorteio"],
    [strings.ratings.groupEntry.text(1), "Notas do sorteio · 1 para conferir"],
    [strings.ratings.groupEntry.label(4), "Notas do sorteio, 4 para conferir"],
    [
      strings.ratings.review.roundHeader("Racha de terça", "ter 3/12"),
      "Racha de terça · rodada de ter 3/12",
    ],
    [strings.draw.notes.pending(4, 14), "4 dos 14 confirmados estão sem nota conferida."],
    [strings.draw.notes.review, "Conferir notas"],
    [strings.draw.notes.reviewed, "Notas conferidas. Toque em Sortear de novo."],
    [strings.draw.teamLevel("3,7"), "nota 3,7"],
    [strings.draw.meter.caption, "média de nota"],
  ])("%s", (text, expected) => {
    expect(text).toBe(expected);
  });
});
