# E6.13 · Tutorial interativo no app — pedido

## Pedido do Gabriel, literal (30/11/2026)

> "seria possível fazer um tutorial interativo no app? não apenas as listagens dos passos, mas aparecendo popups nos botões com explicações do que fazem."

Depois, sobre as recomendações das perguntas 285 a 287:

> "pode seguir as recomendações"

Capturas: nenhuma. Não há tela de tutorial em `design/mvp/` nem em `design/telas/`.

## Respostas registradas em `docs/estado/perguntas.md` (seção "30/11/2026: tutorial interativo no app (E6.13)")

- **285. Quando entra:** antes do piloto, logo depois da E6.9 (recomendação aprovada).
- **286. Quais percursos:** só o do admin primeiro (criar grupo, convidar, nova rodada, sortear, quadra); jogador e quadra depois (recomendação aprovada).
- **287. Como aparece:** sozinho na primeira vez que a pessoa chega à tela, com "Pular" sempre visível; "Ver o tutorial de novo" na aba Eu (recomendação aprovada). Componente próprio (destaque do botão e balão), sem biblioteca, só JS (vai por EAS Update).

## Do brief do orquestrador (30/11/2026)

- Visual: escurece a tela, destaca só o botão da vez, balão com explicação, "Próximo", "Pular", "2 de 5".
- Só JS: precisa chegar por EAS Update, sem mudança nativa nem no `app.json`.
