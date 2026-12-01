# R103: achados

## 01/12/2026, celular do Gabriel pelo cabo (app da Play, versionCode 2, versionName 0.1.0)

Conta logada: **Jogador** no grupo Voleibolers. Nada foi marcado nem confirmado.

1. **Barra "EM QUADRA · Laranja 0 x 0 Azul" no Início** de uma quadra aberta neste celular por **outra conta**, numa rodada (qua, 2/12) já **encerrada antes da hora**. A barra lê só o log local (`features/court/session/active-court.ts`): não confere a conta, o papel nem se a rodada terminou.
2. **"Abrir quadra" leva a "Entre com a conta que abriu a quadra"** com o botão **"Assumir a quadra" para um Jogador** (`CourtBlockedView.tsx`, `BlockedCourtScreen.tsx`): o app não confere o papel antes de oferecer; a API recusaria (`WriteCourt`).
3. **A 09a fica presa em "Lendo a quadra..."** com internet, por mais de 1 minuto (H6 reproduzida com rede). `lookup` fica `undefined`: a busca do resumo não termina. Suspeitas a provar com build de desenvolvimento e logs: a consulta pausada pelo `onlineManager` (networkMode `online`), ou espera de `Retry-After` no `scheduler` que não dispara. O `fetch` tem limite de 15 s (`http-sacou-api.ts`).
4. **Tela do grupo:** a rodada encerrada aparece em "Recentes" com "Encerrada · Ver resumo", mas ainda com a pílula **"Vou"** (confirma a causa do item 7 da R102).
5. Pela leitura do código, Admin e Co-admin não veem "Abrir quadra" na 06 depois do fim da rodada (H4) e o Placar não tem entrada (H1). Com a rodada encerrada cedo, **ninguém tem por onde assumir**, embora a API aceite assumir em rodada encerrada (`TakeOverCourtHandler.cs` só confere se a rodada existe).

Capturas no scratchpad da sessão (não versionadas): início, grupo, quadra bloqueada e 09a presa.
