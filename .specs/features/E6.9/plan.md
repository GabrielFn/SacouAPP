# E6.9 · Exclusão de conta pedida por e-mail (comando do operador)

**Approved**: pendente. O Gabriel autorizou seguir com as recomendações antes de ler o plano ("ok, pode seguir com as recomendações", 30/11/2026); o código começa por essa autorização e o plano espera a leitura dele.
**Settled mid-build:** none
**Review:** <a escrever quando a revisão for enviada>
**Fix pass:** <a escrever depois da correção>

> **Depende do Gabriel (topo):** o código (S1, S2) não depende de nenhuma resposta nova. O **roteiro** (S3) depende das perguntas 291 a 293 abaixo (domínio sem DMARC, prazo da confirmação, frase nova na página `/excluir-conta`; as 288 a 290 já são da E6.13), e a confirmação da decisão do orquestrador "nenhum jogador real na produção antes da E6.9" continua aberta (`pendencias.md:210`). Tarefa **sensível** (dados pessoais, apagar conta na produção): desenvolvedor Opus; na Parte 1, `revisor` e `revisor-seguranca` separados.

## Problem

Hoje, quem desinstalou o app, perdeu o celular ou não consegue entrar só pode pedir a exclusão por e-mail ao encarregado (página `/excluir-conta`, E6.4), e o operador não tem como atendê-la: a única exclusão segura é o `DELETE /v1/me`, que exige o login da própria pessoa nos últimos 5 minutos, e o roteiro provisório de `docs/operacao/deploy.md` ("Pedido de exclusão por e-mail até a E6.9") proíbe apagar à mão no banco ou no Firebase. A página promete o atendimento em 15 dias (resposta 252) e a Play exige o link no Data safety; por isso nenhum jogador real entra na produção e o teste fechado da Play está bloqueado (resposta 253, `pendencias.md:210`). Além disso, o `From` de um e-mail se falsifica: sem controle, qualquer um pediria a exclusão da conta de outra pessoa (`modelo-de-ameacas.md`, 8a, linha S/T).

Quando isto entrar, o operador atende um pedido por e-mail em cerca de 15 minutos: confere a autenticidade do e-mail, recebe a confirmação respondida pelo e-mail da conta, roda `delete-account --uid` contra a produção e apaga o usuário no Firebase; a conta some da API exatamente como pelo app (mesmas travas, marca de exclusão e varredura), e, se a pessoa era a única Admin, o membro ativo mais antigo com conta vira Admin.

## Shape

Reusa o modo de comando do executável da API (`OperationCommands`, AD-004), o modo `ErasureMode.AfterRestore` das `IAccountErasure` (AD-005, a promoção da resposta 231) e os passos (2) a (4) do `DELETE /v1/me` (ADR 0056, D7), extraídos do `DeleteMyAccountHandler` para um passo comum em vez de copiados. As regras que mudam o resultado (quem é apagado, quem é promovido, o que fica) já moram no agregado `Group.EraseAccount` e nas `IAccountErasure`, cobertos pelos testes de unidade e de integração; o comando só decide argumentos, guardas e a linha de saída, coberto por `Sacou.Api.Tests` (processo) e `Sacou.Integration.Tests` (Postgres real).

**Controle contra e-mail falsificado: roteiro, não código (recomendação).** O e-mail mora numa caixa do Gmail fora do sistema (`dados-pessoais.md:97`: "nada disso entra na API, no banco nem nos logs"). Pôr a conferência de SPF/DKIM/DMARC ou a confirmação no código exigiria ler a caixa pela API do Gmail (conta de serviço e segredo novos: pergunta obrigatória ao Gabriel, `CLAUDE.md`, Autonomia 1) e traria o e-mail das pessoas para dentro do sistema, o contrário do inventário. O código fecha o que ele alcança: (a) `--dry-run`, passo obrigatório do roteiro antes da execução, para pegar UID errado antes de escrever; (b) a conta é achada só pelo UID exato do Firebase, nunca por e-mail ou apelido; (c) UID que não existe é recusado com código próprio, sem escrever nada; (d) nada de UID, e-mail ou apelido na saída e no log. O roteiro (S3) traz a conferência do cabeçalho, a confirmação com código aleatório e o registro do atendimento, com o passo a passo literal.

1. `docker run ... <imagem do serviço> delete-account --uid <UID> [--dry-run]` -> `Program.cs` (exists) - `OperationCommands.TryMatch` (exists, ganha o segundo nome) desvia para `DeleteAccountCommand` (new) antes de qualquer rota
2. `DeleteAccountCommand` (new, `Sacou.Api/Operations`) - valida argumentos e `SACOU_DATABASE_URL`, confere que o banco tem o esquema `identity` e que as migrações aplicadas são exatamente as da imagem (nunca migra), e chama `IdentityModule.DeleteAccountAsync` (new)
3. `DeleteAccountByOperatorHandler` (new, fatia `Identity/DeleteAccountByOperator`) - `AuthSubject.Create(uid)` (exists); `IUserStore.FindIdAsync` (exists); sem usuário: procura a marca (`IDeletedAccountStore`, exists, ganha uma leitura `IsMarkedAsync` se não houver) e responde "already erased" ou "no account"
4. Em `--dry-run`: lê `IAccountDeletionBlockers.FindAsync` (exists, porta do Identity implementada pelo Groups, ADR 0056, D6: os grupos `lastAdmin` são os que ganhariam Admin novo) e devolve a prévia; nada escrito. O Identity não lê contrato do Groups (D6), por isso a prévia não conta vínculos
5. Sem `--dry-run`: `AccountErasureSteps` (new, extraído do `DeleteMyAccountHandler`) roda (2) as `IAccountErasure` (exists) em `AfterRestore`, (3) `IDeletedAccountStore.DeleteAsync` (exists: marca + `DELETE` do usuário, sob a trava do UID) e (4) as `IAccountErasure` em `AfterRestore` de novo, como varredura (o D7a continua garantindo o membro que entrou entre (2) e (3))
6. out: uma linha em `stdout` só com números e códigos, código de saída 0/2/3/5; o log leva só números. O `DELETE /v1/me` (exists) passa a chamar o mesmo `AccountErasureSteps` com `Checked` + `Sweep`, sem mudar comportamento

```mermaid
flowchart TD
    A["1. docker run ... delete-account --uid U"] --> B["2. DeleteAccountCommand: argumentos, URL, esquema, migrações"]
    B -- "uso / esquema / migrações" --> X2["exit 2 usage"]
    B --> C["3. DeleteAccountByOperatorHandler: AuthSubject + FindIdAsync"]
    C -- "sem usuário, com marca" --> OK0["exit 0 already erased"]
    C -- "sem usuário, sem marca" --> X3["exit 3 no account"]
    C -- "--dry-run" --> D["4. prévia: grupos lastAdmin"] --> OK1["exit 0 dry run"]
    C --> E["5. AccountErasureSteps: (2) AfterRestore, (3) marca + DELETE, (4) AfterRestore"]
    E -- "DbException" --> X5["exit 5 run again"]
    E --> OK2["6. exit 0 ok, account erased, P new admins, W without admin"]
    F["DELETE /v1/me (exists)"] --> E2["AccountErasureSteps: Checked, marca + DELETE, Sweep"]
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | Nenhum termo muda. `ErasureMode.AfterRestore` ganha um segundo chamador (o operador); o nome passa a descrever "sem conferir bloqueio, com promoção" (ver Assumptions: manter ou renomear). Quem ramifica nele hoje: `GroupsAccountErasure`, `NotificationsAccountErasure`, `ReapplyDeletionsHandler` |
| stored data | Nada a migrar. O comando escreve só onde o `DELETE /v1/me` já escreve (`identity.users`, `identity.player_profiles` em cascata, `identity.deleted_accounts`, `groups.members`, `groups.member_levels`, `groups.invites`, `groups.guests`, aparelhos do Notifications) |
| readers | Painel do operador ("Contas excluídas (60 dias)", ADR 0085) passa a contar também as exclusões do operador, sem mudança (lê a marca). `POST /v1/me` com o UID apagado responde 410 (ADR 0056, D5): o app, se ainda instalado, chama `user.delete()` |

```mermaid
erDiagram
    USERS ||--o| PLAYER_PROFILES : "apagado em cascata"
    USERS ||--o| DELETED_ACCOUNTS : "marca sha256(uid), mesma transação"
    USERS ||--o{ GROUPS_MEMBERS : "user_id vira nulo; active vira left"
    GROUPS_MEMBERS ||--o{ MEMBER_LEVELS : "notas sobre a pessoa apagadas"
    GROUPS_MEMBERS ||--o| GROUPS_MEMBERS : "mais antigo com conta vira Admin"
    USERS ||--o{ PUSH_DEVICES : "apagados"
```

New: nothing - o comando escreve só em tabelas que já existem. One-way constraints: nenhuma.

## Surface

Comando, não rota HTTP. Nada exposto na API publicada: o serviço do Cloud Run nunca passa argumento (AD-004).

`delete-account --uid <UID do Firebase> [--dry-run]` (as duas opções em qualquer ordem; cada uma no máximo uma vez; caixa exata)

| Entrada | Obrigatória | Padrão |
|---|---|---|
| `--uid <UID>` | sim; o **User UID** da conta no Console do Firebase (Authentication → Users), validado por `AuthSubject.Create` | - |
| `--dry-run` | não | ausente = executa |
| `SACOU_DELETE_UID` (Parte 2, condição da revisão de segurança da Parte 1) | no lugar de `--uid`, nunca junto (os dois → 2); é a forma do roteiro, para o UID não ficar no argv do `docker run` | - |
| `SACOU_DATABASE_URL` | sim; o banco do ambiente com o papel da API (segredo `sacou-database-url-<env>`) | - |

| Saída (uma linha em `stdout`, nunca UID, hash, id, apelido, nome de grupo, URL ou senha) | Código |
|---|---|
| `delete-account: ok, account erased, <P> groups with a new admin, <W> groups left without admin, <s> s` | 0 |
| `delete-account: ok, already erased; nothing to do` (sem usuário, marca presente) | 0 |
| `delete-account: dry run, account found, <P> groups would get a new admin; nothing written` | 0 |
| `delete-account: usage: delete-account --uid <Firebase UID> [--dry-run], with SACOU_DATABASE_URL: <problema>` (argumento ausente, repetido, desconhecido ou UID inválido; URL ausente; banco sem esquema `identity`; migrações do banco diferentes das da imagem) | 2 |
| `delete-account: no account with this uid; nothing written` (sem usuário e sem marca: UID errado, ou pessoa que nunca entrou na API) | 3 |
| `delete-account: failed (<código>); run again` (falha do banco no meio, também a embrulhada pela estratégia de reexecução do Npgsql, ou Ctrl+C; cada passo é idempotente) | 5 |
| `delete-account: failed (database-unavailable); run again` (Parte 2: o banco não abre na conferência do esquema; nada escrito) | 5 |
| Exceção não tratada de outro tipo: pilha do .NET, código diferente | outro |

Quem: só quem tem a URL do banco (Gabriel, no Cloud Shell, pelo Secret Manager). Sem a URL, o comando não alcança nada.

## Landing

| One-way door | Literal shape | Alternative rejected |
|---|---|---|
| - | - | - |

- None - nada persistido muda, o contrato público não muda e o padrão de comando já existe (AD-004). As decisões abaixo são reversíveis por refatoração e ficam no ADR 0091 da S3: (a) o comando nunca aplica migração (recusa com 2), ao contrário do `reapply-deletions`, porque roda contra o banco vivo e migrar fora do deploy quebraria o "expandir e depois contrair" de `deploy.md`; (b) passo comum `AccountErasureSteps` com o modo da primeira passada e o da varredura como parâmetros; (c) controle do e-mail falsificado no roteiro, não no código.

## Criteria

### S1: o operador apaga uma conta pelo UID, com a promoção (P1) · Parte 1 · ~550 linhas

Ponta a ponta: argumento, `OperationCommands`, handler, passo comum extraído do `DELETE /v1/me`, as exclusões existentes, linha de saída e o teste de integração com Postgres real e o processo real.

**Acceptance Criteria**

1. WHEN o comando roda com `--uid` de A, que tem conta, perfil, um grupo G1 onde é a única Admin com B (Co-admin, `joined_at` mais antigo) e C (Jogador), uma nota sobre A, um convite válido criado por A e um aparelho THEN o sistema SHALL apagar `identity.users` e o perfil de A, gravar a marca `sha256(uid)` com `deleted_at` = agora, deixar os membros de A com `user_id` nulo (o ativo vira `left`, `left_at` = agora), apagar as notas sobre A, revogar o convite, apagar o aparelho, promover B a Admin e sair com 0 e `delete-account: ok, account erased, 1 groups with a new admin, 0 groups left without admin, <s> s`
   - B e C com o mesmo `joined_at` → o de menor `MemberId` vira Admin; grupo G2 em que A é Admin sozinha, só com um convidado → `1 groups left without admin` e o nome do convidado apagado (ADR 0056, D2); D, sem relação com A → conta, perfil, membros e aparelhos iguais
2. WHEN A era Admin de um grupo **e** havia outro Admin ativo THEN o sistema SHALL não promover ninguém nesse grupo e não contá-lo em nenhum dos dois números
3. WHEN, depois do comando, A chama `POST /v1/me` com um token ainda válido THEN o sistema SHALL responder 410 `identity.account-deleted` sem criar linha; outra rota → 403 `identity.user-not-registered` (ADR 0056, D5)
4. WHEN o comando roda de novo com o mesmo UID THEN o sistema SHALL sair com 0 e `delete-account: ok, already erased; nothing to do`, sem mudar nenhuma linha (contagens de todas as tabelas iguais)
5. IF não existe usuário com o UID e não existe marca dele THEN o sistema SHALL sair com 3 e `delete-account: no account with this uid; nothing written`, sem gravar marca
6. IF `--uid` falta, vem sem valor, vem duas vezes, há argumento desconhecido, ou o UID não passa em `AuthSubject.Create` THEN o sistema SHALL sair com 2 e `delete-account: usage: ...`, sem abrir conexão
   - `--uid` sozinho → 2; `--uid a b` → 2; `--uid "  "` → 2; `--UID x` → 2; `--dry-run --dry-run --uid x` → 2
7. IF `SACOU_DATABASE_URL` falta ou está vazia THEN o sistema SHALL sair com 2, citando só o nome da variável
8. The system SHALL escrever na saída e no log só números e códigos: nenhum UID, hash (nem em hexadecimal), `UserId`, `MemberId`, `groupId`, apelido, nome de grupo, URL do banco nem senha
   - teste L1: saída e log capturados de toda a bateria da S1 e da S2 não contêm o UID de A, o hex de `sha256(uid)`, o apelido de A, o nome de G1, os ids de A e de B nem a senha da URL
9. The system SHALL apagar pelo mesmo caminho do `DELETE /v1/me`: o passo comum (`AccountErasureSteps` ou nome equivalente) roda (2) as `IAccountErasure`, (3) `IDeletedAccountStore.DeleteAsync` e (4) as `IAccountErasure` de novo; o operador usa `AfterRestore` nas duas passadas, o `DELETE /v1/me` usa `Checked` e `Sweep`
   - os testes existentes do `DELETE /v1/me` (`AccountDeletionTests`, C4/C5 do D7a, L1) passam sem mudança; teste novo com uma `IAccountErasure` que grava os modos recebidos: operador → `[AfterRestore, AfterRestore]`, nunca `Checked`
10. The system SHALL rodar o comando sem abrir porta HTTP nem mapear rotas, e o serviço sem argumento SHALL subir como hoje (`/health` 200); `OperationCommands.TryMatch` SHALL reconhecer `delete-account` e `reapply-deletions` só com o nome exato no primeiro argumento

### S2: prévia, guardas do banco vivo e falha no meio (P1) · Parte 2 · ~300 linhas

O operador vê o efeito antes de escrever, o comando nunca mexe no esquema da produção e nunca deixa achar que deu certo quando não deu.

**Acceptance Criteria**

11. WHEN o comando roda com `--dry-run` e o UID de A (do critério 1) THEN o sistema SHALL sair com 0 e `delete-account: dry run, account found, 1 groups would get a new admin; nothing written`, sem mudar nenhuma linha (contagens de todas as tabelas iguais e A ainda com conta)
    - `--dry-run` com UID sem usuário e sem marca → 3 (o mesmo do critério 5); com marca → 0 `already erased`; `--dry-run --uid U` e `--uid U --dry-run` → mesma saída
12. IF o banco não tem o esquema `identity` THEN o sistema SHALL sair com 2, sem criar nada
13. IF as migrações aplicadas no banco não são exatamente as que a imagem conhece, em qualquer módulo (pendente na imagem, ou aplicada no banco e desconhecida da imagem) THEN o sistema SHALL sair com 2 (`database migrations differ from this image (run the image deployed in the service)`), sem aplicar migração e sem escrever
    - banco uma migração atrás → 2 e `__EFMigrationsHistory` igual; banco com migração a mais (imagem velha) → 2
14. IF o banco falha depois de começar a apagar THEN o sistema SHALL sair com 5 e `delete-account: failed (<código>); run again`, logando só o tipo da exceção, e a execução seguinte SHALL terminar o que faltou
    - `IAccountErasure` de teste que lança `DbException` na primeira passada → 5, usuário ainda existe; segunda execução sem a falha → 0 `account erased`. Falha na varredura (4), depois da marca → 5; segunda execução → 0 `already erased` (risco aceito do ADR 0056, D7: a varredura não se repete, ver Risks)
15. WHILE a API serve o mesmo banco, WHEN um aceite de convite de A segura a transação entre resolver o usuário e gravar o membro e o comando roda inteiro THEN o sistema SHALL responder 403 `identity.user-not-registered` ao aceite ou apagar o membro na varredura: nenhum `groups.members` ativo com o `user_id` de A no fim (a garantia D7a, agora com o operador como chamador; reusar o arranjo dos testes C4/C5)
16. WHEN um grupo excluído (ADR 0089) tem A como única Admin e outro membro ativo com conta THEN o sistema SHALL desligar o vínculo de A como no `DELETE /v1/me` e aplicar a mesma promoção que o `AfterRestore` aplica hoje (o desenvolvedor confirma o comportamento atual com um teste e o registra no ADR 0091; não muda o `AfterRestore`)

### S3: o roteiro do pedido por e-mail, a documentação e o desbloqueio (P1) · Parte 2 · ~250 linhas de docs

**Acceptance Criteria**

17. The system SHALL ter `docs/operacao/exclusao-por-email.md` com o roteiro do Gabriel, nesta ordem, cada passo com o que fazer quando falha:
    1. Anotar a data de chegada (o prazo de 15 dias conta dela, resposta 252) e pôr o rótulo `Exclusão` na conversa do Gmail.
    2. **Autenticidade:** Gmail → "Mostrar original": exigir em `Authentication-Results` (de `mx.google.com`) `spf=pass`, `dkim=pass` com `header.d` igual ao domínio do remetente (ou domínio pai dele) e `dmarc=pass` com `header.from` igual ao domínio do remetente. Qualquer `fail` ou `softfail` → não apagar, responder pedindo que escreva do e-mail da conta; DMARC ausente → resposta da pergunta 291.
    3. **Conta:** Console do Firebase → Authentication → Users → buscar o e-mail exato do remetente; sem conta → responder com o modelo "não achamos conta com este e-mail; escreva do e-mail que você usa para entrar". Copiar o **User UID** da linha achada (nunca para o chat, o repositório, um arquivo ou um e-mail).
    4. **Confirmação:** mandar **mensagem nova** (não "responder") ao e-mail da conta, com o modelo em pt-BR e um código de 6 caracteres gerado na hora (`openssl rand -hex 3` no Cloud Shell), pedindo que a pessoa responda com o código. Só seguir quando a resposta voltar com o código e com o passo 2 também `pass` nela. Sem resposta no prazo da pergunta 292 → encerrar sem apagar, com o modelo de encerramento.
    5. **Prévia e exclusão** no Cloud Shell, com a imagem que o serviço está rodando (por digest, lida do `gcloud run services describe`), a URL do banco por `read -rs` direto do segredo `sacou-database-url-<env>` e o UID por `read -rs` (nunca digitado na linha de comando nem no histórico): primeiro `--dry-run` (esperado `dry run, account found`; 3 → UID errado, voltar ao passo 3), depois sem `--dry-run` (esperado `exit 0`), com a tabela de códigos 2, 3, 5 e "outro" no formato de `backup.md`, e as variáveis que a imagem exige para partir (o desenvolvedor confere na S1 quais validações rodam antes do `TryMatch` e lista os `-e` exatos).
    6. **Firebase:** depois do `exit 0`, apagar o usuário no Console (Authentication → Users → menu da linha → excluir) e conferir que a busca pelo e-mail não acha mais nada.
    7. **Admin novo:** se `P > 0`, nada a fazer (o Admin novo vê o papel no app); se `W > 0`, anotar no diário (grupo sem Admin, como no app).
    8. **Resposta e registro:** responder à pessoa com o modelo (o que foi apagado, o que fica e por quanto tempo, copiados de `docs/legal/exclusao-de-conta.md`), dentro dos 15 dias; a conversa inteira (pedido, confirmação, resposta, encerramento) fica na caixa com o rótulo por 5 anos (resposta 252), sem o UID em nenhuma mensagem.
    9. **Limpeza:** `unset` das variáveis; conferir com `history | tail` que nem o UID nem a URL aparecem.
18. The system SHALL trocar em `docs/operacao/deploy.md` a seção "Pedido de exclusão por e-mail até a E6.9" por um link para o roteiro novo, e tirar de `pendencias.md` as linhas 208 e 210 (a 210 registrada como resolvida pela E6.9, na forma confirmada pelo Gabriel)
19. The system SHALL ter o ADR 0091 (comando `delete-account`: o segundo comando do AD-004, `AfterRestore` com segundo chamador, o passo comum, nunca migrar, `--dry-run`, o controle do e-mail no roteiro com o motivo), a nota no ADR 0056, D7 (terceiro chamador), a nota no ADR 0087, porta 1, e a linha do AD-005 em `.specs/STATE.md` atualizada
20. The system SHALL atualizar `docs/seguranca/modelo-de-ameacas.md`: na 8a, a linha S/T passa de "Até a E6.9, à mão" para o roteiro e o comando; seção nova "Exclusão pelo operador (E6.9)" com, no mínimo: UID errado copiado do Console (barreira: busca pelo e-mail exato, `--dry-run`, código 3; resta: UID de outra conta existente, aceito, o operador confere a linha do Console), e-mail forjado (passos 2 e 4), credencial de escrita da produção no Cloud Shell (`read -rs`, contêiner `--rm`, `unset`), UID no histórico do shell (`read -rs`), imagem diferente do banco (critério 13), falha entre (3) e (4) (aceito, D7)
21. The system SHALL atualizar `docs/seguranca/dados-pessoais.md` (linha 97: a confirmação e o código entram no registro da caixa; linhas 20 e 103: o operador apaga pelo comando e apaga o usuário no Firebase), `docs/operacao/google-play.md` (tirar a condição "só depois da 253" do link de exclusão) e `docs/seguranca/lgpd-checklist.md` G2
22. WHERE o Gabriel aprovar a pergunta 293 THEN `docs/legal/exclusao-de-conta.md` e os textos da seção "Sem o app" (`WebTexts`) SHALL dizer que uma confirmação vai para o e-mail da conta e que a exclusão acontece depois da resposta (texto exato da resposta; conferir `/excluir-conta` no navegador, no teste)
23. The system SHALL ter o ensaio no ambiente de teste anotado no diário: uma conta de teste criada no app, pedido por e-mail de teste, passos 2 a 8 seguidos, as duas linhas de saída (`dry run` e `ok`) e o `exit 0` copiados, a conta sumida do Firebase e "Contas excluídas (60 dias)" do painel do operador com +1

## Out of scope

| Excluded | Why |
|---|---|
| Ler a caixa do encarregado pela API do Gmail (conferir SPF/DKIM/DMARC ou a confirmação no código) | Conta de serviço e segredo novos (pergunta obrigatória ao Gabriel) e e-mail de pessoas entrando no sistema, contra `dados-pessoais.md:97`; o roteiro cobre o piloto |
| Apagar o usuário do Firebase pelo comando | A API não usa o FirebaseAdmin (pergunta 63); exigiria credencial nova. O roteiro manda apagar no Console; o 410 cobre quem ainda tem o app |
| Buscar a conta por e-mail no comando | A API não guarda e-mail (`dados-pessoais.md:20`) |
| Aviso (push ou e-mail) ao membro promovido a Admin | Não há tipo de notificação para isso; o papel aparece no app. Ver Assumptions |
| Tabela de registro dos atendimentos | O registro é a caixa do encarregado por 5 anos (resposta 252); uma tabela guardaria dado pessoal sem necessidade |
| Rota no painel do operador | Mesma razão da pergunta 228: escrita destrutiva exposta na internet |
| Pedido de acesso, correção ou exportação por e-mail | Outro direito; o roteiro cobre só a exclusão |
| Login com Apple (e-mail de retransmissão) | Fora do piloto (Android) |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
|---|---|---|---|
| Controle do e-mail falsificado | Roteiro do operador (S3); no código, `--dry-run`, UID exato e código 3 | Ver Shape; o achado da segurança da E6.4 pede que "o operador exija", sem exigir código | n |
| Simulação | `--dry-run` opcional; sem ele, executa (a forma literal da resposta 253, `delete-account --uid`); o roteiro sempre roda a prévia antes | Mantém o comando pedido; a prévia é passo obrigatório do roteiro | n |
| Modo das duas passadas | `AfterRestore` na primeira e na varredura | Na primeira, porque quem pede por e-mail não tem como passar o papel; na varredura, porque um grupo criado entre (2) e (3) deixaria um Admin sem herdeiro | n |
| Nome do modo | Manter `ErasureMode.AfterRestore` e ampliar o comentário (o desenvolvedor pode renomear na S1 se couber no corte, atualizando AD-005) | Reversível; menos arquivos na parte sensível | n |
| Migrações | Nunca aplicar; recusar com 2 se diferentes | Banco vivo da produção; migração só pelo deploy | n |
| UID sem usuário e sem marca | Código 3, nada gravado | UID errado é o erro mais provável; gravar marca de lixo esconderia o erro | n |
| Membro promovido | Nenhum aviso | Mesmo comportamento da reexclusão (231); o Admin novo pode passar o papel | n |
| Imagem do comando | A do serviço, por digest do Artifact Registry | Garante as mesmas migrações (critério 13) e o mesmo código da exclusão do app | n |

**Open questions:**

- **291 (`blocks go-live`, só o roteiro).** Pedido cujo domínio não dá `dmarc=pass` por não ter registro DMARC (Gmail, Outlook, Yahoo e iCloud têm): (1) não apagar; responder que a exclusão desse e-mail só pode ser feita pelo app; (2) aceitar se `spf=pass` **e** `dkim=pass` alinhados ao domínio no pedido e na resposta à confirmação; (3) aceitar só com a confirmação respondida. **Recomendação: 2** (a confirmação por mensagem nova com código já prova o controle da caixa; DKIM alinhado é o que o DMARC conferiria; a 1 deixa a pessoa sem saída, contra a LGPD).
- **292 (`blocks go-live`, só o roteiro).** Prazo para a resposta à confirmação. **Recomendação: lembrete no 7º dia e encerrar sem apagar no 14º**, com o modelo "não recebemos a confirmação; escreva de novo quando quiser", dentro dos 15 dias da 252.
- **293 (`open`).** Frase nova na página `/excluir-conta` ("Sem o app"): "Vamos mandar uma confirmação para o e-mail da conta. A exclusão acontece depois da sua resposta." **Recomendação: sim** (a pessoa não estranha a mensagem nem a toma por golpe).
- **Confirmação (`pendencias.md:210`).** "Nenhum jogador real na produção antes da E6.9": com este plano, a condição vira "antes do ensaio do critério 23 anotado no diário". **Recomendação: confirmar nessa forma.**

## Differences from the source

None - não há tela no app; a página `/excluir-conta` só muda se a 293 for aprovada.

## Sources

- Resposta 253 (`perguntas.md:317`) - binding - o comando e a promoção
- Respostas 251, 252, 231 e 199 - binding - remetente, prazo e guarda, herdeiro, canal
- `pendencias.md:208,210` e `modelo-de-ameacas.md` 8a - binding - o controle contra e-mail falsificado
- ADR 0056 (D2, D3, D5, D6, D7, D7a, D11), ADR 0087, `.specs/features/E6.3/plan.md`, AD-004 e AD-005 - binding - o caminho de exclusão e o padrão de comando a reusar
- ADR 0089, D2, D3 e D6 - binding - vínculos em grupo excluído
- `docs/operacao/backup.md` (passo 5 do ensaio) - formato do roteiro e da tabela de códigos a copiar
- `DeleteMyAccountHandler`, `ReapplyDeletionsHandler`, `ReapplyDeletionsCommand`, `OperationCommands` - o que se reusa

## Parts and review

| Parte | Fatias | Tamanho | Revisão |
|---|---|---|---|
| 1 | S1 | ~550 linhas (comando ~150, handler e passo comum ~150, testes ~250) | `revisor` Opus **e** `revisor-seguranca` Opus separados; `testador` Sonnet |
| 2 | S2 + S3 | ~300 de código e testes + ~250 de docs | um único Opus faz as duas revisões (regra 3 da economia); `testador` Sonnet |

O ensaio do critério 23 é do Gabriel (comandos no Cloud Shell), depois do merge da Parte 2 e do deploy no teste. A S3 só fecha com as respostas 291 e 292.

## Test notes (para o desenvolvedor e o testador)

- **Unidade, `Sacou.Api.Tests/Operations`:** `OperationCommandsTests` (os dois nomes, caixa exata, sem argumento → `null`); `DeleteAccountCommandTests` com o parser (critério 6, todos os exemplos, opções em qualquer ordem) e com `SACOU_DATABASE_URL` ausente (7). `OperationCommandProcessTests`: o processo real com `delete-account` sem argumentos sai com 2 e não abre porta (10).
- **Integração, `Sacou.Integration.Tests/Identity/OperatorAccountDeletionTests.cs`** (ao lado de `AccountDeletionTests`, reusando `GroupWorld`): casos 1 a 5, 9, 11 a 16, rodando o comando pelo `IOperationCommand` com `StringWriter` e, em pelo menos um caso, como processo (código de saída real). Contagem de todas as tabelas antes e depois para 4, 5 e 11. L1 (8) sobre a saída e o log de todos os casos.
- **Regressão:** `AccountDeletionTests`, `ReapplyDeletionsTests`, `ReapplyDeletionsRefusalTests` e o teste de ordem das `IAccountErasure` passam sem mudança (9).
- **Sabotagens sugeridas ao testador:** trocar `AfterRestore` por `Sweep` na primeira passada (1 deve falhar: ninguém promovido); tirar a varredura (15 deve falhar); escrever o UID na linha de saída (8); aplicar migrações em vez de recusar (13); gravar marca quando não há usuário (5); aceitar `--UID` (6).
- **Sem golden do vôlei** (não é regra do jogo); a regra do herdeiro já tem testes de domínio da E6.3.

## Risks

- **UID de outra pessoa colado no comando** (erro do operador): a busca pelo e-mail exato, a prévia e o código 3 não pegam um UID de outra conta **existente**. Resta a atenção do operador; o ADR 0091 registra como aceito.
- **Falha entre (3) e (4)** não é curada pela segunda execução (a mesma exceção do ADR 0056, D7): sobra no máximo um vínculo criado nesse instante, sem usuário e sem dado exposto.
- **Partida da imagem fora do Cloud Run:** sem `ASPNETCORE_ENVIRONMENT`, o .NET parte em `Production`, e a API recusa subir sem `DataProtection:ContactEmail` (E6.4) e outras opções; se essa validação roda antes do `TryMatch`, o comando precisa dos mesmos `-e`. O desenvolvedor confere na S1 e o roteiro lista os valores. Vale conferir o roteiro do `reapply-deletions` em `backup.md`, que não passa essa variável e pode ter quebrado depois da E6.4.
- **Credencial de escrita da produção no Cloud Shell** (o papel da API): `read -rs`, contêiner `--rm`, `unset` no fim; Cloud Shell só do Gabriel.
- **Prazo de 15 dias** depende do operador ler a caixa; o roteiro sugere conferir a caixa duas vezes por semana (sem automação no piloto).
