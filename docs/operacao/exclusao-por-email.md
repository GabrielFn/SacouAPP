# Exclusão de conta pedida por e-mail (roteiro do operador, E6.9)

Para quem pede a exclusão pela página `/excluir-conta` sem o app (desinstalou, perdeu o celular, não consegue entrar). O pedido chega à caixa do encarregado (`DataProtection:ContactEmail`, pergunta 199). O operador (Gabriel) confere que o pedido é mesmo do dono da conta, roda o comando `delete-account` com a imagem do serviço e apaga o usuário no Firebase. Cerca de 15 minutos por pedido, mais a espera da confirmação.

Decisões: [ADR 0091](../arquitetura/adr/0091-comando-delete-account-do-operador.md). Ameaças: [`modelo-de-ameacas.md`](../seguranca/modelo-de-ameacas.md), seção "Exclusão pelo operador (E6.9)". Prazo: **15 dias contados da chegada do pedido** (pergunta 252). Confira a caixa pelo menos duas vezes por semana.

**Regras que valem em todos os passos:**
- O **UID** do Firebase nunca vai para o chat, o repositório, um arquivo, um e-mail nem a linha de comando: só do Console para o `read -rs` (passo 5).
- A **URL do banco** sai do Secret Manager direto para a variável, nunca para a tela.
- Na dúvida em qualquer passo, **não apague**: responda à pessoa e chame o desenvolvedor. Apagar é irreversível.

## 1. Chegada

Anote a data de chegada (o prazo de 15 dias conta dela) e ponha o rótulo `Exclusão` na conversa do Gmail.

## 2. Autenticidade do pedido

Gmail → abra o e-mail → menu ⋮ → **Mostrar original**. No cabeçalho `Authentication-Results` de `mx.google.com`, exija:

| Campo | Exigido |
|---|---|
| `spf=` | `pass` |
| `dkim=` | `pass`, com `header.d=` igual ao domínio do remetente ou a um domínio pai dele (ex.: remetente `ana@mail.exemplo.com.br`, `header.d=exemplo.com.br`) |
| `dmarc=` | `pass`, com `header.from=` igual ao domínio do remetente |

- Qualquer `fail`, `softfail`, `neutral`, `temperror` ou `permerror` em um dos três: **não apague**. Responda com o modelo A.
- **Domínio sem DMARC** (`dmarc=none`; Gmail, Outlook, Yahoo e iCloud têm DMARC, então isso só acontece em domínio próprio): aceite se `spf=pass` **e** `dkim=pass` com `header.d` alinhado como na tabela, **no pedido e na resposta à confirmação** (pergunta 291, opção 2). Sem um dos dois: modelo A.

## 3. Conta

Console do Firebase → projeto do ambiente → **Authentication → Users** → busque o **e-mail exato do remetente**.

- Nenhuma conta: responda com o modelo B e encerre.
- Uma linha achada: confira que o e-mail da linha é exatamente o do remetente. Não copie o UID ainda.

## 4. Confirmação com código

No Cloud Shell, gere um código de 6 caracteres: `openssl rand -hex 3`. Mande uma **mensagem nova** (não "Responder") ao e-mail da conta com o modelo C e o código. Anote no rascunho da conversa (só na caixa) a data do envio.

- Só siga quando a resposta voltar **do e-mail da conta**, **com o código** e com o passo 2 também aprovado nela (abra "Mostrar original" da resposta).
- Código errado: mande outro código uma vez; errou de novo, encerre com o modelo E.
- **Sem resposta no 7º dia** depois do envio: mande o lembrete (modelo D, o mesmo código).
- **Sem resposta no 14º dia**: encerre sem apagar com o modelo E (pergunta 292). A pessoa pode pedir de novo quando quiser.

## 5. Prévia e exclusão (Cloud Shell)

Use a **imagem que o serviço está rodando** (mesmo código e mesmas migrações do banco; com outra imagem, o comando recusa com 2). O comando nunca migra o banco.

```sh
amb=test; svc=sacou-api-test   # produção: amb=prod; svc=sacou-api
gcloud auth configure-docker us-east4-docker.pkg.dev --quiet
rev="$(gcloud run services describe "$svc" --region=us-east4 --format='value(status.latestReadyRevisionName)')"
img="$(gcloud run revisions describe "$rev" --region=us-east4 --format='value(status.imageDigest)')"
echo "$img" | grep -q '@sha256:' && echo "imagem ok"   # tem de imprimir "imagem ok"
read -rs SACOU_DATABASE_URL < <(gcloud secrets versions access latest --secret="sacou-database-url-$amb"; echo)
export SACOU_DATABASE_URL
```

Agora copie o **User UID** da linha achada no passo 3 (Console → menu da linha → "Copiar UID") e cole no `read` (não aparece na tela nem fica no histórico):

```sh
read -rs SACOU_DELETE_UID && export SACOU_DELETE_UID
docker run --rm -e SACOU_DATABASE_URL -e SACOU_DELETE_UID "$img" delete-account --dry-run | grep '^delete-account:'; echo "exit ${PIPESTATUS[0]}"
```

O UID entra no contêiner pela variável `SACOU_DELETE_UID`, nunca como argumento (um argumento aparece no `ps` e no histórico do shell; a variável ainda aparece no `docker inspect` enquanto o contêiner roda, por isso o `--rm`). A API escreve seus próprios logs no mesmo `stdout`; a linha do comando é a que começa com `delete-account:` (é sempre a última).

**Prévia esperada:** `delete-account: dry run, account found, P groups would get a new admin; nothing written` e `exit 0`. Com `exit 3`, o UID está errado: volte ao passo 3. Com a prévia certa, rode sem `--dry-run`:

```sh
docker run --rm -e SACOU_DATABASE_URL -e SACOU_DELETE_UID "$img" delete-account | grep '^delete-account:'; echo "exit ${PIPESTATUS[0]}"
```

**Esperado:** `delete-account: ok, account erased, P groups with a new admin, W groups left without admin, X s` e `exit 0`. Os outros códigos, sempre com uma linha só, sem UID, URL nem senha:

| Saída | O que é | O que fazer |
|---|---|---|
| 0 (`ok, already erased; nothing to do`) | A conta já tinha sido apagada (pelo app ou por uma execução anterior) | Siga para o passo 6 |
| 2 (`usage: ...`) | Uso errado, dito no fim da linha: variável faltando ou vazia (segredo vazio ou falha do `gcloud`), UID inválido, banco sem o esquema `identity` (não é o banco da API) ou **migrações do banco diferentes das da imagem** (a imagem não é a do serviço, ou houve um deploy no meio) | Corrija o que a linha diz (para migrações, leia `img` de novo) e rode de novo; nada foi escrito |
| 3 (`no account with this uid; nothing written`) | Não há conta nem marca de exclusão com esse UID: UID errado, ou a pessoa nunca entrou na API | Volte ao passo 3 e copie o UID de novo. Se a pessoa nunca entrou no app, não há nada na API: siga para o passo 6 |
| 5 (`failed (...); run again`) | O banco falhou ou não respondeu, ou a execução foi interrompida (Ctrl+C) | Rode de novo o mesmo comando: cada passo é idempotente. Se repetir, mande só a linha ao desenvolvedor |
| Outro código (com pilha de erro) | Exceção não tratada | Pare, não copie a saída para lugar nenhum (pode trazer o host) e chame o desenvolvedor |

## 6. Firebase

Só depois do `exit 0`: Console → Authentication → Users → menu da linha → **Excluir conta**. Busque o e-mail de novo: nada deve aparecer. Se a pessoa ainda tiver o app instalado, o próximo login dela recebe 410 e o app apaga o que restar.

## 7. Admin novo

- `P > 0`: nada a fazer; o membro ativo mais antigo com conta virou Admin de cada grupo em que a pessoa era a única Admin (pergunta 231) e vê o papel no app.
- `W > 0`: anote no diário quantos grupos ficaram sem Admin (só convidados, ninguém com conta), como na exclusão pelo app.

## 8. Resposta e registro

Responda à pessoa com o modelo F, dentro dos 15 dias. A conversa inteira (pedido, confirmação, resposta, encerramento) fica na caixa com o rótulo `Exclusão` por 5 anos (pergunta 252). **Nenhuma** mensagem leva o UID.

## 9. Limpeza

```sh
unset SACOU_DATABASE_URL SACOU_DELETE_UID img rev amb svc
history | tail -n 15   # nem o UID nem a URL podem aparecer
```

Se aparecerem (colados por engano numa linha de comando), apague a linha com `history -d <número>` e `history -w`.

## Modelos de mensagem

Sem nome, apelido do grupo, UID nem dado de outra pessoa.

- **A. Pedido não autenticado:** "Olá! Recebemos um pedido de exclusão de conta do Sacou, mas não conseguimos confirmar que ele saiu do endereço indicado. Por segurança, escreva de novo diretamente do e-mail que você usa para entrar no Sacou."
- **B. Sem conta:** "Olá! Não achamos conta do Sacou com este e-mail. Escreva do e-mail que você usa para entrar no Sacou. Se você entrava com o Google, é o e-mail da conta Google usada no app."
- **C. Confirmação (mensagem nova, assunto "Confirme a exclusão da sua conta do Sacou"):** "Olá! Recebemos um pedido para excluir a conta do Sacou ligada a este e-mail. Para confirmar, responda a esta mensagem com o código CODIGO. Se você não pediu, ignore esta mensagem: nada será apagado. A exclusão é definitiva."
- **D. Lembrete (7º dia):** "Olá! Ainda esperamos a sua confirmação para excluir a conta do Sacou. Responda com o código CODIGO. Sem resposta em 7 dias, encerramos o pedido sem apagar nada."
- **E. Encerramento sem apagar (14º dia ou código errado duas vezes):** "Olá! Não recebemos a confirmação, então encerramos o pedido sem apagar nada. Escreva de novo quando quiser."
- **F. Exclusão feita:** "Olá! A sua conta do Sacou foi excluída." e, em seguida, as listas "O que é apagado" e "O que fica e por quanto tempo" copiadas de [`docs/legal/exclusao-de-conta.md`](../legal/exclusao-de-conta.md) (só o trecho publicado, sem as linhas `>`).

## Ensaio no ambiente de teste (critério 23, Gabriel, uma vez antes do primeiro jogador real)

1. Crie uma conta de teste no app apontado para o `test`, com perfil e um grupo em que ela é a única Admin e há outro membro com conta.
2. Mande o pedido de outro e-mail de teste para a caixa do encarregado (com `SACOU_DATA_PROTECTION_EMAIL` no environment `test`, a página do `test` mostra o endereço).
3. Siga os passos 2 a 8 com `amb=test; svc=sacou-api-test`.
4. Anote no diário: as duas linhas (`dry run` e `ok`) e o `exit 0`, a busca do Firebase sem resultado e "Contas excluídas (60 dias)" do painel do operador com +1.

Só depois do ensaio anotado o roteiro vale para a produção (`pendencias.md`, condição da E6.9).
