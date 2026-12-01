# Restaurar um grupo excluído (E6.10)

Quando o Admin exclui um grupo pelo app ("Como jogamos" → "Excluir grupo"), nada é apagado: a linha de `groups.groups` ganha `deleted_at` e `deleted_by_member_id`, e o grupo some de toda leitura da API ([ADR 0089](../arquitetura/adr/0089-exclusao-logica-de-grupo.md)). Não há desfazer no app. O suporte traz o grupo de volta com o SQL abaixo, **dentro do prazo** de 60 dias (pergunta 259); depois dele, a limpeza por retenção (E6.11) apaga o que identifica o grupo e já não há o que restaurar.

Só restaure a pedido de quem era **Admin** do grupo, confirmado pelo e-mail da conta. O nome do grupo e os IDs aparecem **só na tela do console**; não copie o resultado para fora (e-mail, chat, issue).

## 1. Achar o grupo (Neon, SQL Editor, banco `sacou`, projeto `sacou-prod`)

Pelo ID, quando a pessoa o tem (o link antigo do grupo no app, um print):

```sql
SELECT id, name, created_at, deleted_at, deleted_by_member_id
FROM groups.groups
WHERE id = '<id-do-grupo>';
```

Sem o ID, pelos grupos excluídos pela conta do Admin (o `user_id` vem de `identity.users`, pelo e-mail no Firebase):

```sql
SELECT g.id, g.name, g.deleted_at
FROM groups.groups g
JOIN groups.members m ON m.id = g.deleted_by_member_id
WHERE g.deleted_at IS NOT NULL AND m.user_id = '<user-id-do-admin>'
ORDER BY g.deleted_at DESC;
```

## 2. Conferir que quem pede era Admin

Antes de restaurar, confira o papel de quem pede no grupo, pelo `user_id` da conta que mandou o e-mail (de `identity.users`, pelo e-mail no Firebase):

```sql
SELECT role, status FROM groups.members WHERE group_id = '<id-do-grupo>' AND user_id = '<user-id>';
```

Só siga se a resposta for `role = admin` (o `status` fica `active`: a exclusão não mexe nos membros). Se vier outro papel, nenhuma linha, ou se a conta do e-mail não for a da pessoa, **não restaure**: responda que só quem era Admin do grupo pode pedir e não diga se o grupo existe nem quem o administrava.

O teste de integração `GroupRestorationTests` roda este bloco também, lido deste arquivo.

**Se quem excluiu já apagou a conta** (pelo app ou pelo `delete-account` da E6.9): o membro ativo mais antigo com conta virou Admin do grupo excluído ([ADR 0091](../arquitetura/adr/0091-comando-delete-account-do-operador.md), D7). Antes de restaurar, confirme com esse novo Admin que ele quer o grupo de volta.

## 3. Restaurar

Uma linha só, e só se o grupo ainda estiver excluído (a segunda vez não muda nada). Confira que a resposta é `UPDATE 1`:

```sql
UPDATE groups.groups SET deleted_at = NULL, deleted_by_member_id = NULL WHERE id = '<id-do-grupo>' AND deleted_at IS NOT NULL;
```

O teste de integração `GroupRestorationTests` roda este mesmo bloco, lido deste arquivo: mudar o SQL aqui muda o teste.

## O que volta e o que não volta

| Volta | Não volta |
| --- | --- |
| O grupo, com o nome e a configuração | Os **convidados sem conta**: os nomes foram apagados na exclusão e eles ficam como removidos |
| Todos os membros com conta, com o papel que tinham | Os **links de convite**: foram revogados; o Admin gera um link novo |
| As rodadas, as presenças, as partidas, as notas e as notificações | O que a limpeza por retenção já apagou, se o prazo passou |

Quem tinha o grupo aberto no celular vê o grupo de novo na próxima vez que a lista de grupos carregar.

## Risco aceito: teto de 100 grupos

Enquanto o grupo estava excluído, um membro pode ter entrado em outros grupos até o teto de 100 grupos ativos. A restauração não confere o teto: essa pessoa fica com mais de 100 até sair de algum, e o teto continua barrando só entradas novas. Caso raro no piloto; aceito no plano da E6.10.
