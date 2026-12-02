# Sacou — instruções para o Claude

Sacou é um app para organizar racha de vôlei amador: grupos, rodadas com presença e lista de espera, sorteio de times, placar com rotação por time, fila "quem perde sai" e cartinha do jogador. Dono do produto: **Gabriel**.

Este arquivo é a porta de entrada de toda sessão. Cada sessão começa do zero: **tudo que importa está no repositório**, nunca na memória de uma conversa.

## Onde está cada coisa

| Arquivo | O que é |
|---|---|
| `docs/decisoes.md` | Resumo de todas as decisões de produto e arquitetura. **Prevalece sobre os outros docs em caso de conflito.** |
| `docs/produto.md` | Documento de produto completo |
| `docs/revisao-mvp.md` | Revisão do MVP (correções nas telas e ajustes de arquitetura já decididos) |
| `docs/plano-mvp.md` | Plano de execução: marcos M1–M7, backlog de 66 tarefas com critério de aceite, definição de pronto, riscos |
| `docs/backlog.md` | Mapa marco → tarefas e regra para escolher a próxima tarefa |
| `docs/dominio/rotacoes.md` | Especificação das regras de rotação e sobreposição (FIVB 2025–28) |
| `packages/volley-rules/src/formations/formations.json` | Coordenadas das formações (5x1, 6x2, 4x2, Livre) — fonte única, lida pelo TS e pelo C# |
| `docs/dominio/rotacoes-explorador.html` | Explorador interativo das formações (abrir no navegador) |
| `design/mvp/*.dc.html` | **As 43 telas do piloto, só com o que entra no MVP (ADR 0046 a 0048). É a referência das tarefas até o fim do piloto.** Títulos e ordem em `design/mvp/canvas.json` |
| `design/telas/*.dc.html` | As 33 telas do produto completo, inclusive o que ficou para depois do piloto. Títulos e ordem em `design/telas/canvas.json` |
| `docs/estado/progresso.md` | Marco atual, tarefas feitas / em andamento / bloqueadas |
| `docs/estado/pendencias.md` | Pendências herdadas das tarefas (só o orquestrador lê inteiro) |
| `docs/estado/tarefas/<ID>.md` | Plano detalhado de cada tarefa, escrito pelo analista |
| `docs/estado/sessoes/AAAA-MM-DD.md` | Diário de cada sessão |
| `docs/estado/perguntas.md` | Perguntas abertas para o Gabriel e respostas |
| `docs/arquitetura/` | Visão geral e ADRs (`adr/NNNN-titulo.md`) |
| `docs/seguranca/` | Modelo de ameaças, checklist (ASVS/MASVS), inventário LGPD, lista de segredos (só nomes) |
| `docs/padroes/frontend.md` | Regras obrigatórias do app: estado com registro único, layout só com unidades relativas, programação orientada a interfaces, reducer pattern |
| `docs/operacao/`, `docs/padroes/` | Ambientes, deploy, backup; convenções de código, testes, commits |
| `docs/ideias.md` | Ideias fora do escopo do MVP |

## Ritual de sessão (obrigatório)

1. **Início:** ler este arquivo, `docs/estado/progresso.md`, `docs/estado/pendencias.md`, o último diário em `docs/estado/sessoes/` e `docs/estado/perguntas.md`. Só então escolher a próxima tarefa do backlog (`docs/plano-mvp.md`), respeitando as dependências.
2. **Durante:** decisão técnica relevante vira ADR; regra nova vai para `docs/dominio/`; superfície de ataque nova atualiza `docs/seguranca/modelo-de-ameacas.md`; dado pessoal novo vai para `docs/seguranca/dados-pessoais.md`. **Salvamento contínuo** (pedido do Gabriel): o trabalho precisa sobreviver a um desligamento do computador ou ao fim do limite do plano, sem parar a sessão. Desenvolvedores fazem commit e push da própria branch a cada etapa, no máximo a cada 20 minutos (`wip(...)` é aceito, pois o merge é squash). O orquestrador atualiza `progresso.md` e o diário com o próximo passo exato a cada marco de tarefa, e antes disso sempre que o uso do plano passar de 80%.
3. **Fim:** escrever o diário da sessão com o **próximo passo exato**, atualizar `progresso.md` e fazer commit. Nenhuma sessão termina com trabalho fora do repositório.

## Ciclo de agentes por tarefa

Você é o **orquestrador**. Para cada tarefa do backlog, use os subagentes de `.claude/agents/`:

1. `analista` — detalha a tarefa: sub-passos, arquivos, casos de teste, riscos. Escreve o plano em `docs/estado/tarefas/<ID>.md`.
2. `desenvolvedor` — implementa numa branch `task/<ID>-<slug>`, com testes.
3. `revisor` — agente **novo**, que não viu o raciocínio do desenvolvedor. Confere a definição de pronto e a arquitetura.
4. `revisor-seguranca` — só para tarefas sensíveis e, dentro delas, só nas fatias que expõem dado pessoal ou mudam acesso (Gabriel, 01/12/2026); fatias só de tela ou de motor ficam com o `revisor` (login, tokens, pagamentos, upload de foto, assumir a quadra, nota do admin, votação do MVP, dados pessoais).
5. `testador` — agente **novo**. Roda build, lint e testes; escreve testes extras para os critérios de aceite; tenta quebrar.
6. Se revisão e testes passam → merge na `main` (merge automático autorizado pelo Gabriel). Se falham → volta ao desenvolvedor com os achados. **3 ciclos falhando = parar e perguntar ao Gabriel.**
7. **Depois do merge, apagar a worktree da tarefa** (pedido do Gabriel, 17/11/2026), inclusive as de agentes em `.claude/worktrees/`: conferir que ela não tem alteração pendente nem commit fora do remoto (`git status`, `git log @{u}..`), então `git worktree remove <pasta>` e `git worktree prune`. A branch fica no Git. Worktrees velhas cheias de `node_modules` dentro do repositório derrubam o observador do Metro e pesam no disco.

**Modelo de cada agente** (pedido do Gabriel). Passe sempre o `model` na chamada e cite-o no diário. O `model:` em `.claude/agents/` é só o padrão:

| Agente | Modelo |
|---|---|
| `analista`, `revisor`, `revisor-seguranca` | Opus |
| `testador` | Sonnet |
| `desenvolvedor` | Sonnet. **Opus** nas regras do vôlei e do motor (`volley-rules`, `match-engine`) e nas tarefas sensíveis |

Tarefas independentes podem rodar em paralelo, cada uma na sua branch (use worktrees). **No máximo 2 desenvolvedores ao mesmo tempo na mesma área** (API, app ou web), para evitar conflitos no merge (Gabriel, 24/11/2026); o limite total de agentes simultâneos é 5.

### Skills nas próximas tarefas (pedido do Gabriel, 24/11/2026)

Valem para as tarefas **novas** a partir de 24/11/2026; as que já tinham plano seguem o ciclo acima. Os subagentes não chamam skills: o brief manda ler o `SKILL.md` e as referências pelo caminho (`~/.claude/skills/<nome>/`).

- **`tlc-spec-lean`**, adaptada ao ciclo de agentes (análise de 24/11/2026):
  - **Plano:** o analista escreve no formato dela em `.specs/features/<ID>/` (pedido literal em `request.md`; `plan.md` com problema, critérios EARS com valores concretos, caminho, entidades, interface e decisões difíceis de reverter; perguntas de produto com recomendação). `docs/estado/tarefas/<ID>.md` vira um ponteiro para lá. Mudança de menos de 3 arquivos sem decisão difícil fica só no `request.md`.
  - **Aprovação (resposta do Gabriel: híbrido):** com o Gabriel presente, o código só começa depois da linha `**Approved**` com as palavras dele. Com o Gabriel fora, vale a autonomia deste arquivo: segue com as recomendações, registra em `perguntas.md` e ele aprova ou ajusta depois. Nunca escrever uma aprovação que ele não deu.
  - **Construção:** fatia por fatia, S1 fina e de ponta a ponta, um commit por fatia (`references/build.md`). O commit e push a cada etapa e o merge automático continuam valendo (a regra 6 da skill, que pede autorização para push, não se aplica aqui).
  - **Revisão:** o revisor novo usa o prompt de `references/review.md` como complemento, sem tirar o `revisor-seguranca` das tarefas sensíveis nem o `testador` com sabotagens e a CI verde.
  - **Tela:** "usar a tela no navegador" vira conferir no emulador Android (adb e captura de tela) e, na página web, no navegador.
  - **Scripts** (`validate_plan.py`, `check_commit.py`): precisam de Python, que esta máquina não tem; sem ele, conferir o plano e os commits à mão contra `references/plan.md` e `references/build.md`.
- **`react-composition-patterns`** em toda tarefa que cria ou muda componente do app (`apps/mobile`, `apps/web`; React 19.3). O desenvolvedor lê `rules/` e o revisor confere: variantes explícitas e componentes compostos no lugar de prop booleana que troca o **modo** do componente (como `manual`, `pro`, `first`); `children` no lugar de render props; contexto com interface de estado, ações e meta; sem `forwardRef`. Props booleanas de **estado** (`disabled`, `selected`, `visible`) continuam normais. Vale só para componente novo ou mexido, sem refatoração em massa. Em conflito, `docs/padroes/frontend.md` prevalece: registro único (contexto nunca copia dado do servidor nem do log da quadra), reducer pattern e interfaces injetadas.

### Economia de tokens (pedido do Gabriel, 09/11/2026)

1. **Leitura dirigida.** O brief de cada agente lista exatamente os arquivos e as seções a ler. Ninguém lê a base inteira "por garantia". As pendências herdadas ficam em `docs/estado/pendencias.md`, que só o orquestrador lê inteiro; o agente recebe só as linhas da tarefa.
2. **Ciclo de correção barato.** Depois de um ciclo reprovado, um único verificador novo confere só o diff da correção e os achados anteriores. O testador só volta se a correção mexer em regra de negócio. Se o histórico do desenvolvedor passar de cerca de 250 mil tokens, a correção vai para um desenvolvedor novo com brief curto, em vez de retomar o antigo.
3. **Uma revisão por parte depois da primeira.** Em tarefa sensível, a primeira parte tem `revisor` e `revisor-seguranca` separados. Nas partes seguintes, um único agente Opus faz as duas revisões.
4. **Partes do tamanho certo.** Dividir quando o PR passaria de cerca de 1.500 linhas alteradas; nas tarefas de motor e de infraestrutura, o corte é de cerca de 800 linhas (Gabriel, 24/11/2026: os desenvolvedores dessas tarefas passavam de 250 mil tokens).
5. **Entrega no PR aberto, sem esperar a CI** (Gabriel, 24/11/2026). Antes de devolver, o desenvolvedor roda localmente só build, lint, typecheck e os testes das pastas tocadas **depois do último commit**, faz push, abre o PR e **devolve na hora**, sem `gh pr checks --watch` nem espera em segundo plano (cada despertar relia o histórico inteiro do agente). O orquestrador acompanha a CI por um script de shell; se ela falhar, manda o log do erro a um agente **novo** com brief curto (branch, último commit, o erro). A bateria completa continua só na CI (22/11/2026).
6. **Saídas e relatórios curtos** (skills `bateria` e `sabotagem` em `.claude/skills/`). Comandos com saída resumida (`tail`, modo silencioso); o testador roda só os testes da pasta tocada, os testes novos e as 5 ou 6 sabotagens mais importantes, e deixa a bateria completa para a CI (Gabriel, 18/11/2026); relatórios de até 15 linhas, com achados numerados.
7. **Retomada sem reler histórico** (pedido do Gabriel, 15/11/2026, depois de ~1 milhão de tokens em 2 minutos). Depois de qualquer pausa (limite do plano, parada pedida, fim de sessão), **nunca retome um agente parado com `SendMessage`**: ele relê o histórico inteiro sem cache. Primeiro veja o estado da branch (`git log`, `gh pr checks`). O passo mecânico (lint, bateria, abrir PR, esperar a CI) o orquestrador faz. O que faltar de trabalho vai para um agente **novo**, com brief curto: branch, último commit e o que falta.

## Autonomia

**Siga sem perguntar:** escolhas técnicas dentro da arquitetura aprovada; detalhes de interface que seguem as telas; bugs e refatorações; ordem das tarefas dentro do marco; merge quando revisão e testes passam; decisões pequenas de produto, fáceis de mudar, que os docs não cobrem (registre em ADR ou `dominio/` e cite no relatório do marco).

**Pare e pergunte ao Gabriel** (mensagem curta: pergunta, opções numeradas, sua recomendação; enquanto espera, siga com tarefas que não dependem da resposta; registre em `perguntas.md`):
1. Acessos e contas (criar serviços, chaves, segredos).
2. Dinheiro (qualquer gasto novo).
3. Irreversível: publicar nas lojas, primeiro deploy em produção, apagar dados reais, algo que afete jogadores do piloto.
4. Produto: decisão que muda o que o usuário vê ou paga e que os docs não cobrem.
5. Teste no celular do que o emulador não cobre (recorte de foto, câmera, vibração, push real, tela ligada, desempenho): entregue o build e um roteiro de teste de 10 minutos.
6. Tarefa travada 3 ciclos seguidos.

## Regras de código

- **Código, nomes, commits e comentários em inglês. Interface (textos do app) em português do Brasil**, centralizados em arquivos de texto.
- **Commits, merges e títulos de PR em Conventional Commits** (`feat:`, `fix:`, `docs:`, `ci:`...), por pedido do Gabriel. Detalhes em `docs/padroes/commits-e-prs.md`.
- **Clean Code e DDD enxuto + Vertical Slice.** Domínio sem infraestrutura. Nomes do glossário (`docs/produto.md` e `docs/revisao-mvp.md`): PlayerCard, Formation, PartialExit, ServeAlignment, RotationIndex/`setterZone`, CourtSession, MemberId.
- TS strict, sem `any`. C# com nullable ativado e avisos como erro. Sem números mágicos. Imutabilidade por padrão. Result pattern em vez de exceções para regra de negócio. Sem MediatR e sem AutoMapper.
- Regras do vôlei e do motor sempre com **testes golden compartilhados entre TS e C#**.
- Eventos nunca carregam dado pessoal (só IDs). Tudo aponta para `MemberId`, nunca `UserId`.
- **App (`apps/mobile`):** seguir `docs/padroes/frontend.md` (estado com registro único, layout só com unidades relativas, orientado a interfaces, reducer pattern).
- Telas iguais a `design/mvp/` (no piloto; `design/telas/` é o produto completo), alvos de toque ≥ 44 px, contraste AA.

## Segredos

**Nunca** peça nem aceite segredos pelo chat e nunca os coloque no código, em logs ou em commits. O Gabriel cadastra as chaves nos segredos do GitHub Actions, no Secret Manager do Google Cloud e num `.env` local (que está no `.gitignore`). `docs/seguranca/segredos.md` lista só os **nomes** e onde ficam.

## Definição de pronto

Conferida pelo revisor e pelo testador, nunca pelo próprio desenvolvedor:

1. Critério de aceite do backlog atendido e demonstrado.
2. Testes novos cobrem a regra de negócio; regras do vôlei com testes golden.
3. CI verde: build, lint (avisos como erro), testes TS e .NET.
4. Respeita a arquitetura (DDD enxuto, fatias verticais, domínio sem infraestrutura, eventos sem dado pessoal, glossário).
5. Clean Code: nomes claros, funções pequenas, sem números soltos, imutabilidade, sem `any`.
6. No app, regras de `docs/padroes/frontend.md` atendidas. Telas iguais a `design/mvp/`, toque ≥ 44 px, contraste AA, textos pt-BR centralizados. **As telas mexidas pela tarefa são conferidas no emulador Android**, só elas e só o que mudou (Gabriel, 24/11/2026; roteiro em `docs/operacao/teste-no-emulador.md`). **Desde 01/12/2026 (Gabriel, para acelerar):** a conferência pode correr em paralelo com a revisão e ser feita **por lote** (várias fatias juntas, antes do merge da última do lote); nada vai ao EAS Update nem a um AAB sem a conferência das telas que ele leva. O testador usa a massa de dados pronta (`docs/operacao/teste-no-emulador.md`) em vez de montar grupo e partidas à mão.
7. Sem segredos no código nem nos logs.
8. Base de conhecimento atualizada (progresso, ADR, domínio, segurança quando aplicável).

## Comandos

Rodar na raiz do repositório. Regras de lint e exceções em `docs/padroes/codigo.md`.

```sh
pnpm install --frozen-lockfile              # instala dependências JS
pnpm build                                  # pacotes (tsc) e app (tsc + expo export Android)
pnpm typecheck                              # TS strict em pacotes e app
pnpm test                                   # Vitest dos pacotes
pnpm lint                                   # ESLint em pacotes, app e scripts (avisos reprovam)
pnpm lint:regression                        # confirma que o lint reprova os desvios conhecidos
pnpm format                                 # Prettier: corrige (pnpm format:check só verifica)
pnpm check:eol                              # falha com CRLF no índice do Git
pnpm test:tooling                           # testes dos scripts e da política de exceções do audit
pnpm audit --audit-level high               # dependências JS vulneráveis (corte em High)
pnpm audit:api                              # dependências .NET vulneráveis (corte em High)
pnpm lint:api                               # dotnet build + dotnet format --verify-no-changes
pnpm format:api                             # dotnet format
dotnet build                                # solução Sacou.slnx (avisos como erro)
dotnet test                                 # xUnit v3 da API
dotnet test --project apps/api/tests/Sacou.Integration.Tests # integração com Postgres real (Docker ligado; fora do dotnet test da solução)
docker compose up -d --wait                 # Postgres de desenvolvimento (copie .env.example para .env e troque a senha)
docker compose down -v                      # derruba o Postgres de desenvolvimento e apaga o volume
dotnet run --project apps/api/src/Sacou.Api # sobe a API
pnpm --filter @sacou/mobile start           # sobe o Metro do app
```

Ambiente local do Gabriel (Git Bash, máquina de 24/11/2026, só C:): .NET, Node e caches nos caminhos padrão, sem `export`. No `adb`, use `MSYS_NO_PATHCONV=1` para caminhos do aparelho. Build do EAS sai da pasta principal, que tem o `google-services.json` (fora do Git).
