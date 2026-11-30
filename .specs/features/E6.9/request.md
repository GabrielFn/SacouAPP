# E6.9 · Exclusão de conta pedida por e-mail (comando do operador)

## Pedido (literal)

Resposta 253 do Gabriel (`docs/estado/perguntas.md:317`, 26/11/2026, ao aprovar o plano da E6.4 com "Aprovo com as recomendações"):

> 253. **Tarefa nova E6.9**: comando `delete-account --uid` no executável da API, com a promoção do membro mais antigo (resposta do Gabriel). Bloqueia o teste fechado, não o interno.

## Respostas que valem para esta tarefa (literais)

- 251: "Só vale o pedido enviado do e-mail da conta (recomendação aprovada)."
- 252: "Atendimento em 15 dias e guarda do pedido e da resposta por 5 anos, a conferir com o advogado (recomendação aprovada)."
- 231 (E6.3, a regra da promoção, `.specs/STATE.md` AD-005): promover a Admin o membro ativo mais antigo com conta quando a exclusão leva o último Admin; sem ninguém com conta, o grupo fica sem Admin.
- 199: canal do encarregado `sacouapp.contato@gmail.com` (`SACOU_DATA_PROTECTION_EMAIL`).

## Pendências herdadas (literais, `docs/estado/pendencias.md:208,210`)

- "**E6.4 (#271), achados da segurança:** o controle do pedido de exclusão por e-mail (exigir `Authentication-Results` com SPF, DKIM e DMARC `pass` no domínio do remetente **e** confirmação enviada ao e-mail da conta no Firebase, respondida, antes de apagar; `modelo-de-ameacas.md` 8a) vai para o plano da E6.9, que entra antes do teste fechado. Até lá, roteiro manual em `docs/operacao/deploy.md` ("Pedido de exclusão por e-mail até a E6.9")."
- "E6.4: **nenhum jogador real na produção antes da E6.9** (o roteiro manual de `deploy.md` não apaga conta; decisão do orquestrador de 26/11, a confirmar com o Gabriel)."

## Brief do orquestrador (30/11/2026, resumo fiel)

Comando `delete-account --uid` no executável da API, reusando o mecanismo de comando, a regra de promoção e o caminho de exclusão do `reapply-deletions` (E6.3) e do `DELETE /v1/me`, sem duplicar a lógica da exclusão. Decidir quanto do controle contra e-mail falsificado é roteiro do operador e quanto é código, com recomendação. Interface do comando (argumentos, saída, códigos de saída, `--dry-run` se recomendado). Tarefa sensível: desenvolvedor Opus; revisor e revisor de segurança separados na primeira parte; corte de ~800 linhas por parte (infraestrutura).
