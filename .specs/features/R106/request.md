# R106: apelido obrigatório no primeiro acesso (defeito)

## Pedido literal (Gabriel, 01/12/2026)

"Achei mais um problema aqui. Quando eu crio uma conta nova, na primeira tela pede para colocar o nome, porém tem uma opção de pular. Se a pessoa seleciona pular a aba Eu, fica carregando eternamente e nunca carrega. Ela só carrega quando o usuário coloca o nome. Vamos tirar o pular da tela de configuração de nome. Ele é obrigado a fazer na primeira vez que entra."

## Decisão

Muda a resposta da pergunta 40 (E3.17/E4.3, "Pular" na tela 27): o perfil rápido passa a ser **obrigatório** no primeiro acesso. Sem "Pular".

## O que muda (mudança pequena, sem plano separado)

1. Tela 27 (`features/profile/ui/QuickProfileScreen.tsx`): sai o botão "Pular" e o caminho `skip` (`use-quick-profile.ts`, `model/skip-quick-profile.ts`, `profile.pt-BR.ts` `skip`).
2. Portão (`features/profile/model/onboarding-gate.ts`): abre a tela 27 sempre que o servidor responde que não há perfil (404), sem olhar a marca de "pulou" do aparelho. Quem já pulou antes cai na tela 27 no próximo acesso. A marca `onboarding-skipped` (`adapters/stored-onboarding-skip.ts`, `ports/onboarding-skip.ts`) deixa de ser usada e é apagada (sem resto no aparelho).
3. Continua valendo: sem internet, carregando ou com erro do servidor, o app não prende a pessoa na tela 27 (E4.3, D6); a tela abre quando o perfil voltar como 404.
4. Aba Eu (`app/(tabs)/me.tsx`): sem perfil (404), nunca fica girando para sempre. Mostra um estado com "Complete seu perfil" que leva à tela 27.
5. Testes: portão (404 abre mesmo com a marca antiga; erro e carregando não abrem), tela 27 sem "Pular", aba Eu sem perfil. Conferir no emulador: conta nova → tela 27 sem "Pular" → salvar → aba Eu carrega.
6. Sem dependência nativa nova (vai por EAS Update): fingerprint igual antes e depois.
