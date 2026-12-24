# Lua de Cordel

Jogo de cartas original para 2 a 4 cadeiras, cada uma com um jogador simulado ou uma pessoa no mesmo aparelho.
Abra `index.html` no navegador. Não precisa instalar nada.

- `motor.js`: regras, pontuação e decisões dos jogadores simulados
- `arte.js`: ilustrações das cartas em SVG
- `index.html`: mesa e interação
- `motor.test.js`: testes e simulação de 1.500 partidas (`node motor.test.js`)
- `rede.js`: salas por WebRTC (PeerJS). O celular de quem abre a sala é o servidor
- `libs/`: PeerJS 1.5.4 e qrcode-generator 1.4.4, ambos MIT

## Jogar em vários celulares

1. Abra https://jponline.github.io/lua-de-cordel/ no celular que será o servidor.
2. Escreva seu nome e toque em **Abrir uma sala**.
3. Os outros, na mesma rede Wi-Fi, leem o QR ou digitam o código de 4 letras.

A internet é usada para abrir a página e para o servidor de encontro do PeerJS (`0.peerjs.com`) apresentar os aparelhos.
As jogadas vão direto entre os celulares. Cada convidado recebe só as próprias cartas e o que está visível na mesa.
O celular do dono precisa ficar com o jogo aberto. Se alguém cair, volta ao mesmo lugar com o mesmo código.
