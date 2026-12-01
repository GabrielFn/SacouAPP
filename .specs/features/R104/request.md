# Request

Gabriel, 01/12/2026 (celular dele, app da Play com o EAS Update da R103):

> ao criar uma nova rodada e tentar iniciar um jogo na tela onde tem o botão começar partida está com o botão bloqueado e a mensagem "Há uma partida aberta em outra rodada. Abra e encerre pelo menu antes de começar esta."

## Defeito

O aparelho guarda uma quadra local (0 x 0, partida em jogo) aberta por **outra conta** numa rodada antiga do mesmo grupo, encerrada antes da hora pelo admin. A conta logada agora (Admin) cria uma rodada, sorteia e, no pré-jogo (08), encontra "Começar partida" desligado. "Abrir a partida aberta" leva a "Entre com a conta que abriu a quadra", que só oferece "Sair da quadra". A barra "EM QUADRA" já não mostra essa quadra (R103, item 7). A conta fica impedida de começar qualquer partida, para sempre.

**Causa.** `otherCourtView` só tratava a quadra de outra conta quando sabia que a rodada dela tinha terminado. Com o fim desconhecido (sem lista em cache) ou não refletido no `endsAt` (rodada encerrada antes da hora), ela caía em `open`: o bloqueio feito para a partida **desta** conta, cuja saída ("abra e encerre pelo Menu") a outra conta não tem. E, mesmo com a rodada terminada, o caso `other-account` era um bloqueio sem saída.

## Regra (correção de defeito, autonomia do `CLAUDE.md`)

1. A quadra local de **outra conta** (`sessionOwnership` diferente de `own`, inclusive sem dono) **nunca bloqueia** "Começar partida", com a rodada dela terminada, em andamento ou desconhecida.
2. "Começar partida" abre antes a folha "Fechar a partida de outra conta?" ("Há uma partida aberta por outra conta neste celular. Fechar aqui e começar esta?"). Confirmar **fecha a sessão no aparelho**, sem gravar nem apagar evento, e começa a partida nova.
3. Os pontos da sessão fechada ficam no aparelho e continuam saindo quando a conta dona entrar nele.
4. A quadra de outra rodada **da mesma conta** segue como no R97: bloqueio com "Abrir a partida aberta" enquanto a rodada dela corre (ou não se sabe), e a folha "Encerrar a partida antiga?" quando ela terminou.
5. "Abrir a partida aberta" só aparece para a quadra da própria conta: nunca leva à tela que só oferece sair.

## Contexto novo (Gabriel, 01/12/2026, pelo orquestrador): troca de conta no mesmo celular

O fluxo real é: entra com uma conta Admin, cria a rodada e começa a partida, sai da conta, entra com outra conta de papel **Placar** no mesmo aparelho e tenta pegar a quadra.

6. A conta Placar chega à 09a e assume por "Abrir quadra" e por "Começar partida": quando a quadra é da **mesma rodada** e o servidor tem o stream, o caminho é assumir, não fechar.
7. Depois de assumir, a sessão é da conta Placar e ela marca pontos. A sessão antiga da conta Admin não bloqueia nada.
8. De volta à conta Admin no mesmo aparelho, ela assume de volta ou começa outra partida sem ficar presa.
9. Se a quadra da mesma rodada nunca chegou ao servidor (não há o que assumir), "Começar partida" pede a confirmação da regra 2 e fecha a sessão antes de abrir a nova.

Mudança de app só (`apps/mobile`), sem API. Decisão registrada na emenda R104 do ADR 0067.
