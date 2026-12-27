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

## POP PARTY (pasta `party/`)

Jogo de festa para a aula: o **telão** mostra a sala e o jogo, cada aluno joga pelo **celular** (sem instalar nada: QR Code), e o **professor** controla pelo próprio celular.

| Página | Endereço | Para quem |
|---|---|---|
| Telão (16:9) | `https://pop-party.renato-vilelas-personal.workers.dev/` | Box/projetor ou computador |
| Celular (9:16) | `/j/CÓDIGO` (o QR Code do telão leva para lá) | Alunos |
| Professor | `/prof/CÓDIGO#chave` (botão “Painel do professor” no telão) | Professor |

### Modo celular (dentro do app Bike Pop Race)
No menu do app, toque em **🎉 POP PARTY · Rei da Arena**. O jogo inteiro (3D e controle) fica no celular:
- **Jogar contra virtuais**: funciona sem internet (a sala roda dentro do celular).
- **Criar sala para amigos**: aparece um código de 4 letras e o botão para chamar pelo WhatsApp. Até 12 jogadores (amigos + virtuais). Quem criou a sala começa a partida.
- **Entrar**: digite o código do amigo. Quem não tem o app joga pelo navegador em `/jogo/CÓDIGO`.

### Como usar na aula
1. Abra o endereço do telão no box/projetor e escolha **Minigames**.
2. Os alunos apontam a câmera do celular para o QR Code, digitam o nome, escolhem o personagem e tocam em **Estou pronto!**
3. (Opcional) No telão, toque em **Painel do professor** e escaneie com o **seu** celular para controlar de qualquer lugar.
4. Complete a sala com jogadores virtuais se quiser e toque em **Começar Rei da Arena**.
5. Em cada rodada, cada aluno puxa o dedo para trás no celular (estilingue), solta e confirma. Todos lançam juntos.
6. No fim aparece o ranking com as moedas. **Jogar de novo** ou **Voltar para a sala**.

Até 34 jogadores por sala (alunos + virtuais). Se o celular perder a conexão, ele volta sozinho como o mesmo jogador.

### Desenvolvimento
- `party/src/`: páginas (`tv.js`, `celular.js`, `prof.js`), personagens (`chars.js`), regras e física do Rei da Arena (`arena-rules.js`, usada pelo servidor) e o protótipo offline (`proto.js`).
- `party/server/`: a sala ao vivo (`room.mjs`, um Durable Object da Cloudflare por código) e o Worker (`worker.mjs`).
- `cd party && npm ci && node build.mjs` gera `party/dist/public/*.html` e `party/dist/worker.mjs`.
- Teste local: `node tests/party-server.mjs` e abra `http://127.0.0.1:8798/`; `node --test party/server/party.test.mjs`; `node tests/party-browser.cjs`.
- **Publicar**: o servidor roda no repositório `loja-pop` (que já publica na Cloudflare a cada merge). Rode `node party/build.mjs --loja <pasta do loja-pop>` e abra um PR lá com `games/pop-party/`.
