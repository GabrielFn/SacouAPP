# R103: achados

## 01/12/2026, celular do Gabriel pelo cabo (app da Play, versionCode 2, versionName 0.1.0)

Conta logada: **Jogador** no grupo Voleibolers. Nada foi marcado nem confirmado.

1. **Barra "EM QUADRA · Laranja 0 x 0 Azul" no Início** de uma quadra aberta neste celular por **outra conta**, numa rodada (qua, 2/12) já **encerrada antes da hora**. A barra lê só o log local (`features/court/session/active-court.ts`): não confere a conta, o papel nem se a rodada terminou.
2. **"Abrir quadra" leva a "Entre com a conta que abriu a quadra"** com o botão **"Assumir a quadra" para um Jogador** (`CourtBlockedView.tsx`, `BlockedCourtScreen.tsx`): o app não confere o papel antes de oferecer; a API recusaria (`WriteCourt`).
3. **A 09a fica presa em "Lendo a quadra..."** com internet, por mais de 1 minuto (H6 reproduzida com rede). `lookup` fica `undefined`: a busca do resumo não termina. Suspeitas a provar com build de desenvolvimento e logs: a consulta pausada pelo `onlineManager` (networkMode `online`), ou espera de `Retry-After` no `scheduler` que não dispara. O `fetch` tem limite de 15 s (`http-sacou-api.ts`).
4. **Tela do grupo:** a rodada encerrada aparece em "Recentes" com "Encerrada · Ver resumo", mas ainda com a pílula **"Vou"** (confirma a causa do item 7 da R102).
5. Pela leitura do código, Admin e Co-admin não veem "Abrir quadra" na 06 depois do fim da rodada (H4) e o Placar não tem entrada (H1). Com a rodada encerrada cedo, **ninguém tem por onde assumir**, embora a API aceite assumir em rodada encerrada (`TakeOverCourtHandler.cs` só confere se a rodada existe).

Capturas no scratchpad da sessão (não versionadas): início, grupo, quadra bloqueada e 09a presa.

## Correções da Parte 1 (01/12/2026)

- **F3 (item 3, "Lendo a quadra..." sem fim).** A causa não foi provada no aparelho; a leitura do código deixa três caminhos em que o resumo nunca responde, e a correção fecha os três:
  1. *Mais provável:* a consulta do resumo usava o `networkMode` padrão (`online`) do TanStack. O `onlineManager` segue o NetInfo (`isConnected && isInternetReachable !== false`); quando a sondagem de alcance do NetInfo falha (DNS privado, bloqueador, portal), ele diz "offline" com a internet funcionando, a consulta **pausa** e nunca chama a API. Bate com o caso: um Jogador receberia 403 na hora (`WriteCourt`) e veria "Você não tem permissão", não a leitura sem fim; logo a chamada nem saiu. Agora `networkMode: "always"`: sem rede, o cliente HTTP devolve `offline` e a 09a mostra "Sem internet. Conecte para assumir a quadra." (critério 10).
  2. `getIdToken` do Firebase e `accountKeyOf` não têm limite de tempo (só o `fetch` tem 15 s): um token que não renova deixava a leitura pendurada.
  3. Três esperas de `Retry-After` (429/503) somam mais de 1 minuto.
  Para 2 e 3, a leitura desiste em 20 s (`COURT_SUMMARY_DEADLINE_MS`) e vira falha com "Tentar de novo".
  **A conferir no aparelho do Gabriel** (build de desenvolvimento): se o NetInfo dá `isInternetReachable: false` na rede dele; se der, as outras consultas do app (padrão `online`) também pausam e mostram só o cache.
- **F2 (item 2).** A quadra bloqueada (outra conta, sem conta, 09b) lê o papel da conta no grupo da sessão (`useGroup`) e só oferece "Assumir a quadra"/"Assumir de volta" a Admin, Co-admin e Placar (`takeOverOfferOf`). Jogador vê só "Sair da quadra" com texto próprio; papel ainda não lido: sem botão.

## Correções da Parte 2 (01/12/2026)

- **Item 5 (ninguém tinha por onde assumir).** "Abrir quadra" aparece na 06 e na 26 para Admin, Co-admin e Placar; com a rodada encerrada, enquanto o servidor tem partida aberta. No caso real: o Admin (ou Placar) em outro celular abre a rodada encerrada, toca "Abrir quadra", assume na 09a e encerra a partida pelo menu.
- **Item 1 (barra "EM QUADRA" de outra conta).** "Sair da quadra" só voltava ao Início e a barra continuava: ela agora só mostra a quadra da conta logada. Se a quadra de outra conta nunca chegou ao servidor, ela fica guardada no aparelho até a conta dona entrar (os pontos só saem com ela, ADR 0067, D8).
- **H2, H3, H5** corrigidas (S3 e S4); **H6** na Parte 1. **H7, H8, H9, H10** ficam para o roteiro de dois aparelhos (S1), sem mudança de código.

## Revisão da Parte 1 (01/12/2026): a conferir no aparelho e fora de escopo

- **A conferir no aparelho:** o papel em `BlockedCourtScreen` vem da consulta do grupo (`useGroup`), que usa o `networkMode` padrão (`online`). Com o mesmo falso offline do F3 (NetInfo dizendo "offline" com internet) e sem o grupo no cache, a consulta pausa: o papel fica como "ainda não lido" e a tela mostra só "Sair da quadra", sem "Assumir". Com a consulta em erro (ex-membro/404, sem rede e sem cache) a tela já mostra o texto próprio (`bodyRoleUnread`).
- **Fora de escopo (registrar para depois):** a 09b para Jogador não tem texto explicando por que não há "Assumir de volta"; mostra só "Sair da quadra". O mesmo vale para o papel que não pôde ser lido.
