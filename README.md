# Bike Pop Race

Jogo de celular (em pé, 9:16): você pedala tocando a tela com os polegares, **esquerdo e direito alternados**, no Autódromo 3D da Bike Pop, com os ciclistas 3D da Bike Pop.

## Como jogar
1. Abra o jogo, digite seu nome e escolha o ciclista (masculino ou feminino).
2. Escolha a corrida: **sprint** (200 m, 500 m ou 1 km) ou **tempo** (30 s ou 60 s), e quantos bots (nenhum, 3, 5 ou 7).
3. **Correr contra bots**: treino sozinho.
4. **Criar sala para um amigo**: aparece um código de 4 letras. Toque em *Enviar o código pelo WhatsApp*.
5. O amigo abre o jogo, digita o código e toca em **Entrar**.
6. Quem criou a sala toca em **Largar!** e os dois correm ao mesmo tempo, cada um no seu celular, pela internet.
7. Pedale: toque na metade **esquerda** e na metade **direita** da tela, alternando, o mais rápido que conseguir.
   - Dois toques seguidos do mesmo lado valem pouco e aparece “Alterne!”.
8. No fim: classificação, seu recorde pessoal (fica salvo no celular) e **Revanche**.

## Instalar e mandar para um amigo
1. Abra a última versão em **Releases** deste repositório e baixe `bike-pop-race.apk`.
2. Envie o arquivo do APK para o amigo pelo WhatsApp (como documento).
3. No celular, abra o APK e permita “instalar apps desta fonte” quando o Android pedir.
4. Versões novas instalam por cima da anterior, sem perder os recordes.

## Partes do projeto
- `web/`: o jogo (three.js). `game.js` tem a cena, os polegares, os bots e a sala; `template.html` tem as telas. `cd web && npm ci && node build.mjs` gera `app/src/main/assets/index.html` (tudo num arquivo; só a sala usa a internet).
- `assets/ciclistas-3d/`: ciclistas 3D da Bike Pop (feitos pelo dono do projeto).
- `app/`: app Android (WebView em tela cheia, em pé, tela sempre acesa, botão de enviar pelo WhatsApp).
- Salas ao vivo: servidor no Cloudflare (`wss://bike-pop-race.renato-vilelas-personal.workers.dev`). O código e o deploy ficam no repositório **loja-pop**, em `games/bike-pop-race-rooms/` (um Durable Object por sala, sem banco). Em `tests/fixtures/` há uma cópia só para os testes.
- `tests/game-browser.cjs`: teste no navegador (bots e dois celulares na mesma sala), com o servidor local `tests/room-server.mjs`.
- CI (`.github/workflows/apk.yml`): a cada push na `main`, testa, gera o APK e publica em Releases.

## Ajustes (tudo em `CFG`, no começo da parte "Jogo" de `web/game.js`)
- `kmhPorToque`, `impulso`, `kmhMax`: quanto cada toque vale e a velocidade máxima.
- `mesmoLado`, `suave`: tolerância a toque repetido e rapidez da resposta.
- `botKmh`: dificuldade dos bots. `sprints`, `tempos`, `bots`: opções do menu.
- `servidor`: endereço das salas (para testar outro servidor: `index.html?srv=ws://...`).

## Assinatura do APK
O APK é assinado sempre com a mesma chave do jogo (`app/bike-pop-race.keystore`), para as versões novas instalarem por cima. Para trocar por uma chave guardada nos *secrets* do GitHub, defina `RACE_KEYSTORE_PATH`, `RACE_KEYSTORE_PASSWORD`, `RACE_KEY_ALIAS` e `RACE_KEY_PASSWORD` no CI. Faça isso antes de mandar o jogo para outras pessoas: com uma chave nova, é preciso desinstalar a versão antiga.
