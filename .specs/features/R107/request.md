# R107: jogadores sobrepostos na quadra

## Pedido (literal)

Gabriel, 02/12/2026: "pede pra um desenvolvedor corrigir".

## Sintoma

Emulador, massa de dados `apps/api/tools/Sacou.DevSeed`, grupo "Vôlei de Quinta", 5x1, rotação e
líbero ligados. Na quadra em paisagem ("Posições no momento do saque"), com o Azul "Em recepção" na
"5x1 · rotação 4", dois círculos ficam um em cima do outro perto da rede: o levantador (círculo 4 com
o selo "L" de levantador, Dudu) e o central (círculo 3, Léo), com os nomes sobrepostos. Na partida
seguinte, rotação 4 do Laranja, o mesmo com outros nomes. Pendência parecida: "R105 S2b, emulador
(baixo)" em `docs/estado/pendencias.md`.

## Causa

1. O líbero não entra nisso: o selo "L" do círculo 4 é o do levantador, e o líbero fica no slot 6.
2. `formations.json`, 5x1 em recepção: a pilha da rede é real e muito junta. Rotação 4: levantador
   (0,06; 0,06) e central (0,14; 0,10), a 0,089 do lado da meia quadra; rotação 6: oposto e levantador
   a 0,076; rotação 1: 0,166. O diâmetro de um círculo na tela é cerca de 0,15 do lado.
3. O app desenhava cada círculo no ponto exato (ADR 0052, "o círculo nunca é afastado") e o limite
   da zona ainda puxava o levantador do canto (0,06) para dentro, para o mesmo lugar do central.
4. As coordenadas obedecem à regra de sobreposição (no 5x1 rotação 4, o central precisa ficar entre
   o levantador e o ponteiro em x, de 0,06 a 0,22), então não dá para afastá-las só no catálogo, e
   mudar o catálogo exige `formationsVersion` nova com a antiga preservada (TS e C#).

## Correção

Só no desenho (`apps/mobile/src/features/court/model/circle-separation.ts`, chamado por
`placeMarkers`): depois de trazer cada círculo para dentro da zona, os círculos do mesmo time que se
cobrem se afastam, metade cada um, pela linha entre os pontos da formação; se essa linha fizer um
círculo passar de um vizinho em x ou em y, o afastamento vai só pelo outro eixo. A ordem da formação
se mantém, e a regra de sobreposição (FIVB) vale nas posições desenhadas. Círculo sem vizinho perto
continua no ponto exato. `formations.json`, motor e API não mudam; regra de domínio também não.
Registro no ADR 0052.

## Testes

- `marker-placement.test.ts`: em todas as formações, fases, lados e telas (paisagem e retrato), dois
  círculos do mesmo time nunca se cobrem, o desenho passa em `validateOverlap` (FIVB) e só se move o
  círculo com vizinho perto; caso nomeado do 5x1 rotação 4 nos dois lados.
- `circle-separation.test.ts`: afastamento pela linha, círculo preso na borda, troca de eixo para
  não passar do vizinho, pontos iguais e determinismo.
