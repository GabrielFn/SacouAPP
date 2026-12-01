# Request

Gabriel, 01/12/2026 (pedido feito no Claude, no celular, para fazer no dia seguinte pelo Claude Code):

> Quero fazer algumas alterações nessa tela [edição de escalação, tela 22], salve pra eu fazer amanhã, ao clicar no jogador deve aparecer as posições que ele joga, ao aparecer o aviso de corrigir posição deve aparecer também o motivo. Na tela de configurações da partida onde tem o botão começar partida, o botão de escalação está muito imperceptível, passa batido por alguém desatento.
>
> Na tela de configurações do grupo onde tem os botões de nova rodada e convidar para o grupo onde título quando e muito grande fica embaixo do botão de nova rodada, o ideal é o nome ficar abaixo dos botões de voltar e nova rodada igual e na tela da rodada

Complemento do Gabriel, 01/12/2026, 01:59:

> Ao tentar trocar o perfil de um jogador pra admin/placar/co admin percebi que ao clicar no botão a interface demora pra mudar ta lento parece tive que clicar varias vezes

Complemento do Gabriel, 01/12/2026, 01:46:

> Quando uma rodada estiver encerrada deve ficar com a tag encerrada na lista e ir pro final da lista

Complemento do Gabriel, 01/12/2026, 01:38:

> Mais uma coisa, na criação de grupo a opção de criar do zero deve ser a primeira

Complemento do Gabriel, 01/12/2026, 01:32:

> Mais um coisa, na quadra quando a quadra está vazia a linha de três pontos não está com o tamanho certo está pequena nao chegando do outro lado

## Os 8 ajustes

1. **Escalação (tela 22): tocar no jogador mostra as posições que ele joga.** Hoje o toque só seleciona o chip.
2. **Escalação (tela 22): o aviso "fora de ordem" com "Corrigir" mostra o motivo.** Por exemplo: "Ana é central, mas está no lugar de ponteiro".
3. **Configurações da partida (com "Começar partida"): o botão "Escalação" fica mais visível.** Hoje ele passa despercebido.
4. **Configurações do grupo (com "Nova rodada" e "Convidar para o grupo"): o nome do grupo vai para baixo dos botões Voltar e Nova rodada**, como na tela da rodada. Hoje um nome grande fica embaixo do botão "Nova rodada".
5. **Placar (quadra em paisagem): a linha de 3 m (que o Gabriel chamou de "linha de três pontos") fica curta** e não chega de um lado ao outro. Prints do Gabriel: `quadra-vazia.jpg` (0 × 0) e `quadra-com-jogadores.jpg` (6 × 8). Na quadra vazia, a linha tracejada para a cerca de 85% da altura do quadrado. Com jogadores ela vai mais longe, mas também não encosta na linha de fundo. Valem os dois times, e a linha precisa ir de uma lateral à outra nos dois casos.
6. **Criação de grupo (tela 04): a opção "Do zero" vem primeiro**, antes dos modelos prontos. Hoje ela é um link à parte, que leva à tela 04a.
7. **Lista de rodadas: rodada encerrada aparece com a etiqueta "Encerrada" e vai para o fim da lista.**
8. **Membros: trocar o papel (Admin, Co-admin, Placar, Jogador) responde na hora.** Hoje a tela demora a mudar e o Gabriel teve de tocar várias vezes.

## Onde está no código (levantamento de 01/12/2026)

- Regra do "fora de ordem": `misplacedMembers` em `apps/mobile/src/features/lineup/model/fix-roles.ts`. Ela compara a posição principal do perfil com o papel do índice em `SLOTS_OF` (`apps/mobile/src/features/draw/model/default-lineup.ts`). O sistema livre, as posições "qualquer" e líbero e quem não tem perfil nunca são marcados. O oposto no `S2` (6x2/4x2) é aceito se não houver levantador sobrando.
- Texto do aviso: `warningText` em `apps/mobile/src/features/lineup/model/lineup-selectors.ts`; strings em `apps/mobile/src/strings/lineup.pt-BR.ts` (`misplacedOne/Two/Many`). Faixa amarela: `apps/mobile/src/features/lineup/ui/RoleWarningBanner.tsx`.
- Chips da quadra: `apps/mobile/src/features/lineup/model/lineup-court.ts`.
- Botão "Escalação" das configurações da partida: `apps/mobile/src/features/draw/ui/PreGameSheet.tsx` (`texts.lineup`, por volta da linha 194).
- Linha de 3 m da quadra: `AttackLine` e `attackLinePlace` em `apps/mobile/src/features/court/ui/HalfCourt.tsx` (`Svg` com `width="100%"` dentro de um `View` absoluto). Hipótese a conferir no emulador: o contêiner da linha não tem a altura toda do quadrado, e menos ainda sem marcadores. Também desenham a linha `apps/mobile/src/features/lineup/ui/LineupCourt.tsx` e `apps/mobile/src/features/auth/ui/CourtBackdrop.tsx`. Confirmar com o Gabriel em qual tela isso acontece se não der para reproduzir.
- Criação de grupo: `READY_TEMPLATES` e `FROM_SCRATCH` em `apps/mobile/src/features/groups/model/custom-blocks.ts` (o "Do zero" fica fora da lista de rádio); tela em `apps/mobile/src/features/groups/ui/CreateGroupDetailsScreen.tsx`; textos em `apps/mobile/src/strings/settings.pt-BR.ts`.
- Rodadas do grupo: `groupRoundsView` em `apps/mobile/src/features/rounds/model/group-rounds.ts` já separa "Próximas" e "Recentes" (encerradas, as mais novas primeiro), com o texto "Encerrada · Ver resumo" (`strings/group-rounds.pt-BR.ts`). "Encerrada" vem de `hasEnded` (`round-cards.ts`, `endsAt <= now`). Como o código parece já fazer isso, reproduzir antes de mudar e descobrir em qual lista e em qual caso falha. Suspeitas: rodada encerrada antes da hora com `endsAt` velho no cache (ver defeito 2 da R99), ou outra lista (Início, `round-cards.ts`). Se não reproduzir, perguntar ao Gabriel.
- Troca de papel: `changeRoleMutation` em `apps/mobile/src/features/groups/queries/member-mutations.ts`, chamada em `hooks/use-members-screen.ts` (por volta da linha 198, `role.mutate`). Leitura do código, sem reproduzir: a tela só muda depois da resposta da API e da nova busca da lista (`applyCacheEffects` no `onSuccess`), sem atualização otimista nem estado de "salvando". E como `next !== target.role` compara com o papel ainda antigo do cache, cada toque a mais manda outra troca, enfileirada pelo `scope`. Caminho provável: atualização otimista no cache (com volta atrás no erro) ou opção marcada e travada enquanto salva. Conferir o tempo da API no emulador.
- Configurações do grupo: `apps/mobile/src/features/rounds/ui/GroupRoundsScreen.tsx`. A referência de cabeçalho é `RoundScreen.tsx` / `AdminRoundScreen.tsx`.

## Observação

Os itens 1 e 2 mudam o que o usuário vê sem estar nas telas de `design/mvp/`. O pedido acima é a decisão do Gabriel. Detalhes de texto e layout vão para o plano, com recomendação.
