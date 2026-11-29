# E6.12 · Revisão do fluxo de grupo para o admin

**Approved**: <a escrever quando o Gabriel aprovar - AAAA-MM-DD - user: "palavras dele">
**Settled mid-build:** none
**Review:** <a escrever quando a revisão for enviada>
**Fix pass:** <a escrever quando a correção for feita>

> **Depende do Gabriel antes do código:** a pergunta 266 (tela 19 sem as abas do design) é `blocks` para a S2; as 267 a 270 são `blocks` para a S3. A S1 só depende da 265. Perguntas no fim do arquivo, cada uma com a recomendação.

## Problem

Hoje, para quem organiza um racha e nunca abriu o app:

- Tocar no cartão do grupo (tela 17) abre só as rodadas do grupo. Membros, convite e "Como jogamos" só aparecem como links pequenos no rodapé do cartão, e a tela de rodadas não tem caminho para nenhum deles. O Gabriel procurou os membros depois de alguém aceitar o convite e só achou a lista da rodada (a tela 21, "Adicionar quem confirmou no WhatsApp", e os confirmados da 06).
- Quem aceita o convite do grupo entra sempre avulso (`Group.Join`, `GroupMember.Joining` e `Return` com `MemberType.DropIn`). A tela 19 abre na aba "Mensalistas", então a pessoa que acabou de entrar não aparece ali: ela está na aba "Avulsos". Para o admin, o convite "não funcionou".
- O convite do grupo (tela 19d, link `/c`) e o link da rodada (botão "Mandar no WhatsApp" da 06, link `/r`) têm o mesmo nome de botão e nenhuma frase que diga a diferença: um põe a pessoa no grupo, o outro põe na lista daquela rodada (e no grupo como avulso).
- A lista de membros mistura três coisas em abas (mensalistas, avulsos, convites), e o convidado sem conta fica junto dos avulsos.

Evidência: a mensagem do Gabriel em `request.md`; nenhum dado de uso.

**Quando sair:** quem toca no grupo vê, no topo, "Membros" (com o número de pessoas), "Como jogamos" e, se organiza, "Convidar para o grupo". A tela de membros mostra todo mundo numa lista só, separada em Mensalistas, Avulsos e Convidados sem conta. Ao gerar o convite, o admin escolhe se quem entrar vira mensalista ou avulso, e a pessoa aparece na seção certa. O link da rodada só aparece na rodada, com o nome "Mandar link da rodada" e uma frase do que ele faz. Nenhuma função some: as que mudam de lugar estão na tabela "Para onde foi cada função".

## Shape

Reaproveita as telas e rotas que existem (rodadas do grupo, 19, 19c, 19d, a página `/c`, `POST/GET /v1/groups/{groupId}/invites`, prévia e aceite), sem tela nova e sem rota nova; só acrescenta o tipo ao convite. As regras que mudam um resultado rodam onde os testes alcançam: o tipo de quem entra no agregado `Group` (xUnit, `Sacou.Modules.Groups.Tests`); as seções e contagens da tela 19, os atalhos da tela do grupo e o link guardado por tipo em seletores e fluxos puros do app (Vitest); o texto da prévia no reducer e na view da página web (Vitest de `apps/web`).

1. Toque no cartão (17) -> `GroupRoundsScreen` (exists, vira "tela do grupo") - lê `useGroup` (exists, `activeMembers` e `role`) e `useGroupRounds` (exists); mostra os atalhos e as rodadas.
2. "Membros" -> `MembersScreen` (exists) - lê `listMembers` (exists) e agrupa por `membersSections` (new, puro) em Mensalistas, Avulsos e Convidados sem conta; sem abas.
3. "Convidar para o grupo" -> `InviteScreen` (exists) - o reducer guarda o tipo escolhido; `openInviteLink(deps, groupId, memberType)` (exists, ganha o tipo) lê `InviteLinkStore` por grupo e tipo (door 3) e confere em `listInvites` que o convite ainda vale e tem o mesmo tipo; senão chama `createInvite(groupId, memberType)`.
4. `POST /v1/groups/{groupId}/invites { memberType }` (exists, door 2) -> `CreateInviteHandler` (exists) -> `Group.CreateInvite` (exists) - confere `ManageInvites` e, para `regular`, também `ChangeMemberType`; persiste `GroupInvite.MemberType` em `groups.invites.member_type` (door 1).
5. Pessoa abre `/c#token` -> `POST /v1/invites/preview` (exists) devolve também `memberType` -> a página mostra "14 membros · você entra como mensalista".
6. `POST /v1/invites/accept` (exists) -> `Group.Accept` (exists) -> `Join(person, invite.MemberType, ...)` (door 4): nova ou volta com o tipo do convite, sempre `Player`; ativo fica como está; removido 403.
7. Link da rodada: `Group.JoinAsDropIn` (exists) passa `DropIn` ao mesmo `Join`; nada muda para quem entra pelo `/r`.
8. out: a 19 relê os membros ao abrir (`refetchOnMount: "always"` só nessa tela) e mostra a pessoa na seção do tipo dela.

```mermaid
sequenceDiagram
    participant A as App (19d)
    participant S as InviteLinkStore
    participant API as Groups API
    participant G as Group (agregado)
    participant W as Página /c
    A->>S: 3. read(groupId, memberType)
    A->>API: 3. GET invites (confere id e tipo)
    A->>API: 4. POST invites { memberType }
    API->>G: 4. CreateInvite(actor, type)
    G-->>API: 4. invite com member_type
    API-->>A: 4. 201 { inviteId, token, expiresAt, memberType }
    W->>API: 5. POST invites/preview { token }
    API-->>W: 5. { groupName, activeMembers, alreadyMember, memberType }
    W->>API: 6. POST invites/accept { token }
    API->>G: 6. Accept -> Join(person, invite.MemberType)
    API-->>W: 6. 201 { groupId, memberId } ou 200
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | "Membro novo entra avulso" passa a ser "membro novo entra com o tipo do caminho": o tipo do convite pelo `/c`, avulso pelo `/r`, avulso para quem cria o grupo e para o convidado sem conta. Quem decide hoje: `GroupMember.Joining`, `GroupMember.Return`, `Group.Join` |
| domain | `GroupInvite` ganha `MemberType`. Quem lê o convite: `Group.Accept`, `RevokeInvitesOfPowerless` (não muda: perder `ManageInvites` revoga qualquer tipo), a lista e a prévia |
| stored data | `groups.invites.member_type`, `NOT NULL DEFAULT 'drop_in'`: os convites que já existem ficam avulso, que é o que eles fazem hoje (backfill pela própria migração) |
| stored data (aparelho) | Link guardado no `expo-secure-store`: o avulso continua na chave de hoje (`sacou.invite.<groupId>`), o mensalista ganha `sacou.invite.<groupId>.regular`. Nada a migrar |
| readers | Tela 19d (tipo e "Links valendo"), página `/c` (prévia), aba Grupos e tela do grupo (atalhos), tela 06 (nome do botão do link da rodada), `docs/dominio/grupos.md`, contrato OpenAPI e tipos gerados do app |

```mermaid
erDiagram
    GROUPS ||--o{ MEMBERS : "tem"
    GROUPS ||--o{ INVITES : "tem"
    MEMBERS ||--o{ INVITES : "criou"
    INVITES ||--o{ MEMBERS : "admite com member_type"
```

New: a coluna `invites.member_type` e a regra "o convite define o tipo de quem entra". One-way constraints: `member_type` `NOT NULL`, `CHECK (member_type IN ('regular','drop_in'))` (door 1).

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `POST /v1/groups/{groupId}/invites` | corpo opcional `{ memberType: "regular" \| "dropIn" }`; sem corpo ou sem o campo = `dropIn` | `{ inviteId, token, expiresAt, memberType }` | `201`; `400` (valor desconhecido, `null`, campo a mais); `403 groups.forbidden`; `404 groups.group-not-found`; `409 groups.invite-limit`; `429` | Admin e Co-admin (`ManageInvites`; `regular` também exige `ChangeMemberType`, hoje os mesmos papéis). Placar e Jogador: 403. Não membro: 404 |
| `GET /v1/groups/{groupId}/invites` | nada | item ganha `memberType` | `200`; `403`; `404` | `ManageInvites` |
| `POST /v1/invites/preview` | `{ token }` | ganha `memberType` | `200`; `404 groups.invite-invalid`; `403 identity.user-not-registered` | usuário registrado com o token |
| `POST /v1/invites/accept` | `{ token }` | igual | igual; o tipo de quem entra muda | usuário registrado com o token |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Coluna do tipo no convite | `ALTER TABLE groups.invites ADD member_type text NOT NULL DEFAULT 'drop_in'`, `CHECK ck_invites_member_type (member_type IN ('regular','drop_in'))` montado de `ColumnValues`; `InviteRow.MemberType`; `GroupInvite.MemberType` | Tabela de "convite por tipo" ou dois convites fixos por grupo: o convite já é a unidade revogável, e o limite de 20 já conta por convite |
| 2. Contrato de criação | Corpo opcional `{ memberType }`; ausente = `dropIn`; `memberType` na resposta, na lista e na prévia | Campo obrigatório: o app que já está no teste interno da Play manda `POST` sem corpo e passaria a receber 400 até atualizar |
| 3. Chave do link no aparelho | `sacou.invite.<groupId>` = avulso (a de hoje); `sacou.invite.<groupId>.regular` = mensalista; o índice continua por grupo e `clearAll` apaga as duas | Uma chave só com o tipo no JSON: trocar de tipo apagaria o outro link, e o admin geraria um convite novo a cada troca, enchendo os 20 |
| 4. Regra do tipo na entrada | `Group.Join(person, MemberType type, personActiveGroups, now)`, chamado por `Accept` com `invite.MemberType` e por `JoinAsDropIn` com `MemberType.DropIn`; `GroupMember.Joining(user, type, now)` e `Return(type, now)`; ativo nunca muda | Mudar o tipo do membro ativo que aceita de novo: o mesmo link viraria uma forma de rebaixar mensalista ou de promover avulso sem o admin ver |

- Nothing else in this change is hard to reverse. As doors 1 e 4 vão para um ADR novo (**ADR 0090**, "Tipo no convite do grupo e tela do grupo"; a 0089 é da E6.10), com uma nota no ADR 0040 (D9 e D10) e no ADR 0049 (D6 e D7), e para `.specs/STATE.md` quando o plano for aprovado.

## Para onde foi cada função

| Função | Onde estava | Onde fica |
| --- | --- | --- |
| Abrir Membros | Link "Membros" no rodapé do cartão (17), só para quem organiza | Continua no rodapé **e** ganha o atalho "Membros" no topo da tela do grupo, para todos |
| Abrir Como jogamos | Rodapé do cartão (17) e engrenagem da 06 | Continua nos dois **e** ganha o atalho no topo da tela do grupo |
| Convidar | Botões "Convidar por link" e "QR do grupo" no fim da 19 | Um botão "Convidar para o grupo" no fim da 19 **e** na tela do grupo (quem organiza); o QR continua dentro da 19d |
| Lista de convites e "Revogar" | Aba "Convites" da 19 | Seção "Links valendo" no fim da 19d (pergunta 266) |
| Mudar mensalista × avulso | Folha 19c | Igual (19c), e a seção onde a pessoa está diz o tipo |
| Link da rodada | Botão "Mandar no WhatsApp" na 06 | Mesmo lugar, com o nome "Mandar link da rodada" e uma linha explicando |

## Interface

### Tela do grupo (hoje "Rodadas do grupo", sem desenho no `design/mvp`, ADR 0075)

```
 ‹  Racha de terça                    [ + Nova rodada ]
    Você é admin
 ┌──────────────────────┐ ┌──────────────────────┐
 │ 👥 Membros            │ │ ⚙ Como jogamos        │
 │ 14 no grupo           │ │ Regras do grupo       │
 └──────────────────────┘ └──────────────────────┘
 [ 🔗 Convidar para o grupo ]          (só Admin e Co-admin)
 Próximas
   Ter 3/12 · 20h30 · 12/14 · 1 na espera
 Recentes
   ...
```

### Tela 19, Membros (`design/mvp/Membros.dc.html`, com as diferenças da pergunta 266)

```
 ‹  Racha de terça · você é admin
 Membros   14 no grupo
 [! 3 notas para confirmar. ... Revisar]          (Admin e Co-admin)
 🔒 A nota é usada no sorteio. Só admins veem.
 MENSALISTAS (9)
   (JO) João  [Admin]   Ponteiro · mensalista · você      3,5  ⋯
   ...
 AVULSOS (4)
   (DA) Davi  [Jogador] Central · avulso                  3,0  ⋯
 CONVIDADOS SEM CONTA (1)
   (LE) Léo   [Sem conta] Ponteiro · avulso · entrou pelo WhatsApp  ⋯
 ───────────────────────────────────────────────
 [ 🔗 Convidar para o grupo ]                      (Admin e Co-admin)
```

### Tela 19d, Convidar para o grupo (`design/mvp/Convidar.dc.html` mais o tipo)

```
 ‹  Racha de terça · membros
 Convidar para o grupo
 Quem entrar por este link fica no grupo e vê todas as rodadas.
 Entra como   ( Mensalista ) ( Avulso )
 Mensalista tem prioridade na lista de cada rodada.
                [  QR  ]
 Mostre na quadra para quem chegou.
 [ sacou.app/c#K7fQ2x…                 Copiar ]
 [ 🔗 Mandar no WhatsApp ]
   Desativar este link e gerar outro
 O link vale até você desativar.
 LINKS VALENDO (2)
   Mensalista · criado em 12 nov · 3 entradas   [Revogar]
   Avulso · criado em 2 nov · 1 entrada         [Revogar]
 Só para uma rodada? Mande o link da rodada, na tela da rodada.
```

### Tela 06, botão do link da rodada (sem desenho no `design/mvp`; existe desde a E3.12)

```
 [ ↗ Mandar link da rodada ]
 Quem tocar VOU entra na lista desta rodada e no grupo, como avulso.
```

### Página `/c` (prévia)

```
 Racha de terça
 14 membros · você entra como mensalista
 [ ENTRAR NO GRUPO ]
```

### Textos pt-BR (novos ou trocados)

| Chave sugerida | Texto |
| --- | --- |
| `groupRounds.membersShortcut` / `membersCount(n)` | "Membros" / "1 no grupo", "14 no grupo" |
| `groupRounds.settingsShortcut` / `settingsHint` | "Como jogamos" / "Regras do grupo" |
| `groupRounds.roleLine` | "Você é admin", "Você é co-admin", "Você é placar", "Você é jogador" (de `members.roleInHeader`) |
| `members.inviteToGroup` (rodapé da 19 e tela do grupo) | "Convidar para o grupo" |
| `members.count(n)` | "1 no grupo", "14 no grupo" |
| `members.sections.regular(n)` / `dropIn(n)` / `guests(n)` | "Mensalistas (9)" / "Avulsos (4)" / "Convidados sem conta (1)" |
| `members.sections.noRegular` | "Ninguém é mensalista ainda. Toque em ⋯ ao lado da pessoa para mudar." |
| `invite.title` | "Convidar para o grupo" |
| `invite.intro` | "Quem entrar por este link fica no grupo e vê todas as rodadas." |
| `invite.typeLabel` / `regular` / `dropIn` | "Entra como" / "Mensalista" / "Avulso" |
| `invite.regularHelp` / `dropInHelp` | "Mensalista tem prioridade na lista de cada rodada." / "Avulso entra na lista quando abrem as vagas dos avulsos." |
| `invite.qrLabel(nome, tipo)` | "QR do convite do Racha de terça, para mensalista" |
| `invite.activeLinks(n)` | "Links valendo (2)" |
| `invite.linkRow(tipo, dia, usos)` | "Mensalista · criado em 12 nov · 3 entradas" |
| `invite.roundHint` | "Só para uma rodada? Mande o link da rodada, na tela da rodada." |
| `rounds.detail.shareOnWhatsApp` | "Mandar link da rodada" |
| `rounds.detail.shareHelp` | "Quem tocar VOU entra na lista desta rodada e no grupo, como avulso." |
| web `invite.joinsAs(tipo)` | "14 membros · você entra como mensalista" / "... como avulso" |

## Criteria

### S1: tocar no grupo mostra Membros e Como jogamos (P1)

Quem toca no cartão chega aos membros e aos ajustes do grupo sem procurar.

**Acceptance Criteria**

1. WHEN um membro toca no cartão do grupo na aba Grupos THEN o app SHALL abrir a tela do grupo com o nome do grupo como título, a linha "Você é {papel}" e, antes das rodadas, os atalhos "Membros" (com "{N} no grupo", `N` = `activeMembers` de `GET /v1/groups/{groupId}`) e "Como jogamos" (com "Regras do grupo")
   - grupo com 1 membro → "1 no grupo"; 14 → "14 no grupo"
2. WHEN o membro toca "Membros" THEN o app SHALL abrir a tela 19 desse grupo; WHEN toca "Como jogamos" THEN SHALL abrir a tela 18 (só leitura para Placar e Jogador, como hoje)
3. WHERE quem abre é Admin ou Co-admin the app SHALL mostrar também o botão "Convidar para o grupo", que abre a 19d; Placar e Jogador SHALL não ver o botão
4. WHILE o grupo ainda não carregou, o atalho "Membros" SHALL aparecer sem o número (nunca "0 no grupo"); IF a leitura do grupo falha THEN os atalhos SHALL continuar tocáveis e a lista de rodadas SHALL mostrar o próprio erro, como hoje
5. WHEN a tela 19 abre THEN o app SHALL buscar os membros de novo (mesmo com o cache de 60 s ainda novo), para quem acabou de aceitar o convite aparecer
6. The app SHALL manter os links do rodapé do cartão (17) como estão: "Membros", "Como jogamos" e "Editar rodada" ou "Criar rodada" para quem organiza (`design/mvp/Grupos.dc.html`)
7. The app SHALL mostrar fora das telas da rodada (06, 26, 21, sorteio e resumo) só contagens da rodada ("14/14 · 2 na espera", "12/12 confirmados", "Vou · 11/18"), nunca nomes de quem vai: Início (03), cartão do grupo (17) e linhas da tela do grupo já cumprem; o teste fixa que `RoundCardModel` e `GroupRoundItem` não têm campo de nome
8. Os atalhos SHALL ter alvo de toque ≥ 44 e rótulo de acessibilidade "Membros, 14 no grupo" e "Como jogamos"

### S2: a lista de membros mostra todo mundo, separado por tipo

Quem abre Membros vê todas as pessoas numa lista só e sabe o tipo de cada uma.

**Acceptance Criteria**

9. WHEN um membro abre a tela 19 THEN o app SHALL mostrar uma lista só, sem abas, em seções nesta ordem: "Mensalistas (N)", "Avulsos (N)" (membros com conta e `memberType: dropIn`) e "Convidados sem conta (N)" (`hasAccount: false`); dentro de cada seção, a ordem de hoje (você, Admin, Co-admin, Placar, Jogador, quem entrou antes)
   - 9 mensalistas, 4 avulsos, 1 convidado → três seções, 9 + 4 + 1 = "14 no grupo"; nenhum convidado → a seção "Convidados sem conta" não aparece; nenhum avulso → "Avulsos" não aparece
10. IF não há nenhum mensalista THEN a seção "Mensalistas (0)" SHALL aparecer com "Ninguém é mensalista ainda. Toque em ⋯ ao lado da pessoa para mudar." (só para Admin e Co-admin; para os outros, a seção não aparece)
11. WHEN alguém aceita um convite de avulso e o admin abre a 19 THEN a pessoa SHALL aparecer em "Avulsos" sem trocar de aba nem rolar para outra tela
12. WHERE quem abre é Admin ou Co-admin the 19 SHALL ter no rodapé um botão só, "Convidar para o grupo", que abre a 19d; para Placar e Jogador, nenhum rodapé
13. WHEN o Admin muda o tipo na folha 19c (Mensalista ↔ Avulso) THEN a pessoa SHALL mudar de seção quando a resposta chega, e as contagens das duas seções SHALL mudar juntas
14. The 19 SHALL continuar com o aviso de notas, a linha de privacidade, a nota de cada linha, a folha 19c, sair, remover e denunciar como hoje (ADR 0049, D6 e D9)

### S3: o admin escolhe o tipo ao convidar

Quem entra pelo convite vira mensalista ou avulso conforme o admin escolheu.

**Acceptance Criteria**

15. WHEN o Admin ou o Co-admin envia `POST /v1/groups/{groupId}/invites` com `{ "memberType": "regular" }` THEN a API SHALL responder 201 com `memberType: "regular"` e gravar `member_type = 'regular'`
    - sem corpo → 201 `dropIn`; `{}` → 201 `dropIn`; `{ "memberType": "dropIn" }` → 201 `dropIn`
16. IF `memberType` é `null`, número, texto desconhecido (`"guest"`, `"Regular"`) ou vem com campo a mais THEN a API SHALL responder 400, sem criar convite
17. IF quem cria um convite `regular` não tem `ChangeMemberType` THEN o agregado SHALL recusar com 403 `groups.forbidden` (hoje inalcançável pela tabela de papéis; teste com uma tabela de permissões de mentira não cabe no agregado, então o teste confere que a regra está em `CreateInvite` lendo `RolePermissions` para os 4 papéis)
18. WHEN uma pessoa nova aceita um convite `regular` THEN a API SHALL responder 201 e o membro SHALL ser `player` e `regular`; com um convite `dropIn`, `player` e `dropIn`
19. WHEN quem saiu do grupo aceita um convite THEN SHALL voltar com o mesmo `MemberId`, `player` e o tipo **do convite** (pergunta 270), e `joined_at` da volta
    - saiu admin mensalista, volta por convite avulso → `player`, `dropIn`; saiu jogador avulso, volta por convite mensalista → `player`, `regular`
20. WHEN um membro ativo aceita um convite de qualquer tipo THEN a API SHALL responder 200 com o mesmo `MemberId`, sem mudar papel nem tipo e sem contar uso (pergunta 269)
    - mensalista aceita convite avulso → continua `regular`; avulso aceita convite mensalista → continua `dropIn`
21. IF quem foi removido aceita um convite `regular` THEN a API SHALL responder 403 `groups.member-removed`, como hoje
22. WHEN uma pessoa entra pelo link da rodada (`POST /v1/round-links/attendance`) THEN SHALL entrar `player` e `dropIn`, como hoje (ADR 0070, D2); membro ativo fica como está
23. The migração SHALL deixar todo convite que já existe com `member_type = 'drop_in'`, e esses links SHALL continuar valendo e pondo a pessoa como avulso
24. WHEN o admin abre a 19d THEN o app SHALL mostrar "Entra como" com "Mensalista" e "Avulso" (rádio, um escolhido), começando em "Mensalista" (pergunta 267), e o QR e o link do tipo escolhido
25. WHEN o admin troca o tipo THEN o app SHALL mostrar o link desse tipo: o guardado no aparelho se o servidor ainda o lista com o mesmo `inviteId` e o mesmo `memberType`; senão, cria outro desse tipo. Voltar ao primeiro tipo SHALL mostrar o mesmo link de antes, sem criar outro
    - abrir, trocar para Avulso, voltar para Mensalista → 2 `POST` no total, nunca 3
26. WHEN o admin toca "Desativar este link e gerar outro" THEN o app SHALL revogar só o link do tipo mostrado; o do outro tipo SHALL continuar valendo e guardado
27. The app SHALL guardar o link avulso na chave de hoje (`sacou.invite.<groupId>`) e o mensalista em `sacou.invite.<groupId>.regular`; o link que um aparelho já guardava SHALL aparecer como o link de avulso, sem gerar outro; sair da conta SHALL apagar os dois
28. The token SHALL continuar só no `InviteLinkStore` e no resultado da mutação (ADR 0049, D7): nunca no reducer (que guarda só o tipo escolhido, `confirmingRegenerate` e `copied`), no cache, na rota ou em log
29. IF o `POST` falha com 409 `groups.invite-limit` THEN a 19d SHALL mostrar o texto do código e "Tentar de novo", como hoje, e o outro tipo SHALL continuar trocável

### S4: o tipo e a diferença entre os links ficam visíveis

Admin e convidado veem o tipo; o link da rodada se explica.

**Acceptance Criteria**

30. WHERE quem abre a 19d é Admin ou Co-admin the 19d SHALL mostrar no fim "Links valendo (N)", um por convite válido, do mais novo ao mais antigo, com "Mensalista · criado em 12 nov · 3 entradas" ou "Avulso · ..." e "Revogar" (com a confirmação de hoje); revogar o link mostrado acima SHALL trocar o QR por um novo do mesmo tipo
31. The 19d SHALL mostrar "Quem entrar por este link fica no grupo e vê todas as rodadas.", a frase de ajuda do tipo escolhido e, no fim, "Só para uma rodada? Mande o link da rodada, na tela da rodada."
32. WHEN a pessoa abre o `/c#token` logada THEN a página SHALL mostrar "{N} membros · você entra como mensalista" (ou "como avulso"); `alreadyMember: true` SHALL continuar mostrando "Você já está nesse grupo. Abra o app para ver as rodadas.", sem o tipo
33. WHERE quem abre a tela 06 tem o `shareUrl` the botão SHALL se chamar "Mandar link da rodada" (acessibilidade: "Mandar o link da rodada no WhatsApp") e ter embaixo "Quem tocar VOU entra na lista desta rodada e no grupo, como avulso."
34. The 19d e a tela do grupo SHALL não mostrar o link da rodada, e a tela 06 SHALL não mostrar o convite do grupo
35. `docs/dominio/grupos.md` SHALL dizer, nas linhas 17, 18 e 21 e na tabela de rotas, que quem entra pelo convite recebe o tipo do convite; o ADR 0090 SHALL registrar as doors 1 a 4; `docs/seguranca/modelo-de-ameacas.md` SHALL ganhar o risco do link de mensalista vazado

## Out of scope

| Excluded | Why |
| --- | --- |
| Aceitar o convite dentro do app (link universal) | O aceite é a página `/c` desde a E4.16; é capacidade nova |
| Escolher o papel no convite (Placar, Co-admin) | O pedido é só o tipo; dar poder por link é outra decisão de segurança |
| Aviso "Fulano entrou no grupo" | Capacidade nova (notificação); vai para `docs/ideias.md` |
| Mudar o tipo de quem entra pelo link da rodada | Resposta 264: segue avulso |
| Converter de uma vez os avulsos que já entraram | Pergunta 271: o admin marca na 19c |
| Busca e filtro na 19 | Com até 300 membros e três seções, não é preciso no piloto |
| Mudar as telas 06, 26 e 21 além do botão do link | Elas já listam a rodada só dentro da rodada |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Corpo do `POST` de convite | Opcional; ausente = `dropIn` | Compatível com o app instalado no teste interno da Play (door 2) | n |
| Título da tela do grupo | Nome do grupo no lugar de "Rodadas do grupo"; rodadas viram a seção principal | Quem nunca abriu o app procura o grupo pelo nome | n |
| Convidado sem conta | Seção própria, depois dos avulsos; o tipo dele segue avulso | `grupos.md:10`; o selo "Sem conta" já existe | n |
| Frase do tipo | Genérica ("prioridade na lista", "quando abrem as vagas dos avulsos"), igual mesmo com a presença desligada | Um texto que lê a configuração seria regra a mais para um rótulo | n |
| Contagens fora da rodada | Ficam (Início, cartão, tela do grupo) | O design as desenha; o pedido fala de listar membros, não de contar | n |
| Mensagem do WhatsApp do convite | Igual à de hoje, sem o tipo | O tipo aparece na prévia do `/c` | n |

**Open questions:**

- **265 · Quem vê os atalhos da tela do grupo** (`blocks` S1). Opções: (1) todos os membros veem "Membros" e "Como jogamos"; "Convidar" só Admin e Co-admin; (2) só quem organiza vê os atalhos. **Recomendação: 1.** As duas telas já são `ViewGroup` (o jogador vê sem notas, sem convites e com a 18 só leitura), e hoje o jogador não tem caminho nenhum até os membros.
- **266 · Tela 19 sem abas** (`blocks` S2; foge de `Membros.dc.html`). Opções: (1) lista única com as seções Mensalistas, Avulsos e Convidados sem conta; a aba "Convites" vai para o fim da 19d como "Links valendo"; o rodapé vira um botão só, "Convidar para o grupo" (o QR fica na 19d); (2) manter as abas do design e só abrir na aba de quem entrou por último; (3) abas "Todos", "Mensalistas", "Avulsos" e "Convites". **Recomendação: 1.** É a que exige menos toques e não esconde ninguém; nenhuma função some (tabela "Para onde foi cada função"). Vira AD-008 quando aprovada.
- **267 · Tipo já escolhido ao abrir a 19d** (`blocks` S3). Opções: (1) Mensalista; (2) Avulso, como hoje; (3) nenhum, e o QR só aparece depois de escolher. **Recomendação: 1.** O convite do grupo é para quem vai ficar; quem vem só para uma rodada usa o link da rodada, que já é avulso. O tipo fica escrito acima do QR.
- **268 · Prévia do `/c` mostra o tipo** (`blocks` S4). Opções: (1) "14 membros · você entra como mensalista"; (2) não mostrar. **Recomendação: 1.** Quem entra sabe o que combinou com o admin; o dado só vai a quem tem o token.
- **269 · Membro ativo que abre um convite de outro tipo** (`blocks` S3). Opções: (1) não muda nada; (2) só promove avulso a mensalista, nunca rebaixa. **Recomendação: 1.** O tipo é decisão do admin na 19c; com a 2, um link de mensalista vazado promove qualquer avulso do grupo sem o admin ver.
- **270 · Quem saiu e volta pelo convite** (`blocks` S3). Opções: (1) volta com o tipo do convite, sempre Jogador; (2) volta sempre avulso, como hoje. **Recomendação: 1.** Igual a uma pessoa nova: o admin que manda um link de mensalista espera mensalista.
- **271 · Avulsos que já entraram pelo convite antigo** (`open`). Opções: (1) nada automático: o admin marca cada um na 19c (dois toques, agora na seção "Avulsos"); (2) um comando que torna mensalista todo avulso que entrou por convite. **Recomendação: 1.** São poucas pessoas no piloto, e o banco não guarda por qual convite cada um entrou.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| 19: abas "Mensalistas (9)", "Avulsos (5)", "Convites" | Lista única com seções e "Convidados sem conta"; convites em "Links valendo" na 19d | n - pergunta 266, vira AD-008 |
| 19: rodapé "Convidar por link" e "QR do grupo" | Um botão "Convidar para o grupo" | n - pergunta 266, AD-008 |
| 19: "14 na lista" | "14 no grupo" ("lista" é a palavra da rodada) | n - pergunta 266, AD-008 |
| 19d: título "Convidar", texto "entra no grupo como jogador. Você muda o papel depois, em Membros." | "Convidar para o grupo", "Entra como" com Mensalista e Avulso, "Links valendo" e a linha do link da rodada | n - pergunta 267, vira AD-009 |
| 19d: `sacou.app/c/K7fQ2x…` | `sacou.app/c#K7fQ2x…` (já é assim desde a E4.16) | y - ADR 0049, D7 |

## Sources

- `request.md` - binding - o pedido e a resposta 264
- `design/mvp/Grupos.dc.html` (17) - binding - o cartão e o rodapé, que não mudam
- `design/mvp/Membros.dc.html` (19), `MembroOpcoes.dc.html` (19c), `Convidar.dc.html` (19d) - binding - menos o que está em "Differences from the source"
- `design/mvp/AjustesGrupo.dc.html` (18), `Rodada.dc.html` (06), `RodadaJogador.dc.html` (26), `Inicio.dc.html` (03), `AdicionarJogador.dc.html` (21) - binding - só conferidas: nenhuma lista nomes da rodada fora da rodada; a 06 não desenha o botão do link da rodada
- ADR 0040 (D9, D10), ADR 0049 (D6, D7), ADR 0070 (D2), ADR 0075 (tela de rodadas do grupo)

## Test plan

- **xUnit, domínio (`Group`):** `CreateInvite` com os dois tipos e os 4 papéis; `Accept` de pessoa nova, de quem saiu (os 2 exemplos do critério 19), de ativo (os 2 exemplos do 20, sem uso contado), de removido com convite `regular`; `JoinAsDropIn` continua `DropIn`; `RevokeInvitesOfPowerless` revoga os dois tipos.
- **xUnit, contrato:** `POST` sem corpo, `{}`, `regular`, `dropIn`, `null`, `"Regular"`, `"guest"`, `5`, campo a mais; a lista e a prévia trazem `memberType`; teste de guarda das rotas continua verde.
- **Integração (Postgres real):** migração num banco com convites antigos → todos `drop_in` e o aceite põe avulso; o `CHECK` recusa `'mensal'`; o aceite concorrente de dois tipos pela mesma pessoa (um 201, outro 200, tipo do primeiro).
- **Vitest, app:** `membersSections` (os 3 exemplos do critério 9, a seção vazia do 10 por papel, a ordem); atalhos por papel (265) e o número ausente enquanto carrega; `openInviteLink` por tipo (o roteiro de 2 `POST` do critério 25, convite listado com o tipo errado → cria outro, chave antiga lida como avulso); `regenerate` só do tipo mostrado; `clearAll` apaga as duas chaves; reducer da 19d exaustivo e sem token; `inviteRows` com o tipo.
- **Vitest, web:** reducer e view do `/c` com `memberType` dos dois tipos e com `alreadyMember`.
- **Sabotagens sugeridas ao testador:** `Accept` ignorando o tipo do convite; ativo mudando de tipo no aceite; `JoinAsDropIn` usando o tipo de um convite; a chave do mensalista igual à do avulso; convidado contado em "Avulsos"; `refetchOnMount` tirado da 19.
- **Emulador (só o que muda):** tela do grupo como Admin e como Jogador; 19 com as três seções; 19d trocando o tipo, desativando um link e revogando em "Links valendo"; o botão da 06. Página `/c` no navegador com um link de cada tipo.

## Risks

- **Sensível (sim):** convite, QR e privilégio. Um link de mensalista vazado dá prioridade na lista a quem não devia; mitigação: o tipo aparece em "Links valendo", revogar é um toque, o membro aparece na seção "Mensalistas" e pode ser removido. Precisa do `revisor-seguranca` na Parte 2 e da linha nova no modelo de ameaças.
- **Conflito com a E6.10:** as duas migram o schema `groups` (snapshot do EF) e a E6.10 põe filtro global nas leituras do Groups (a prévia do convite inclusive). Por isso a Parte 2 desta tarefa vai **depois** do merge da E6.10.
- **Teto de 20 convites:** com dois tipos por aparelho, um grupo com vários admins chega mais perto do teto; o 409 já tem texto e "Links valendo" permite revogar.
- **Limite de requisições de criar convite:** trocar de tipo pode criar até 2 convites por visita; o roteiro do critério 25 impede o terceiro.
- **Leitura do app antigo:** o app antigo não manda tipo e cria avulso; não quebra.

## Partes e tamanho

- **Parte 1 = S1 + S2** (só app, sem door, cerca de 800 linhas com testes). Pode rodar em paralelo com a E6.10, porque não toca a API nem a tela 18; o único arquivo comum provável é `strings/groups.pt-BR.ts`. Não é sensível.
- **Parte 2 = S3 + S4** (API, app e web, cerca de 1.300 linhas escritas mais a migração gerada). Sensível. Começa depois do merge da E6.10.
- **Ordem com a E6.10:** a E6.10 vai primeiro (plano já aprovado, branch ativa, migração própria). O botão "Excluir grupo" no fim da 18 não conflita: a 18 só ganha mais uma entrada (o atalho "Como jogamos"), sem mudar o conteúdo.

## Percurso no emulador (a incorporar)

<!-- A preencher com `.specs/features/E6.12/percurso.md`, que outro agente vai escrever. -->
