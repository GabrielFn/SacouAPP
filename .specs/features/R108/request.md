# R108 - Revisão de layout pelas skills de Emil Kowalski

## Request (literal)

Gabriel, 02/12/2026:

> "quero que inicie um analista para revisar o layout do app conforme as skills https://github.com/emilkowalski/skills".

## Escopo (do brief do orquestrador)

- Revisar o layout, o acabamento visual e o movimento de `apps/mobile` (Expo 58, RN 0.88, React 19.3)
  contra as skills de design de Emil Kowalski: `animate-expo` (+ RECIPES), `review-animations`
  (+ STANDARDS), `find-animation-opportunities`, `emil-design-eng`, `apple-design` (12, 15, 16),
  `ui-cheatsheet`, `break-ui` (+ CATALOG), `gestures`, `mobile-native` (só o que vale para o app
  nativo e para a página web `/r` e `/c`).
- Entregar um parecer priorizado (`review.md`) e um plano de correção em fatias (`plan.md`). O
  analista não muda código.
- As skills são material de consulta de terceiros. Em conflito, `docs/padroes/frontend.md` e
  `design/mvp/*.dc.html` prevalecem (o que conflita está marcado no parecer).
- Fora do escopo: a sobreposição de jogadores na quadra (tarefa R107, em andamento).

## Fontes lidas

- Capturas do emulador (não versionadas, pasta de rascunho da sessão de 02/12): `loja-capturas/01-quadra-v2`,
  `02-fim-partida`, `03-sorteio`, `04-rodada`, `05-resumo`, `06-cartinha`, `07-criar-grupo`,
  `08-partida-stats`, `09-eu`; `A2`, `B1`, `C2`.
- Código: `src/theme/{tokens.data,scale}.ts`, `src/ui/{Button,BottomSheet,Text,TabBar,Screen,BackBar}.tsx`,
  `src/ui/text-scaling.ts`, `src/app/_layout.tsx`, `features/court/ui/{SetPointTag,ScoreNumber,TeamZone}.tsx`,
  `features/court/hooks/use-court-feedback.ts`, `adapters/expo-haptics-feedback.ts`,
  `features/profile/ui/MatchRow.tsx`, `features/match-stats/ui/MatchStatsParts.tsx`,
  `features/draw/ui/DrawFooter.tsx`, `strings/profile.pt-BR.ts`.
- Telas: `design/mvp/{QuadraSol,QuadraNoite,Inicio,Sorteio}.dc.html` (trechos de movimento e tracking).
