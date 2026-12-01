# Request

Gabriel, 01/12/2026 (pedido feito no Claude, no celular, para fazer no dia seguinte pelo Claude Code):

> Quero fazer algumas alterações nessa tela [edição de escalação, tela 22], salve pra eu fazer amanhã, ao clicar no jogador deve aparecer as posições que ele joga, ao aparecer o aviso de corrigir posição deve aparecer também o motivo. Na tela de configurações da partida onde tem o botão começar partida, o botão de escalação está muito imperceptível, passa batido por alguém desatento.
>
> Na tela de configurações do grupo onde tem os botões de nova rodada e convidar para o grupo onde título quando e muito grande fica embaixo do botão de nova rodada, o ideal é o nome ficar abaixo dos botões de voltar e nova rodada igual e na tela da rodada

## Os 4 ajustes

1. **Escalação (tela 22): tocar no jogador mostra as posições que ele joga.** Hoje o toque só seleciona o chip.
2. **Escalação (tela 22): o aviso "fora de ordem" com "Corrigir" mostra o motivo.** Por exemplo: "Ana é central, mas está no lugar de ponteiro".
3. **Configurações da partida (com "Começar partida"): o botão "Escalação" fica mais visível.** Hoje ele passa despercebido.
4. **Configurações do grupo (com "Nova rodada" e "Convidar para o grupo"): o nome do grupo vai para baixo dos botões Voltar e Nova rodada**, como na tela da rodada. Hoje um nome grande fica embaixo do botão "Nova rodada".

## Onde está no código (levantamento de 01/12/2026)

- Regra do "fora de ordem": `misplacedMembers` em `apps/mobile/src/features/lineup/model/fix-roles.ts`. Ela compara a posição principal do perfil com o papel do índice em `SLOTS_OF` (`apps/mobile/src/features/draw/model/default-lineup.ts`). O sistema livre, as posições "qualquer" e líbero e quem não tem perfil nunca são marcados. O oposto no `S2` (6x2/4x2) é aceito se não houver levantador sobrando.
- Texto do aviso: `warningText` em `apps/mobile/src/features/lineup/model/lineup-selectors.ts`; strings em `apps/mobile/src/strings/lineup.pt-BR.ts` (`misplacedOne/Two/Many`). Faixa amarela: `apps/mobile/src/features/lineup/ui/RoleWarningBanner.tsx`.
- Chips da quadra: `apps/mobile/src/features/lineup/model/lineup-court.ts`.
- Botão "Escalação" das configurações da partida: `apps/mobile/src/features/draw/ui/PreGameSheet.tsx` (`texts.lineup`, por volta da linha 194).
- Configurações do grupo: `apps/mobile/src/features/rounds/ui/GroupRoundsScreen.tsx`. A referência de cabeçalho é `RoundScreen.tsx` / `AdminRoundScreen.tsx`.

## Observação

Os itens 1 e 2 mudam o que o usuário vê sem estar nas telas de `design/mvp/`. O pedido acima é a decisão do Gabriel. Detalhes de texto e layout vão para o plano, com recomendação.
