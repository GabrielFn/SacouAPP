# R103 · Testar e corrigir "assumir a quadra"

**Approved**: 2026-12-01 - user: "pode seguir, aprovo com as recomendações" (Q1/301: em parte respondida pela análise no celular, ver `findings.md`)
**Settled mid-build:** 2026-12-01 - pergunta 305 (08 com o resumo do servidor falhando e sem quadra local) - user: "opção 2" (mostrar o motivo e oferecer "Começar mesmo assim", exceto no 403; ver critério 9)
**Review:** <a escrever>
**Fix pass:** <a escrever>

> **Depende do Gabriel (topo, pedido do CLAUDE.md):** Q1 (o que ele viu) e Q2 (por onde o Placar entra na quadra) **bloqueiam a fase 2**. A fase 1 (reproduzir) não depende de nada e pode começar já. Tarefa **sensível** ("assumir a quadra"): `revisor-seguranca` e desenvolvedor Opus.

## Problem

Hoje o Gabriel tenta usar "assumir a quadra" e ela "está ruim, não funciona" (01/12/2026, pelo celular). Ele não disse o que viu, em que aparelho, com que papel nem em que ambiente: **a fonte não traz evidência além dessa frase**. A troca nunca foi testada com dois aparelhos (pendência da E4.11 Parte 3, item 1: "roteiro no celular da troca com dois aparelhos ainda não feito"). Quem paga é o grupo do piloto: quando o celular que marca morre ou o dono vai jogar, ninguém consegue continuar o placar, ou os dois celulares marcam e pontos somem.

A leitura do código achou causas prováveis (seção "Hipóteses"), a mais forte: **quem tem o papel Placar não tem nenhum caminho no app até a quadra**, nem para abrir nem para assumir.

Quando isto sair: Placar, Co-admin ou Admin assume a quadra de outro celular com confirmação, passa a marcar com o placar certo, o celular antigo para de marcar e avisa, os pontos que ficaram de fora aparecem contados, e "Assumir de volta" funciona; Jogador nunca assume.

## Hipóteses a confirmar na fase 1 (leitura do código, 01/12/2026)

Cada uma vira um passo do roteiro (seção "Roteiro") e, se confirmada, uma fatia da fase 2 com teste que reproduz a falha antes da correção.

| # | Força | Onde | O que acontece | Como provar |
| --- | --- | --- | --- | --- |
| H1 | alta | `apps/mobile/src/features/rounds/model/round-detail.ts:12-17` (`managesRounds`), `features/rounds/ui/PlayerRoundScreen.tsx:74-131`, `features/draw/model/can-draw.ts:3`; `useRoundCourtEntry` só é usado em `AdminRoundScreen.tsx:191` | O Placar vê a tela 26 (ADR 0054, item 12), que não tem "Abrir quadra", nem sorteio, nem "Assumir". O Início só mostra quadra que já está no aparelho (`use-active-court.ts`). O servidor aceita o Placar (`WriteCourt`), mas o app não leva o Placar à 09a: a regra do produto "quem tem o papel Placar pode assumir a qualquer momento" não é atendida | Passo 10 do roteiro; teste de render da 26 com papel `scorekeeper` e stream no servidor procurando o botão |
| H2 | alta | `features/court/sync/upload-session.ts:148-158` e ADR 0067, D3 (o laço só chama a API com pendentes); a quadra não lê o resumo (`hooks/use-court-screen-model.ts`) | O celular A só descobre a troca quando manda o próximo ponto. Até lá mostra a quadra normal e aceita toques; o ponto marcado aparece, vai ao servidor, volta 409 `not-the-writer` e vira a 09c. O produto diz "o anterior fica só olhando" | Passo 5; teste do laço: sessão sem pendentes, servidor falso com lote 2 de outro aparelho, nada muda no A |
| H3 | média | Texto da 09c em `strings/court-takeover.pt-BR.ts:70-72` | Com H2, o A estava **com internet** e o texto diz "marcados neste celular depois disso, sem internet". Texto errado para o caso mais comum | Passo 5, ler a 09c |
| H4 | média | `features/rounds/model/round-detail.ts:121` (`courtEntryEnabled: open`) e `AdminRoundScreen.tsx:173` (`EndedFooter` quando `ended`) | Passado o `endsAt` da rodada (racha que passa da hora), a 06 some com "Abrir quadra": o Admin não assume mais pela 06. O servidor aceita a troca até em rodada cancelada (ADR 0063, D10) | Passo 11; teste do `adminRoundOffers` com `now` depois do `endsAt` e stream aberto |
| H5 | média | `features/court/takeover/court-summary-lookup.ts:53` + `features/draw/session/start-from-draw.ts:80`; `features/court/hooks/use-round-court-entry.ts:33-37` | Com internet e o resumo **falhando** (429 depois de 3 esperas, 5xx, 401), `opensTakeover` dá `false`: "Começar partida" abre uma quadra **nova** no B enquanto o servidor tem a de A; os pontos de B vão depois para os recusados ("Outro celular já marcava"). Na 06, sem quadra no aparelho, o toque em "Abrir quadra" não faz nada e não diz nada | Passo 13; teste de `startOrTakeOver` com `lookUp` devolvendo `failed`; teste de `useRoundCourtEntry` (ou da função que ele chama) com `failed` e `court === null` |
| H6 | média | `services/query/use-court-summary.ts:47` (TanStack, `networkMode` padrão `online`) + `features/court/takeover/takeover-view.ts:92-93` | Sem internet, a 09a fica em "Lendo a quadra..." para sempre: a consulta pausa e o texto `offline` ("Sem internet. Conecte para assumir a quadra.") só sai do POST da troca | Passo 12; teste do `takeOverView` não cobre a pausa, precisa de render ou do `onlineManager` |
| H7 | média | `services/query/use-court-summary.ts:25-31` (sem releitura periódica) e `hooks/use-take-over.ts:70` | Com jogo rolando, cada ponto de A entre abrir a 09a e tocar dá 409 `stream-changed` ("O placar mudou enquanto você confirmava"). Com rally de ~20 s, pode repetir e parecer que "não funciona" | Passo 9 |
| H8 | baixa, só no aparelho | `hooks/use-take-over.ts:87` (`router.dismissTo`) | Vindo da 06 ou da 08 a quadra não está na pilha; a pendência da E4.11 Parte 3 pede conferir no celular | Passos 4 e 8: depois de assumir, a tela é a quadra e o "Voltar" leva à rodada |
| H9 | baixa | `features/draw/hooks/use-pre-game.ts:113-119` | "Começar partida" do Admin com A marcando leva à 09a e, depois de assumir, à partida de A: a partida que ele montou no 07/08 não começa (por desenho, D5 caso a), sem aviso | Passo 14 |
| H10 | baixa, ambiente | `apps/api/src/Sacou.Api/appsettings.json:61,75-76` (`CourtSync` 120/min por usuário, 1 por vez, fila 4) | A mesma conta nos dois aparelhos divide o limite; com envio a cada ponto e a importação em páginas, um 429 vira espera de `Retry-After` com o botão ocupado | Passo 3 com a mesma conta nos dois aparelhos (variação); log da API com `429` |

**API (lida):** `TakeOverCourtHandler.cs`, `TakeOverCourtEndpoint.cs` e `CourtTakeover.cs` seguem o ADR 0063 (par já escrevendo, teto de 40 lotes, `stream-changed`, reconferência do papel sob a trava). Nenhum defeito achado pela leitura; a fase 1 confirma pelo log da API (`Court taken over.` e códigos de recusa).

## Roteiro de reprodução (fase 1, dois aparelhos)

**Montagem.** Conforme `docs/operacao/teste-no-emulador.md`: Postgres (`docker compose up -d --wait`), API local em `localhost:5080` com `ASPNETCORE_ENVIRONMENT=Development` e a connection string no shell, Metro com `pnpm -r --filter "./packages/*" build` antes. Dois aparelhos: **A** = emulador, **B** = celular do Gabriel no cabo (ou um segundo AVD). Em cada um: `adb -s <serial> reverse tcp:5080 tcp:5080` e `tcp:8081`, APK `development`, `pm clear com.sacou.app`. Contas de teste `@example.com` (fora do repositório): **Admin**, **Co-admin**, **Placar**, **Jogador**. Pela conta Admin: criar grupo; convidar as outras três (se o aceite local falhar, usar o ambiente de teste `sacou-api-test`); em Membros (19), dar Co-admin e Placar; criar rodada com início agora e fim em 2 h; confirmar presença ou "Adicionar jogador" até ter gente para o sorteio. Se a pergunta Q1 disser que o Gabriel viu em produção, repetir os passos 2 a 8 lá com o grupo de teste dele.

**Capturar em cada passo:** `adb -s <serial> exec-out screencap -p` dos dois aparelhos (em `.specs/features/R103/captures/<passo>-<A|B>.png`, reduzidas), `uiautomator dump` com os textos visíveis, e as linhas da API do momento (só `Court taken over.`, o código da recusa e o status; sem token, `deviceId` nem `MemberId`).

1. **A (Admin):** rodada (06) → "Sortear" → 07 → 08 → "Começar partida". Marcar 3 pontos (2 × 1). *Esperado:* quadra; faixa sem aviso de envio parado.
2. **B (Co-admin):** abrir a mesma rodada (06). *Esperado:* "Abrir quadra" aparece. *Observar:* se não aparece, voltar e entrar de novo (resumo de 5 s).
3. **B:** "Abrir quadra". *Esperado:* 09a (`design/mvp/AssumirQuadra.dc.html`) com "Outro celular está marcando", nome de A, "Último ponto que chegou, ...", "Laranja 2 × 1 Azul" e "Voltar". Tocar "Voltar": volta à 06, nada muda em A (A marca mais 1 ponto: 3 × 1).
4. **B:** "Abrir quadra" → "Assumir o placar". *Esperado:* "Carregando o placar..." e depois a quadra com 3 × 1, mesmo saque e mesmas zonas de A. "Voltar" da quadra leva à 06 (H8). B marca 1 ponto.
5. **A, sem tocar:** esperar 1 min. *Esperado pelo produto:* A bloqueado com a 09b. *Esperado pelo código (H2):* A ainda mostra a quadra normal. Então A marca 1 ponto. *Observar:* o ponto aparece e some? 09c com "1 ponto não entrou" e o texto (H3); "Entendi" → 09b com "<nome> assumiu o placar", "Às HHhMM", "Sair da quadra" e "Assumir de volta" (`PlacarAssumido.dc.html`).
6. **B:** marcar mais 2 pontos. *Esperado:* placar de B segue; A na 09b mostra o placar do resumo (relê ao voltar ao foco).
7. **Pontos offline de A antes da troca:** "Assumir de volta" em A até A escrever de novo (passo 8 serve). Desligar a rede de A (`adb -s <A> shell cmd connectivity airplane-mode enable`, ou o modo avião). A marca 3 pontos. B (online) assume. Ligar a rede de A. *Esperado:* em A, 09c com "3 pontos não entraram", uma linha por ponto ("Ponto do Laranja/Azul" e o placar depois); em B, o placar sem esses 3. Repetir com um "Desfazer" offline em A ("Um “Desfazer” não entrou").
8. **Assumir de volta:** em A (09b) "Assumir de volta" → 09a → "Assumir o placar". *Esperado:* A volta a marcar com o placar de B; B bloqueado (pelo produto, sem precisar marcar; pelo código, só depois do próximo ponto de B).
9. **Confirmação desatualizada:** B abre a 09a; A marca um ponto; B toca "Assumir o placar". *Esperado:* "O placar mudou enquanto você confirmava. Confira de novo antes de assumir." com o placar novo; segundo toque assume. Repetir com A marcando a cada 10 s e contar quantos toques B precisa (H7).
10. **Placar:** B sai e entra com a conta Placar. Procurar a quadra na rodada (26), no Início e no grupo. *Esperado pelo produto:* um caminho até a 09a. *Esperado pelo código (H1):* nenhum. Capturar a 26.
11. **Rodada que passou da hora:** Admin muda o fim da rodada para daqui a 2 min (ou cria rodada curta); esperar passar. B (Co-admin) abre a 06. *Observar (H4):* "Abrir quadra" some; a quadra de A continua marcando.
12. **Sem internet na 09a:** B em modo avião, com quadra de A no servidor e o resumo já lido: abrir a 09a pela 06. *Observar (H6):* "Lendo a quadra..." sem fim, ou o texto "Sem internet...".
13. **Resumo falhando com internet (H5):** com a API parada (`Ctrl+C`) e a rede do aparelho ligada, B (Admin, sem quadra no aparelho) toca "Abrir quadra" (nada acontece?) e, no 08, "Começar partida" (abre uma quadra nova?). Subir a API: a quadra nova de B vira 09c "Outro celular já marcava esta quadra"?
14. **Começar partida com A marcando (H9):** B (Admin) sorteia e toca "Começar partida". *Esperado pelo código:* 09a; depois de assumir, a partida de A, não a sorteada.
15. **Jogador:** B com a conta Jogador: nenhuma entrada na 26. Pela API (teste de integração, não pelo app): `POST .../takeover` com token de Jogador → 403 `groups.forbidden`, nada gravado.

Saída da fase 1: `.specs/features/R103/findings.md` com cada passo (ok ou falha), as capturas e as hipóteses confirmadas ou descartadas, e a lista mandada ao Gabriel para conferir com o que ele viu (Q1).

## Shape

Reusa o fluxo inteiro da E3.8 e da E4.11 (ADR 0063 e 0067: `runTakeover`, `importStream`, `replaceWithServerStream`, `markTakenOver`, telas 09a a 09c); nada é refeito, só caminhos de entrada, a descoberta da troca no celular antigo e os desvios confirmados. As regras que mudam o resultado ficam em funções puras testadas com Vitest (`opensTakeover`, `adminRoundOffers`, `takeoverReducer`, `takeOverView`, seletores da 26) e, na API, no `CourtTakeover.Decide` e nos testes de integração; a ligação com as telas, em testes de render (`*.test.tsx`, que o app já tem em `features/rounds/ui/`).

1. Toque de Placar, Co-admin ou Admin em "Abrir quadra" (06; 26 se Q2 aprovar) ou "Começar partida" (08) -> `useRoundCourtEntry` / `startOrTakeOver` (exists) - lê o resumo e decide entre a quadra e a 09a (`opensTakeover`)
2. `TakeOverScreen` + `useTakeOver` (exists) - mostra o resumo, manda `deviceId`, `expectedBatch`, `expectedEventCount`
3. `POST .../takeover` -> `TakeOverCourtHandler` + `CourtTakeover.Decide` (exists) - sob a trava: papel de novo, par, teto, `stream-changed`; grava o lote `n + 1`
4. `importStream` + `CourtEventLog.replaceWithServerStream` (exists) - lê `eventCount` eventos e grava o stream no SQLite de B
5. Celular A: `court-sync-runner` / `uploadSession` (exists) - no próximo envio, 409 `not-the-writer` -> `markTakenOver` -> 09c/09b; descoberta sem pendentes (new, se Q3 aprovar)
6. out: B marca; A mostra a 09b com "Assumir de volta", que volta ao passo 2

```mermaid
sequenceDiagram
    participant B as B: 06/26/08 + useTakeOver
    participant API as TakeOverCourtHandler
    participant A as A: court-sync-runner
    B->>API: 1-2. GET court-session (resumo) e toque "Assumir o placar"
    B->>API: 3. POST takeover {deviceId, expectedBatch, expectedEventCount}
    API-->>B: 3. 200 {batch, eventsBefore, lastSequence, eventCount}
    B->>API: 4. GET events?after= (páginas) e grava no SQLite
    A->>API: 5. POST events (próximo ponto de A)
    API-->>A: 5. 409 not-the-writer {currentBatch, lastSequence}
    Note over A: 6. 09c (recusados) e 09b ("Assumir de volta" volta ao 2)
```

```mermaid
stateDiagram-v2
    [*] --> Escrevendo: abre a quadra / assume
    Escrevendo --> SemSaber: outro celular assume (A sem pendentes, H2)
    SemSaber --> Recusados: A marca um ponto e envia (409)
    Escrevendo --> Recusados: A envia pendentes (409)
    Recusados --> Assumida: "Entendi" (09c)
    Assumida --> Escrevendo: "Assumir de volta" (09a)
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | Nada no `CourtTakeover`. No app, o papel `scorekeeper` passa a abrir a quadra da rodada (Q2): `offersRoundCourt` e `writesCourt` decidem por papel e fase da rodada, nas telas 06 e 26 (AD-012). `CourtSync` ganha `checkWriter` (Q3) |
| stored data | nada a migrar (SQLite e Postgres sem coluna nova) |
| readers | tela 26 (entrada do Placar, se Q2), 06 depois do `endsAt` (Q4), quadra do celular A (descoberta, Q3), 09c (texto, H3) |

Data: none - a troca já grava `court_writers` e o SQLite já tem `taken_over_batch`; nada novo é guardado.

## Surface

None - nenhuma rota nova nem assinatura mudada. Se Q3 escolher a descoberta pelo resumo, o app chama a rota que já existe (`GET .../rounds/{roundId}/court-session`, `court-sync`, só `WriteCourt`).

## Landing

None - toda correção prevista é de app (entrada, leitura periódica, textos) ou teste; nenhum esquema, contrato ou dependência nova. Se a fase 1 achar defeito na API que pede mudança de contrato, ele volta a este plano como porta antes de construir.

- Nothing else in this change is hard to reverse
- Built (01/12): Parte 1 = F3 + F2 (PR #305); Parte 2 = S2, S4 (critérios 9 a 11), S3 (critérios 7 e 8) e a barra "EM QUADRA" só da conta logada. Critério 11 foi além do texto: vale também para a rodada encerrada antes da hora (o caso real do `findings.md`; o app não distingue as duas, e a API aceita). Detalhe na emenda R103 do ADR 0067. S1 (dois aparelhos) e S5 (só conferência, sem código novo) ficam com o roteiro do orquestrador

## Criteria

### S1: reprodução com dois aparelhos (P1)

A lista do que falha, com captura, conferida com o Gabriel.

1. WHEN o orquestrador roda os passos 1 a 15 do roteiro THEN o time SHALL entregar `.specs/features/R103/findings.md` com, por passo, `ok` ou `falha`, a captura de A e de B e a hipótese (H1 a H10) confirmada ou descartada
2. WHEN a lista estiver pronta THEN o orquestrador SHALL mandar ao Gabriel o resumo e registrar a resposta em `docs/estado/perguntas.md` (Q1)

### S2: Placar chega à quadra (P1, depende de Q2)

3. WHILE a rodada está aberta e o servidor tem stream da rodada (`GET .../court-session` 200), WHEN quem tem o papel Placar abre a rodada THEN a tela 26 SHALL mostrar "Abrir quadra", que leva à 09a (`design/mvp/AssumirQuadra.dc.html`) se o aparelho não escreve o lote atual
   - Placar com stream → botão; Placar sem stream (404) → sem botão; Jogador com stream → sem botão
4. IF quem tem o papel Jogador chama `POST .../takeover` THEN a API SHALL responder 403 `groups.forbidden` e não gravar lote (teste de integração)
5. WHEN o Placar toca "Assumir o placar" com o stream em lote 1 e 4 eventos THEN a API SHALL gravar o lote 2 com `eventsBefore` 4 e o app SHALL abrir a quadra com o placar dos 4 eventos

### S3: o celular antigo para de marcar (P1)

6. IF o celular A tem pontos não enviados quando B assume THEN, no próximo envio, A SHALL mostrar a 09c com "N pontos não entraram" (N = pontos de A acima do `lastSequence` devolvido) e, depois de "Entendi", a 09b
   - 3 pontos offline → "3 pontos não entraram"; 1 → "1 ponto não entrou"; "Desfazer" offline → "Um “Desfazer” não entrou"
7. WHERE Q3 escolher a descoberta sem pendentes, WHILE a quadra de A está na frente, com internet e sem pendentes, the app SHALL ler o resumo a cada 15 s e, quando o `currentBatch` for maior que o lote de A, mostrar a 09b sem aceitar toque de ponto (o ponto marcado nesse intervalo vai para a 09c como hoje)
8. IF A estava com internet quando o ponto foi recusado THEN a 09c SHALL usar um texto sem "sem internet" (texto exato a definir na S3, sem mudar o desenho da 09c)

### S4: entradas que falham sem aviso (P2)

9. IF o resumo falha com internet (429 esgotado, 5xx, 401) THEN "Abrir quadra" (06) e "Começar partida" (08) SHALL mostrar o texto da falha com "Tentar de novo" e não abrir quadra nova. Decisão da pergunta 305 (01/12/2026, "opção 2"), só no 08 e só sem quadra da rodada no aparelho: 429 esgotado, 5xx ou prazo de 20 s SHALL mostrar o motivo com "Tentar de novo" e "Começar mesmo assim"; 401 SHALL mostrar "Entre na sua conta para começar a partida." com "Começar mesmo assim"; 403 SHALL mostrar só o motivo. "Começar mesmo assim" SHALL começar a partida sem ler o resumo (quadra local, como offline), que pode ser recusada depois com o aviso da 09c
   - `failed` + sem quadra no aparelho → texto, nada aberto; `none` (404) → abre como hoje; offline → abre como hoje
10. IF a 09a abre sem internet THEN ela SHALL mostrar "Sem internet. Conecte para assumir a quadra." em até 1 s, e "Tentar de novo" quando a rede voltar
11. WHERE Q4 aprovar, WHILE a rodada passou do `endsAt` sem ter sido encerrada nem cancelada e o servidor tem stream com partida aberta, the 06 SHALL mostrar "Abrir quadra"

### S5: assumir de volta e confirmação (P2)

12. WHEN A toca "Assumir de volta" na 09b e confirma THEN a API SHALL abrir o lote seguinte para A, A SHALL marcar com o placar de B e B SHALL ser recusado no próximo envio (ou descobrir pela S3, item 7)
13. IF o stream muda entre o resumo e o toque THEN a 09a SHALL mostrar "O placar mudou enquanto você confirmava. Confira de novo antes de assumir." com o placar novo, e o segundo toque SHALL assumir
14. Cada falha confirmada na fase 1 SHALL ter um teste (Vitest no app, xUnit ou integração na API) que falha antes da correção e passa depois; a sabotagem da correção SHALL derrubá-lo

## Out of scope

| Excluded | Why |
| --- | --- |
| Placar abrir quadra **nova** (sem sorteio) | O sorteio é só de Admin e Co-admin (ADR 0055); o pedido é assumir. Vai para Q2 opção 3 se o Gabriel quiser |
| Rodízio entre sessões no laço, teto de trocas, `ListCourtEvents` com política própria | Riscos já aceitos (ADR 0067; pendência da E3.8 Parte 2) |
| Mudar a regra de desfazer depois da troca | Resposta 74 do Gabriel (ADR 0063, D6) |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Falhas da fase 1 que não estão nas hipóteses | Entram como fatia nova (S6+) com teste que reproduz, sem nova aprovação se forem bug (não mudam o que o usuário vê) | Autonomia do `CLAUDE.md` (bugs) | n |
| H5: resumo falho com internet | Mostrar a falha e não abrir quadra paralela | Abrir paralela sempre termina em pontos recusados; é bug, não produto | n |
| H3: texto da 09c com A online | Trocar só a frase "sem internet" | Detalhe de texto que segue a tela | n |
| H9: "Começar partida" que vira troca | Manter (D5 caso a); só conferir | Mudar é produto | n |

**Open questions:**

- **Q1 (blocks fase 2):** O que você viu exatamente? (a) em que aparelho e conta (você era o A ou o B?), (b) papel da conta que tentou assumir (Placar, Co-admin, Admin), (c) o que apareceu: não achou o botão, o diálogo não abriu, deu erro (qual texto), o outro celular continuou marcando, pontos sumiram; (d) ambiente: produção ou teste, e versão do app. *Recomendação:* responda com a letra que bate; se foi com o papel Placar, é a H1.
- **Q2 (blocks S2):** Por onde o Placar entra na quadra? (1) botão "Abrir quadra" na tela 26 quando o servidor tem a quadra da rodada, com a mesma regra da 06 (**recomendado**: menor mudança, a 26 não desenha isso hoje, então vira diferença aprovada da `RodadaJogador.dc.html`); (2) também uma faixa "Quadra ao vivo" no Início; (3) além disso, Placar começar partida sem sorteio. 
- **Q3 (blocks S3 item 7):** O celular antigo deve descobrir a troca sozinho, sem marcar ponto? (1) sim, lendo o resumo a cada 15 s com a quadra na frente e internet (**recomendado**: 4 leituras por minuto, bem abaixo de 120; atende "o anterior fica só olhando"); (2) não, só no próximo ponto, como hoje (o ponto aparece e vai para a 09c).
- **Q4 (blocks S4 item 11):** Depois do horário de fim da rodada, Admin e Co-admin ainda podem abrir e assumir a quadra pela 06? (1) sim, enquanto houver partida aberta no servidor e a rodada não foi encerrada (**recomendado**: racha passa da hora); (2) não, como hoje.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| `RodadaJogador.dc.html` (26) sem entrada para a quadra | "Abrir quadra" para o Placar, acima do rodapé da tela | y - Q2 = 1 na aprovação de 01/12 (AD-012) |
| `Rodada.dc.html` (06) encerrada só com "Ver resumo" | "Abrir quadra" acima de "Ver resumo" enquanto o servidor tem partida aberta | y - Q4 = 1 na aprovação de 01/12 |
| `AssumirQuadra.dc.html` com "Só olhar" | Sem "Só olhar", "Voltar" fecha | y - respostas 75 e 82 (ADR 0067) |

## Sources

- `.specs/features/R103/request.md` - binding - pedido e regra do produto
- `design/mvp/AssumirQuadra.dc.html` (09a), `PlacarAssumido.dc.html` (09b), `PontosRecusados.dc.html` (09c), `RodadaJogador.dc.html` (26) - binding - telas
- ADR 0063, ADR 0067 (com a emenda R98), ADR 0060 - binding - regras da troca e da sincronização
- `docs/estado/pendencias.md`, linhas da E3.8 e da E4.11 (roteiro de dois celulares nunca feito; `dismissTo` a conferir)
