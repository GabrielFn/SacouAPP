# E6.12 · Análise de UX do fluxo de grupo do admin

Feita em 29/11/2026, sob o ponto de vista de quem organiza um racha e nunca abriu o app. Fontes: `plan.md` (versão ainda não aprovada), `percurso.md` e as capturas, as telas `design/mvp/` 03, 06, 07, 17, 18, 19, 19a, 19b, 19c e 19d, os textos de `apps/mobile/src/strings/` (`members`, `ratings`, `draw`, `invite`, `groups`, `rounds`, `profile`) e o ADR 0047. Não usei o emulador: as capturas e o código bastaram.

Gravidade: **alta** = o admin erra ou desiste; **média** = o admin perde tempo ou entende errado, mas acaba achando; **baixa** = atrito ou ruído.

Resumo: concordo com o plano em quase tudo (tela do grupo como centro, lista única de membros, convite com tipo, um nome para cada coisa, "Vou" do admin). O que falta é a **nota do sorteio**, que o plano só preserva (critério 20) e não melhora. Hoje a 19b só se abre por uma faixa amarela na 19, o sorteio não avisa de nota pendente e a explicação da 19b promete algo que o piloto não faz. Há também quatro furos pequenos no plano: o critério 15 com o sorteio sem mensalistas, o estado vazio da 19, o tipo que não aparece na mensagem do convite e "Jogador" com dois sentidos.

## Achados

### Notas do sorteio

#### UX1 · A nota só se encontra por acaso · **alta**
- **Tela:** 19 (`MembersScreen.tsx:229`, `MemberLevelParts.tsx:107`). A 19b só se abre pela faixa da 19, e a faixa só aparece com `pendingCount > 0`. Não há caminho na tela do grupo, na rodada (06) nem no sorteio (07).
- **Texto de hoje:** "3 notas para confirmar. O sorteio usa a sugestão até lá. Revisar" (faixa amarela com ⚠, dentro de Membros).
- **Problema:** o admin precisa da nota em dois momentos, e o app não aparece em nenhum deles:
  1. **quando alguém entra no grupo**, porque aparece uma sugestão nova para conferir;
  2. **antes do sorteio**, porque é ali que a nota vira time.

  Na 07, o medidor mostra "Diferença 0,1 · ótimo" mesmo quando metade da lista está com a nota só sugerida. Isso dá uma confiança falsa (visibilidade do estado). Hoje, o admin só descobre que as notas existem se entrar em Membros por outro motivo.
- **Proposta:** levar a nota a esses dois momentos, sem tela nova:
  - **Tela do grupo:** a linha "Notas do sorteio · 3 para conferir ›" logo abaixo dos atalhos, que abre a 19b. Ela aparece para Admin e Co-admin, com o sorteio ligado, o grupo com 2 ou mais membros e pelo menos 1 nota pendente. É aqui que a entrada de alguém novo fica visível.
  - **Sorteio (07):** uma faixa acima dos times, "4 dos 14 confirmados estão com a nota sugerida. Conferir notas", que abre a 19b **só com quem está na lista desta rodada**. Ao voltar, a faixa diz "Notas conferidas. Toque em Sortear de novo." Tudo fica dentro do fluxo da rodada, então respeita "membros da rodada só dentro da rodada".
  - **19:** a faixa continua, com o estilo do UX4.
- **No plano:** fatia nova **S10, "A nota do sorteio aparece quando importa"** (Parte 1B, só app, sem rota nova). A lista de níveis (`useMemberLevels`) e a lista da rodada já existem, e a 19b filtrada recebe só o `roundId` na rota (sem dado pessoal). Critérios novos:
  - **S10.1** WHERE Admin ou Co-admin, `draw.enabled`, `activeMembers ≥ 2` e `pendingReviews > 0`, a tela do grupo SHALL mostrar "Notas do sorteio · {N} para conferir", que abre a 19b. Exemplos: 1 pendente → "1 para conferir"; 0 → a linha não aparece; sorteio desligado → a linha não aparece.
  - **S10.2** WHEN a 07 mostra times sorteados e K confirmados com conta têm a nota pendente (`reviewed: false`) THEN SHALL mostrar "{K} dos {N} confirmados estão com a nota sugerida. Conferir notas"; K = 0 → sem faixa. Placar não vê a faixa.
  - **S10.3** WHEN a 19b abre pelo sorteio THEN SHALL listar só os pendentes da lista da rodada, com o cabeçalho "{grupo} · rodada de {dia}"; "Confirmar todas (K)" confirma só esses K.
  - **S10.4** WHEN o admin volta da 19b ao sorteio THEN a faixa SHALL trocar para "Notas conferidas. Toque em Sortear de novo." O sorteio não refaz sozinho: os times que o admin já viu não mudam sem ele pedir.
  - Seletores puros (`pendingInRound`, `notesEntry`) com Vitest. Sabotagem sugerida: contar o jogador sem conta como pendente na 07.
  - O critério 7 do plano (nomes da rodada só dentro da rodada) continua valendo, e a S10 o respeita.

#### UX2 · A 19b promete o que o piloto não faz · **alta**
- **Tela:** 19b. **Texto de hoje:** "Confirme a sugestão ou ajuste. Quem fica sem nota entra no sorteio com 3,0, e as partidas corrigem rápido."
- **Problema:** no piloto, o rating é calculado e escondido, e o sorteio usa só a nota do admin, a sugestão ou 3,0 (ADR 0047, D3, D5 e a linha 44). As partidas **não** corrigem o sorteio. O admin lê "corrigem rápido", conclui que não precisa conferir e ganha times desequilibrados toda semana, sem saber por quê. É linguagem que engana, e é a explicação de "para que serve".
- **Proposta:** "O sorteio usa a nota de cada um para montar times parelhos. Confira a sugestão de quem entrou ou ajuste. Quem fica sem nota entra com 3,0."
- **No plano:** **S6**, critério novo **38a**: a 19b SHALL mostrar esse texto, e nenhum texto do app SHALL dizer que as partidas mudam a nota enquanto o rating estiver escondido. Vale a varredura nos textos de `ratings` e `profile`.

#### UX3 · Quatro nomes e quatro verbos para a mesma coisa · **média**
- **Telas e textos de hoje:**
  - 19: "notas para confirmar", "Revisar", "A nota é usada no sorteio.";
  - 19b: título "Revisar notas", botões "Confirmar" e "Confirmar todas (3)";
  - 19c e 21a: "Nota do sorteio", com "definir" e "Alterar";
  - 19a: "Nota da Bia";
  - perfil: "Sugestão de nível de 1 a 5", "Como você se avalia?".
- **Problema:** "Revisar", "confirmar", "definir" e "alterar" parecem quatro tarefas diferentes, e "nota" sozinha soa como nota de prova ou avaliação do amigo, quando a função é só equilibrar o sorteio (linguagem do usuário). "Nota do sorteio", que já existe na 19c e na 21a, é o nome que diz para que serve.
- **Proposta:**
  - O nome é sempre **"nota do sorteio"**: 19b com o título "Notas do sorteio"; faixa da 19 "3 notas do sorteio para conferir"; 19a "Nota do sorteio da Bia".
  - O verbo da lista é **"Conferir"**; "Confirmar" fica só para o botão de cada pessoa na 19b.
  - Na 07, "nota 3,7" e "média de nota" ficam como estão, porque ali o contexto já é o sorteio.
- **No plano:** acrescentar ao "Glossário da interface" a linha "Nível que o admin dá para o sorteio | **nota do sorteio**; o verbo é 'conferir' | 'avaliação', 'nível' (o 'nível' é a sugestão do jogador no perfil) | 19, 19a, 19b, 19c, 21a, tela do grupo, 07". Os textos entram na S6. Pergunta 277.

#### UX4 · A faixa de notas grita e aparece fora de hora · **média**
- **Tela:** 19, captura `07-membros-2-membros-ninguem-aqui.png`. **Texto:** "⚠ 2 notas para confirmar. O sorteio usa a sugestão até lá. Revisar", em amarelo, logo acima de "Ninguém aqui ainda.".
- **Problema:**
  - O amarelo com ⚠ é o visual de erro, mas nada está errado: o sorteio funciona com a sugestão.
  - Num grupo só com o admin, a faixa aparece no primeiro minuto falando da nota dele mesmo.
  - Acima de uma lista vazia, ela contradiz a tela: "2 notas" e "ninguém aqui".
- **Proposta:**
  - Faixa informativa, com fundo neutro e ícone de balança ou de sorteio, sem ⚠.
  - Ela não aparece com `activeMembers == 1` nem com o sorteio desligado (UX5).
  - Com a lista única do plano (S3), a contradição da lista vazia some sozinha.
- **No plano:** **S3**, critério 20 alterado. "continuar com o aviso de notas" passa a ser "com o aviso de notas no estilo informativo, só com 2 ou mais membros e o sorteio ligado". O teste fixa: 1 membro → sem faixa.

#### UX5 · Notas visíveis num grupo que não sorteia · **média**
- **Tela:** 19 e 19c. Em grupo com "Sorteio" desligado (`draw.enabled = false`, Ordem de chegada ou Manual), a 19 mostra a faixa, a linha "A nota é usada no sorteio." e a nota em cada linha. Hoje, a 19 decide isso só pelo papel (`canRate`, `use-members-screen.ts:133`).
- **Problema:** o admin confere notas que não servem para nada. Pior: entende que o app sorteia, quando ele monta os times pela ordem de chegada. Isso é carga de decisão sem retorno.
- **Proposta:** com o sorteio desligado, a 19 não mostra a faixa, a linha da nota nem a nota de cada linha. A 19c mantém "Nota do sorteio" com o subtítulo "usada quando o sorteio estiver ligado", para o admin preparar antes de ligar. Nenhuma função some.
- **No plano:** **S3**, critério novo **20a**. Pergunta 278.

#### UX6 · O número à direita da linha não tem nome · **baixa**
- **Tela:** 19. **Texto:** "3,5" ou "4,0 sugeriu" à direita de cada linha; a explicação fica numa linha solta acima da lista ("🔒 A nota é usada no sorteio. Só admins veem.").
- **Problema:** quem rola até o meio da lista vê só um número e precisa lembrar da linha de cima (reconhecimento em vez de memória).
- **Proposta:** trocar a linha solta por um cabeçalho de coluna, alinhado à direita no topo da primeira seção: "🔒 NOTA DO SORTEIO". Abaixo do cabeçalho da 19, uma linha só: "Só admins veem a nota. Ela serve para equilibrar os times." O rótulo de acessibilidade da nota continua o de hoje.
- **No plano:** **S3**, junto do critério 20a.

#### UX7 · A régua da 19a mostra só as pontas · **baixa**
- **Tela:** 19a. **Texto:** "1 · Tô aprendendo" e "5 · Jogo federado" nas pontas; o valor "3,5" aparece sem descrição.
- **Problema:** o jogador escolheu entre 5 frases no perfil ("Jogo de vez em quando", "Me viro bem", "Sou dos bons da pelada"). O admin ajusta sem ver a mesma régua e não sabe o que "3,5" quer dizer.
- **Proposta:** abaixo do número, a frase do nível: em 3,0, "Me viro bem"; em 3,5, "Entre Me viro bem e Sou dos bons da pelada". As frases vêm de `profileStrings.levels`, que vira uma fonte compartilhada.
- **No plano:** **S10**, critério **S10.5** (só texto; um seletor puro `levelDescription(tenths)` com os 9 valores testados).

### Membros

#### UX8 · O critério 15 pede mensalista num grupo sem mensalistas · **média**
- **Tela:** 19 do plano. **Texto proposto no plano:** "Mensalistas (0)" e "Ninguém é mensalista ainda. Toque na pessoa para mudar."
- **Problema:** num grupo "Racha aberto" (`regulars.enabled = false`), as seções "Mensalistas" e "Avulsos" não querem dizer nada, e a frase empurra o admin a criar uma prioridade que o grupo não usa (prevenção de erro). O plano já resolve isso na 19d (critério 48), mas não na 19.
- **Proposta:** WHERE os mensalistas estão desligados, a 19 SHALL mostrar uma seção só, "No grupo (N)", e depois "Sem conta no app (N)" (UX13), sem "Mensalistas" nem a frase. A linha não mostra "avulso".
- **No plano:** **S3**, critérios 14 e 15 alterados, com o exemplo "mensalistas desligado, 5 com conta e 1 sem conta → 'No grupo (5)' e 'Sem conta no app (1)'". O seletor `membersSections` recebe `regulars.enabled`.

#### UX9 · A 19 com só o admin não diz o que fazer · **média**
- **Tela:** 19 logo depois de criar o grupo. Pelo plano, ela mostraria "Mensalistas (0)" com a frase do critério 15 e "Avulsos (1)" com "Você".
- **Problema:** o estado vazio é o primeiro que o admin vê, e a ação que importa ("convidar") fica só no rodapé.
- **Proposta:** com `activeMembers == 1`, o lugar das seções mostra "Só você por enquanto." e "Chame a galera com o convite do grupo.", com o botão "Convidar para o grupo" no corpo (o rodapé some nesse estado, para não haver dois botões iguais, como no critério 11).
- **No plano:** **S3**, critério novo **15a**.

#### UX10 · Quem acabou de entrar não se destaca · **baixa**
- **Tela:** 19. Pelo critério 14, dentro da seção vale "quem entrou antes" primeiro, então quem acabou de aceitar fica no fim da seção.
- **Problema:** sem a notificação "Fulano entrou", que está fora do escopo, a 19 é o único retorno do convite. O admin procura um nome numa lista de 14 e não sabe se "deu certo" (visibilidade do estado).
- **Proposta:** na linha de quem entrou nos últimos 7 dias, o subtítulo ganha "entrou hoje", "entrou ontem" ou "entrou em 27/11" no lugar da data de membro. A ordem não muda. O dado (`joinedAt`) já vem na lista.
- **No plano:** **S3**, critério novo **14a** (seletor puro com os exemplos hoje, ontem, 6 dias e 8 dias, e o "agora" injetado).

#### UX11 · O selo "Jogador" em quase toda linha · **baixa**
- **Tela:** 19 (`Membros.dc.html`). **Texto:** selo "Jogador" ao lado de Bia, Caio, Gabi, Nina...
- **Problema:** é o papel de quase todos, então o selo vira ruído e esconde os papéis que importam (Admin, Co-admin, Placar). Além disso, se a interface usar "jogador sem conta" (pergunta 274), a palavra "Jogador" passa a ter dois sentidos na mesma tela.
- **Proposta:** o selo aparece só para Admin, Co-admin e Placar, e "Sem conta" continua. A 19c continua mostrando o papel de todos.
- **No plano:** **S3**, critério 14 (uma linha). Pergunta 282 (foge do design).

### Convite

#### UX12 · O tipo não aparece na mensagem nem no QR · **média**
- **Tela:** 19d do plano (Parte 2). O tipo começa em "Mensalista" (pergunta 267), e a mensagem do WhatsApp fica igual à de hoje ("Entra no Racha de terça no Sacou: <link>"). O texto do QR continua "Mostre na quadra para quem chegou."
- **Problema:** com "Mensalista" já escolhido, o admin que abre a 19d na quadra mostra um QR de **mensalista** a quem chegou para jogar uma vez, que é o caso típico de avulso. E quem manda o link num grupo grande de WhatsApp dá prioridade a todos sem perceber. O tipo só aparece depois, na prévia do `/c`, para quem recebe. Isso é prevenção de erro.
- **Proposta:** o tipo fica escrito onde o admin age:
  - mensagem: "Entra no Racha de terça como mensalista: <link>" (ou "como avulso");
  - linha do QR: "QR de mensalista. Mostre para quem vai ficar fixo." ou "QR de avulso. Mostre na quadra para quem chegou.";
  - botão: "Mandar convite de mensalista" ou "Mandar convite de avulso".
- **No plano:** **S7**, critério 48 alterado, e a linha "Mensagem do WhatsApp do convite" das Assumptions trocada. Pergunta 280.

#### UX13 · "Revogar" e "Desativar" para a mesma ação · **baixa**
- **Tela:** 19d do plano. **Texto:** "Desativar este link e gerar outro" (link mostrado) e "[Revogar]" em "Links valendo".
- **Problema:** dois verbos para a mesma ação, e "revogar" é palavra de cartório.
- **Proposta:** "Desativar" nos dois lugares, com a confirmação "Desativar este link?" e "Quem tiver este link não entra mais por ele."
- **No plano:** **S8**, critério 54 ("Desativar" no lugar de "Revogar"; `members.invites.revoke*` vira `invite.activeLinks.disable*`).

### Rodada e palavras

#### UX14 · "Jogador sem conta" bate com o papel "Jogador" · **média**
- **Telas:** 19, 21 e 21b do plano. **Texto proposto no plano:** seção "Jogadores sem conta (1)", botão "Adicionar jogador sem conta".
- **Problema:** o glossário do próprio plano diz que "Jogador" é **papel** e que "jogador" não é sinônimo de membro. Na 19, a seção "Jogadores sem conta" fica ao lado de linhas com o selo "Jogador". O tropeço T8 troca uma palavra com dois sentidos por outra.
- **Proposta:** "**sem conta no app**": seção "Sem conta no app (1)", bloco da 21 "Sem conta no app", botão "Adicionar alguém sem conta", "Escreva o nome ou apelido de quem não tem o app." O código continua com `guest`.
- **No plano:** **S6**, critério 35 e glossário; **S3**, critério 14 (nome da seção). Pergunta 281 (ajusta a 274).

#### UX15 · Dois "WhatsApp" continuam lado a lado na 06 · **baixa**
- **Tela:** 06 do plano, captura `09-rodada-admin-topo.png`. **Texto:** "Mandar link da rodada" (vai para o WhatsApp) logo acima de "+ Adicionar quem confirmou no WhatsApp", que quebra em 2 linhas na captura.
- **Problema:** os dois botões falam de WhatsApp com sentidos opostos (um manda, o outro traz quem confirmou por lá), e o segundo é longo. Era o T6, que fica pela metade.
- **Proposta:** "+ Pôr alguém na lista", com a ajuda "Quem confirmou fora do app ou não tem conta." A folha 21 não muda.
- **No plano:** **S6**, critério novo **33a**. Pergunta 283.

### Tela do grupo

#### UX16 · Quem procura "ajustes" não acha dia, horário e local · **média**
- **Tela:** tela do grupo do plano. "Ajustes do grupo" tem nome, sair, excluir e denunciar; dia, horário e local ficam no atalho "Como jogamos", no topo.
- **Problema:** o T9 foi exatamente "procurei ajustes e não achei dia, horário e local". Quem rola até "Ajustes do grupo" para mudar o horário não acha o horário ali (reconhecimento em vez de memória).
- **Proposta:** a primeira linha de "Ajustes do grupo" é "Como jogamos · Regras, dia, horário e local ›", a mesma tela 18. São dois caminhos, nenhum novo. O atalho do topo continua.
- **No plano:** **S4**, critério 21 alterado. Pergunta 284.

#### UX17 · "Nova rodada" duas vezes no primeiro minuto · **baixa**
- **Tela:** tela do grupo com o cartão "Grupo criado". **Texto:** "[ + Nova rodada ]" no topo e "[ Nova rodada ]" no passo 2 do cartão.
- **Problema:** o critério 11 tira o "Convidar" repetido, mas deixa o "Nova rodada" repetido. Com dois botões iguais, o do topo (o mais visível) compete com o passo 1.
- **Proposta:** enquanto o cartão aparece, o "+ Nova rodada" do topo some. É a mesma regra do critério 11.
- **No plano:** **S2**, critério 11 alterado ("um botão só com cada nome").

#### UX18 · Muitas ações com o mesmo peso no topo · **baixa**
- **Tela:** tela do grupo do plano, no estado normal: "+ Nova rodada" no topo, dois atalhos, o botão "Convidar para o grupo" e, com a S10, a linha das notas, tudo antes das rodadas.
- **Problema:** se tudo tiver o mesmo destaque, nada é a ação principal.
- **Proposta:**
  - Um botão laranja por tela: no estado normal, "+ Nova rodada"; no estado "Grupo criado", o "Convidar para o grupo" do cartão.
  - O "Convidar para o grupo" do estado normal fica com contorno (secundário), e a linha das notas fica com o visual de linha de lista, não de botão.
  - Atalhos baixos (cerca de 64 px), para a "Próxima" rodada continuar na primeira dobra de um celular de 640 px de altura útil.
- **No plano:** **S1**, critério novo **8a**, conferido no emulador ("a primeira rodada de Próximas aparece sem rolar na tela de 1080×2400").

## Esboços

### Tela do grupo, estado normal (Admin), com UX1, UX16 e UX18

```
 ‹  Racha de terça                     [ + Nova rodada ]   ← laranja
    Você é admin
 ┌──────────────────────┐ ┌──────────────────────┐
 │ 👥 Membros            │ │ 📋 Como jogamos       │
 │ 14 no grupo           │ │ Regras, dia, horário  │
 └──────────────────────┘ └──────────────────────┘
 [ 🔗 Convidar para o grupo ]                    ← contorno
 ⚖ Notas do sorteio · 3 para conferir         ›  (Admin e Co-admin, sorteio
                                                  ligado, 2+ membros, pendente)
 PRÓXIMAS
   Ter 3/12 · 20h30 · Aberta · 12/14 · 1 na espera ›
 RECENTES
   Ter 26/11 · Encerrada · Ver resumo              ›
 AJUSTES DO GRUPO
   Como jogamos         Regras, dia, horário e local ›
   Nome do grupo        Racha de terça               ›   (Admin e Co-admin)
   Sair do grupo                                     ›
   Excluir grupo                                     ›   (Admin, S9, vermelho)
   Denunciar grupo                                   ›   (S9)
```

### Tela do grupo logo depois de criar (UX17)

```
 ‹  Racha de terça                                  (sem "+ Nova rodada" no topo)
    Você é admin
 ┌ Grupo criado. Agora: ─────────────────────────┐
 │ 1. Chamar a galera para o grupo               │
 │    [ Convidar para o grupo ]          ← laranja│
 │ 2. Marcar a primeira rodada                   │
 │    [ Nova rodada ]                 ← contorno │
 └───────────────────────────────────────────────┘
 ┌──────────────────────┐ ┌──────────────────────┐
 │ 👥 Membros            │ │ 📋 Como jogamos       │
 │ 1 no grupo            │ │ Regras, dia, horário  │
 └──────────────────────┘ └──────────────────────┘
                                   (sem a linha das notas: 1 membro)
 AJUSTES DO GRUPO
   ...
```

### Tela 19, Membros (Admin, com mensalistas ligado), com UX4, UX6, UX10, UX11 e UX14

```
 ‹  Racha de terça · você é admin
 Membros   14 no grupo
 Só admins veem a nota. Ela serve para equilibrar os times.
 Joao agora é mensalista.                       (depois de uma troca)
 ┌ ⚖ 3 notas do sorteio para conferir.  Conferir ┐   ← informativa, sem ⚠
 └────────────────────────────────────────────────┘
 MENSALISTAS (9)                         🔒 NOTA DO SORTEIO
   (JO) João  [Admin]   Ponteiro · você              3,5
   (MA) Marcos [Co-admin] Oposto                     3,0
   (BI) Bia             Ponteira · líbero            4,0 sugeriu
   ...
 AVULSOS (4)
   (JA) Jade            Central · entrou ontem       3,0 sugeriu
   (DA) Davi            Central                      3,0
 SEM CONTA NO APP (1)
   (LE) Léo  [Sem conta] Ponteiro · entrou pelo WhatsApp   – sem nota
 ─────────────────────────────────────────────────
 [ 🔗 Convidar para o grupo ]
```

Com os mensalistas desligado (UX8): uma seção só, "NO GRUPO (13)", e depois "SEM CONTA NO APP (1)". Com o sorteio desligado (UX5): sem a linha de privacidade, sem a faixa, sem a coluna da nota.

### Tela 19, só o admin (UX9)

```
 ‹  Racha de terça · você é admin
 Membros   1 no grupo
   (JO) João  [Admin]   Ponteiro · você
 Só você por enquanto.
 Chame a galera com o convite do grupo.
 [ 🔗 Convidar para o grupo ]          ← laranja, no corpo; sem rodapé
```

### Tela 19b, Notas do sorteio (UX2 e UX3)

```
 ‹  Racha de terça · membros
 Notas do sorteio
 O sorteio usa a nota de cada um para montar times parelhos.
 Confira a sugestão de quem entrou ou ajuste. Quem fica sem nota
 entra com 3,0.
   (BI) Bia   Ponteira · sugeriu 4,0     [−] 4,0 [+]   [ Confirmar ]
   (CA) Caio  Oposto · sugeriu 4,5 · você ajustou  [−] 3,5 [+] [ Confirmar ]
   (LE) Léo   Ponteiro · sem conta · não sugeriu   [−] 3,0 [+] [ Não sei ]
 🔒 Os jogadores não veem as notas.
 [ Confirmar todas (3) ]
```

Aberta pelo sorteio (S10.3), o cabeçalho é "Racha de terça · rodada de ter 3/12" e a lista tem só quem está na lista da rodada.

### Tela 07, Sorteio, com a faixa (UX1)

```
 ‹  Racha de terça · 14 confirmados
 2 times de 6 + 2 reservas
 ┌ ⚖ 4 dos 14 confirmados estão com a nota sugerida. ┐
 │   Conferir notas                                ›│
 └───────────────────────────────────────────────────┘
 Diferença 0,1 · ótimo   (média de nota)
 ...
 (depois de voltar da 19b)
 ┌ ✓ Notas conferidas. Toque em Sortear de novo. ┐
```

### Tela 19a, Nota do sorteio (UX7)

```
 (BI) Nota do sorteio da Bia
      Ponteira · líbero · mensalista
 Ela sugeriu 4,0 no cadastro.   [ Usar 4,0 ]
              [−]   3,5   [+]
     Entre "Me viro bem" e "Sou dos bons da pelada"
 [1] [2] [3] [4] [5]
 1 · Tô aprendendo                      5 · Jogo federado
 Usada só no sorteio. A Bia não vê a nota, e só admins e co-admins podem mudar.
 [ Agora não ]                [ Salvar 3,5 ]
```

### Tela 19d, Parte 2 (UX12 e UX13)

```
 ‹  Racha de terça · membros
 Convidar para o grupo
 Quem entrar por este link fica no grupo e vê todas as rodadas.
 Entra como   (● Mensalista) ( Avulso )
 Mensalista tem prioridade na lista de cada rodada.
                [  QR  ]
 QR de mensalista. Mostre para quem vai ficar fixo.
 [ sacou.app/c#K7fQ2x…                 Copiar ]
 [ 🔗 Mandar convite de mensalista ]
   Desativar este link e gerar outro
 LINKS VALENDO (2)
   Mensalista · criado em 12 nov · 3 entradas   [Desativar]
   Avulso · criado em 2 nov · 1 entrada         [Desativar]
 Só para uma rodada? Mande o link da rodada, na tela da rodada.
```

## Perguntas de produto para o Gabriel

- **277 · Nome da nota** (UX3; S6). Opções:
  1. "nota do sorteio" em todo lugar, com o verbo "conferir" na lista; a 07 fica como está;
  2. "nível" no lugar de "nota";
  3. como hoje.

  **Recomendação: 1.** "Nota do sorteio" já existe na 19c e na 21a e diz para que a nota serve. "Nível" é a palavra da sugestão do jogador no perfil, e misturar as duas confunde quem compara.
- **278 · Notas num grupo que não sorteia** (UX5; S3). Opções:
  1. com o sorteio desligado, a 19 esconde a faixa, a linha e a coluna da nota, e a 19c mantém a nota com "usada quando o sorteio estiver ligado";
  2. tudo igual a hoje.

  **Recomendação: 1.** A nota sem sorteio é trabalho sem retorno, e nada se perde: a 19c continua deixando preparar.
- **279 · Onde a nota aparece** (UX1; S10 nova). Opções:
  1. a linha "Notas do sorteio · N para conferir" na tela do grupo **e** a faixa no sorteio (07), que abre a 19b só com a lista da rodada;
  2. só a linha na tela do grupo;
  3. só a faixa no sorteio;
  4. uma faixa na 06, antes de "Sortear times";
  5. como hoje (só pela 19).

  **Recomendação: 1.** São os dois momentos em que a nota importa: entrou gente nova e vou sortear. A 4 encheria a 06, que já ganha o cartão "Sua presença" e o link da rodada.
- **280 · O tipo na mensagem e no QR do convite** (UX12; S7). Opções:
  1. a mensagem, o botão e a linha do QR dizem o tipo ("Entra no Racha de terça como mensalista", "Mandar convite de mensalista", "QR de mensalista. Mostre para quem vai ficar fixo.");
  2. só a linha do QR;
  3. como no plano (mensagem sem o tipo).

  **Recomendação: 1.** Com "Mensalista" já escolhido ao abrir, o erro mais provável é mandar ou mostrar o link de mensalista para quem é avulso, e o admin só percebe vendo o tipo onde age. A 280 não muda a 267, mas, se o Gabriel preferir, a 267 pode virar "Avulso já escolhido quando a 19d abre pela quadra"; não recomendo, porque é um estado a mais.
- **281 · Nome de quem não tem conta** (UX14; ajusta a 274). Opções:
  1. "sem conta no app" ("Sem conta no app (1)", "Adicionar alguém sem conta");
  2. "jogador sem conta", como no plano;
  3. "convidado", como hoje.

  **Recomendação: 1.** "Jogador" já é papel, e o plano proíbe "jogador" como sinônimo de membro. "Sem conta no app" diz a diferença que importa.
- **282 · Selo de papel em toda linha** (UX11; S3, foge de `Membros.dc.html`). Opções:
  1. selo só para Admin, Co-admin, Placar e Sem conta;
  2. selo em todas as linhas, como o design.

  **Recomendação: 1.** Quatorze selos "Jogador" escondem os três papéis que mudam o que a pessoa pode fazer.
- **283 · "Adicionar quem confirmou no WhatsApp"** (UX15; S6, foge de `Rodada.dc.html`). Opções:
  1. "+ Pôr alguém na lista", com a ajuda "Quem confirmou fora do app ou não tem conta.";
  2. como hoje.

  **Recomendação: 1.** Tira o segundo "WhatsApp" da 06, ao lado de "Mandar link da rodada", e cabe numa linha.
- **284 · "Como jogamos" também em Ajustes do grupo** (UX16; S4). Opções:
  1. a primeira linha de "Ajustes do grupo" abre a 18, e o atalho do topo continua;
  2. só o atalho do topo, como no plano.

  **Recomendação: 1.** Quem procura o horário em "ajustes" acha ali; é um caminho a mais para a mesma tela, sem tela nova.

## O que eu não mudaria, e por quê

- **A tela do grupo como centro, com os atalhos no topo (S1, 265).** Resolve o tropeço principal do Gabriel ("não achei os membros"), e os jogadores ganham um caminho até os membros e as regras. "Recentes" mostra só as últimas ~30 h (ADR 0075, D2), então "Ajustes do grupo" no fim não fica enterrado.
- **O cartão "Grupo criado" com dois passos, sem estado guardado (S2, 272).** Põe o convite do grupo antes do link da rodada, que é a raiz da mistura, e some sozinho. **Não** incluiria a nota como passo 3: antes de alguém entrar não há nota para conferir, e a linha do UX1 aparece na hora certa.
- **A lista única por seções, sem abas, com a linha toda tocável (S3, 266).** Acaba com a aba vazia (T4) e com o rótulo cortado "Mensalistas (…" da captura 07. A nota continua com o próprio alvo de toque na linha (abre a 19a), com pelo menos 44 px.
- **"Links valendo" na 19d no lugar da aba "Convites".** Junta o que é do convite num lugar só.
- **"Convite do grupo" × "link da rodada" e os rótulos `/c` e `/r` (S6, S8, 274).** É a separação que o Gabriel pediu; só ajusto "jogador sem conta" (281).
- **O cartão "Sua presença" da 26 na 06 do admin (S5, 273).** Usa um gesto que o admin já conhece e não mexe no rodapé.
- **Nenhum nome de membro fora da rodada (critério 7).** É o pedido literal do Gabriel, e o UX1 o respeita: a 19b filtrada só se abre de dentro do sorteio.
- **A 19b como tela própria, e não como seção da tela do grupo nem como parte da 19c.** Conferir 5 a 10 sugestões de uma vez, com "Confirmar todas", é tarefa de lista. Dentro da tela do grupo, ela empurraria as rodadas para baixo; na 19c, seria uma pessoa por vez. O que faltava era o caminho até ela, e não outra forma.
- **A 19a e a nota na 19c.** Ajustar uma pessoa só continua tocando na nota da linha ou em "Nota do sorteio" na 19c.
- **"Nota 3,7" e "média de nota" na 07.** Ali o contexto já é o sorteio, e mudar esses textos não ensina nada.
- **Notificação "Fulano entrou", `/c` com o nome do grupo antes do login, "Marcar rodada" no Início e a lista da rodada por tipo (fora do escopo).** Concordo com os motivos do plano. O UX10 cobre em parte a falta da notificação, sem capacidade nova.
- **O papel no convite.** Dar Co-admin ou Placar por link é decisão de segurança, e ninguém pediu.
