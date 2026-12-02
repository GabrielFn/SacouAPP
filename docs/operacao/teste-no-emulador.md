# Teste no emulador (Android)

Pedido do Gabriel em 24/11/2026: **toda mudança de tela é conferida no emulador antes do merge**, para adiantar o teste no aparelho. O celular fica para o que o emulador não cobre: recorte de foto, câmera, vibração, push real, tela ligada e desempenho. A conferência entra na definição de pronto (item 6 do `CLAUDE.md`).

**Escopo: só o que a tarefa mexeu.** O roteiro cobre as telas e os estados que o PR alterou (e o caminho mínimo para chegar até eles), não o app inteiro. O resto já está coberto pelos testes e pela CI; a regressão geral fica para o percurso completo no fim do marco.

## Ritmo (01/12/2026)

Pedido do Gabriel ("adota as mudanças"): a conferência corre em paralelo com a revisão e pode juntar várias fatias num lote, desde que aconteça antes do merge da última fatia do lote e antes de qualquer EAS Update ou AAB. Para não montar grupo, pessoas e partidas à mão a cada vez (30 a 40 minutos por rodada), o testador usa a massa de dados pronta (seção "Massa de dados", quando existir).

## Quem faz

O orquestrador manda a conferência a um `testador` (Sonnet) depois da revisão, com um roteiro curto: os passos da tela, o que tem de aparecer (texto exato) e o que capturar. O testador só usa o app e relata; não muda código.

## Ambiente

- AVD `Medium_Phone_API_37.0` do Android Studio (Android 17, imagem Google Play, aceleração WHPX), ligado com `-no-snapshot-load` quando o relógio do PC mudou.
- APK `development` do EAS instalado com `adb install` (traz x86_64). Dependência nativa nova exige APK novo.
- Banco (`docker compose up -d --wait`), API em `localhost:5080` e Metro em `localhost:8081`, como em [`teste-no-celular.md`](teste-no-celular.md); `adb reverse tcp:5080 tcp:5080` e `adb reverse tcp:8081 tcp:8081`.
- **API:** `dotnet run` puro não sobe. Precisa de `ASPNETCORE_ENVIRONMENT=Development`, de `ASPNETCORE_URLS=http://localhost:5080` (sem ela a API sobe em outra porta) e de `ConnectionStrings__Sacou` exportada no shell (o valor e a senha seguem [`postgres-local.md`](postgres-local.md); nunca no repositório nem num log). Para o link da rodada (`/r`) existir, suba também com `RoundPage__PublicBaseUrl=https://localhost:5080`: sem ela, "Publicar e compartilhar no WhatsApp" manda o texto sem link e o botão "Mandar no WhatsApp" some da rodada. A API recusa `http` nessa variável, por isso o `https`; para abrir a página no navegador do PC, troque à mão para `http://localhost:5080/r#...`.
- **Metro:** numa worktree nova, rode antes `pnpm -r --filter "./packages/*" build` (sem os pacotes compilados o bundle quebra em `@sacou/volley-rules`). Para o convite do grupo (rodapé "Convidar para o grupo" da tela Membros, tela 19d), suba o Metro com `EXPO_PUBLIC_INVITE_BASE_URL` apontando para a origem da API local (a mesma de `EXPO_PUBLIC_API_URL`). Sem ela, o app esconde o convite e o testador procura um botão que não existe. A variável vale no momento do bundle: depois de mudar, reinicie o Metro com `--clear`.
- Abrir o app apontando para o Metro: `adb shell am start -a android.intent.action.VIEW -d "exp+sacou://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081" com.sacou.app`.
- Login por e-mail e senha com conta de teste (`@example.com`), fora do repositório; o Google também funciona com uma conta logada no emulador.

## Massa de dados

Para não montar grupo, pessoas e partidas à mão (30 a 40 minutos por conferência), um comando cria tudo no banco **local** pelas rotas reais da API (os handlers e as projeções veem dados válidos):

1. Suba o banco e a API local como acima (a API aplica as migrações) e **entre no app com a conta de teste** (a conta só passa a existir no banco depois do primeiro login).
2. No mesmo shell em que `ASPNETCORE_ENVIRONMENT=Development` e `ConnectionStrings__Sacou` estão exportadas, na raiz do repositório:

```sh
dotnet run --project apps/api/tools/Sacou.DevSeed
```

Sem argumento ele usa a conta mais recente do banco (a que você acabou de criar no app). Para escolher outra: `-- --uid <UID do Firebase>` (o UID está no console do Firebase, em Authentication; o banco não guarda e-mail, por isso não há opção por e-mail). Nunca passe senha.

**O que cria**, com a conta como admin:

- **Vôlei de Quinta**: "Pontos individuais" e rotação (5x1) ligados; 12 convidados (Léo, Duda, Gui, Bia, Pedrão, Tati, Rafa, Jú, Careca, Mari, Dudu, Lipe); uma rodada **encerrada** com 2 partidas finalizadas (25 a 21 e 17 a 25) **iniciadas com rotação 5x1** (6 em quadra, levantadora na zona 1; um convidado no banco em cada partida; o membro da conta joga nas duas, então "Por rotação", saques e "Você nesta partida" têm números), com pontos atribuídos (só a quem está em quadra), alguns sem autor (pulados) e 7 erros do adversário; e uma rodada **aberta** hoje, daqui a 2 horas, com os 13 confirmados e os times sorteados e publicados, pronta para iniciar partida.
- **Racha do Domingo**: pontos individuais e rotação desligados; 8 convidados; uma rodada encerrada com 1 partida finalizada (25 a 18), sem atribuição e sem rotação.

**Limites:** as rodadas encerradas ficam datadas de hoje (a API não cria rodada no passado). Rodar duas vezes na mesma conta é recusado (o grupo "Vôlei de Quinta" já existe); para repetir, recrie o banco (`docker compose down -v`). Se o comando parar no meio, recrie o banco também.

**Segurança:** o comando recusa rodar se `ASPNETCORE_ENVIRONMENT` não for exatamente `Development` ou se o banco não estiver em `localhost`, `127.0.0.1` ou `::1` (nunca o Neon de teste nem o de produção); a recusa não imprime a conexão. Não é rota HTTP: a API roda dentro do próprio processo do comando, sem abrir porta, com tokens assinados por uma chave gerada em memória. Código em `apps/api/tools/Sacou.DevSeed`; o teste da recusa é `SeedGuardTests`.

## Como dirigir

`uiautomator dump` lista os textos visíveis e as coordenadas (mais barato que captura de tela); `adb shell input tap X Y`, `input text`, `input swipe`; `adb exec-out screencap -p` para a captura, reduzida antes de ler. Não usar `input keyevent 111` (ESC): fecha as folhas do app.

## Problemas já vistos

- **Relógio do Windows errado:** a API recusa todo token como `Expired` ("Sua sessão acabou"). Deixar o serviço de horário em automático (`w32tm /resync`) e reiniciar o emulador a frio.
- **Arquivos com data no futuro** depois de um relógio errado: o .NET e o Metro deixam de recompilar e a API roda um build antigo. Corrigir as datas (`touch` nos arquivos fora de `.git`) e recompilar.
- **Token do Google com data errada** guardado pelo Play Services: o login falha com "stale" até o token vencer; usar e-mail e senha nesse meio tempo.
- **Cache do app** gravado contra uma API velha: `adb shell pm clear com.sacou.app` e entrar de novo.
- **Aceite do convite pela página `/c` local:** o Firebase web não aceita `localhost`, então a conta não nasce pela página ("Não deu certo agora. Tente de novo."). Crie a segunda conta pelo app; o aceite pela web fica para o ambiente de teste (`sacou-api-test`) ou para o celular.
- **Botão "Tools" do Expo** (só no APK `development`) cobre a engrenagem "Configurações" da aba Eu: arraste-o para o lado antes de tocar.
