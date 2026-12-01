# Request

Gabriel, 01/12/2026, 01:51 (pedido feito no Claude, no celular, para fazer pelo Claude Code):

> Fazer testes na função de assumir a quadra, está ruim, nao funciona

## O que fazer

1. **Reproduzir de ponta a ponta "assumir a quadra"** com dois aparelhos (dois emuladores ou emulador + celular): o celular A abre a quadra e marca pontos; o B, com papel Placar ou Admin, assume. Conferir: o diálogo de confirmação, o B passar a escrever, o A ser bloqueado com aviso e parar de escrever, pontos feitos offline no A antes da troca, e assumir de volta.
2. **Listar o que não funciona** (o Gabriel não detalhou), com captura de tela, e confirmar com ele se bate com o que ele viu.
3. **Corrigir** com testes que reproduzam cada falha (app e API).

É tarefa **sensível** pelo `CLAUDE.md` ("assumir a quadra"): precisa de `revisor-seguranca` e desenvolvedor Opus. Regra do produto: quem tem o papel Placar pode assumir a qualquer momento, com aviso de confirmação, e assumir tira o celular anterior (não escrevem os dois juntos).

## Onde está no código (levantamento de 01/12/2026)

- API: `apps/api/src/Sacou.Modules/Matches/TakeOverCourt/` (`TakeOverCourtHandler.cs`, `TakeOverCourtEndpoint.cs`, `TakeoverBodyReader.cs`), domínio em `Matches/Domain/CourtSessions/Writes/CourtTakeover.cs`, limite em `Sacou.Http/RateLimiting/RateLimitingOptions.cs`.
- App: rota `apps/mobile/src/app/groups/[groupId]/rounds/[roundId]/take-over.tsx`; telas `features/court/ui/TakeOverScreen.tsx`, `TakeOverDialog.tsx`, `TakenOverBanner.tsx`, `BlockedCourtScreen.tsx`, `CourtBlockedView.tsx`; modelo em `features/court/hooks/use-court-screen-model.ts`; entrada pelo sorteio em `features/draw/session/start-from-draw.ts` e `features/draw/hooks/use-pre-game.ts`; textos em `strings/court-takeover.pt-BR.ts`.
