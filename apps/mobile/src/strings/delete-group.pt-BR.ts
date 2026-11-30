/** Texts of "Excluir grupo" (E6.10): the last line of screen 18, for the admin, and its dialog. */
export const deleteGroupStrings = {
  action: "Excluir grupo",
  actionHelp: "Some para todos os membros. As partidas continuam na cartinha de cada um.",
  title: (groupName: string) => `Excluir ${groupName}?`,
  body: "O grupo some do app para todos os membros, com as rodadas, os convites e o link da rodada. As partidas continuam contando na cartinha de cada jogador. Os nomes de quem não tem conta no app são apagados. Não dá para desfazer pelo app.",
  confirmLabel: "Digite o nome do grupo para confirmar",
  confirm: "Excluir grupo",
  cancel: "Cancelar",
  forbidden: "Só o admin pode excluir o grupo.",
} as const;
