# Propostas para quem joga

**Status:** Proposto · **Data:** 2026-12-11 · **Pedido:** "O que podemos melhorar no navegador para pessoas gamers" (Matheus)

Nada aqui está implementado. Cada item escolhido vira uma spec (`docs/spec/features/NNN-*.md`, com o próximo número livre na `develop` **na hora de abrir o PR**, porque as rotinas diárias também criam FEATs) e um PR para a `develop`, como sempre.

## Como a lista foi feita

1. Li a `develop` depois do PR #231: `TODO.md`, as quatro rodadas anteriores (`IDEIAS-INEDITAS.md`, `PROPOSTAS-MELHORIAS.md`, `PROPOSTAS-RODADA-3.md`, `PROPOSTAS-RODADA-4.md`) e as specs até a FEAT-148. Tirei o que já existe (ver "Já existe" no fim).
2. Pensei em três situações reais de quem joga:
   - **jogando no PC** com o Glove aberto atrás (Discord, Twitch, YouTube, guia do jogo): o navegador não pode roubar CPU, RAM nem banda do jogo;
   - **jogando no navegador** (jogos web, `.io`, jogos em WebGL);
   - **jogando na nuvem** (GeForce NOW, Xbox Cloud Gaming, Boosteroid), que roda dentro da página.
3. Conferi as lacunas no código e **no Electron 45.6.1 real** (o da `develop`), numa janela com `sandbox: true` servindo uma página em `localhost`, com a mesma política de permissões do `permission-gate.ts`. Os achados medidos estão marcados como **conferido**:
   - `requestPointerLock()` chega ao Glove como a permissão `pointerLock`, que cai no `default: 'deny'` e a página recebe `SecurityError`. Liberando `pointerLock`, o mouse fica preso como esperado (item 1);
   - `navigator.keyboard.lock()` chega como `keyboardLock` e também é negado (item 1);
   - `getDisplayMedia()` (compartilhar a tela) chega como `display-capture` e dá `NotAllowedError`: o Glove não tem `setDisplayMediaRequestHandler` (item 4);
   - a API de controle (`navigator.getGamepads`) existe e não passa por permissão: controle já funciona.
4. Cada item tem o custo de RAM e CPU, porque a leveza é a prioridade número um. "Estimado" é conta; o número de verdade sai da spec com o benchmark antes e depois, e o item é descartado se não ganhar.

## Resumo

| # | Item | Situação | RAM / CPU | Risco | Esforço |
|---|---|---|---|---|---|
| 1 | Jogos do navegador prendem o mouse e as teclas (correção) | Jogo no navegador e na nuvem | 0 | Baixo | P |
| 2 | Modo jogo: o Glove se encolhe enquanto você joga | Jogando no PC | **negativo**: libera a RAM das abas de fundo; CPU de fundo → ~0 | Médio | M |
| 3 | Glove com prioridade baixa quando não está na frente | Jogando no PC | 0; o jogo ganha a CPU primeiro | Baixo (medir áudio) | P |
| 4 | Compartilhar a tela e a janela do jogo (Discord e Meet pelo navegador) | Jogando no PC | 0 em repouso | Médio | M |
| 5 | Chamadas e jogo na nuvem por UDP fora de proxy e Tor (decisão) | Discord web e nuvem | 0; menos atraso | Médio (privacidade) | P |
| 6 | O orçamento de CPU não freia o jogo que está na frente | Jogo no navegador | 0 | Baixo | P |
| 7 | Live da Twitch e do YouTube no fundo só com o som (spike) | Jogando no PC | a medir | Baixo | P (spike) |

## Recomendação: começar por 1, 2 e 3

- **1** é um defeito: hoje nenhum jogo de tiro no navegador nem serviço de jogo na nuvem funciona direito no Glove, e a correção é pequena e conferida.
- **2** é o recurso que mais conversa com o pilar de leveza: é a hora em que o usuário mais precisa que o navegador ocupe pouco.
- **3** é barato, automático e ajuda mesmo quem nunca liga o modo jogo.
- **5** depende de uma decisão sua de privacidade; o resto pode vir depois.

---

## 1. Jogos do navegador prendem o mouse e as teclas (correção)

**O problema (conferido).** Jogos de tiro e de câmera livre no navegador, e todo serviço de jogo na nuvem, prendem o mouse com a Pointer Lock API: sem ela, o cursor sai da tela ao girar a câmera. O `permission-gate.ts` nega `pointerLock` e `keyboardLock`, porque toda permissão sem regra cai no `deny`. A nuvem também usa o Keyboard Lock para que Esc, Alt+Tab e Windows vão para o jogo em tela cheia.

**A proposta.** Liberar as duas sem pergunta, como Chrome e Firefox já fazem, só no documento principal da aba (iframe de anúncio continua negado):
- `pointerLock`: o Chromium já exige um gesto do usuário. O Glove mostra um aviso curto no topo, "Pressione Esc para soltar o mouse", para a página não esconder o cursor sem o usuário saber.
- `keyboardLock`: só vale em tela cheia (o Chromium já garante). Segurar Esc por 2 segundos sai, e o aviso de tela cheia diz isso.
- Trocar de aba, abrir um painel ou Ctrl+W soltam o mouse e o teclado, no mesmo caminho do BUG-006.

**Custo.** Zero: são duas linhas a mais na tabela de permissões e um aviso que só existe enquanto o mouse está preso.

**Esforço.** P. Teste unitário da política e E2E com `requestPointerLock()` depois de um clique.

## 2. Modo jogo: o Glove se encolhe enquanto você joga

**O problema.** Quem joga deixa o navegador aberto atrás com Discord, uma live, um guia e mais 20 abas. Cada aba custa de 13 a 300 MB e alguma CPU. O Glove só congela a janela quando ela é **minimizada** (RF-RES-17); com o jogo por cima, sem minimizar, as abas de fundo seguem o tempo normal do perfil (5 min no Equilíbrio). E um download grande ou a atualização do Glove podem subir o ping no meio da partida.

**A proposta.** Um botão na barra (e um atalho a definir na spec, conferido com a lista do FEAT-146) que liga o "Modo jogo", com um aviso visível enquanto está ligado. Ligado, de uma vez só:
- congela agora as abas de fundo de todas as janelas, e suspende (libera o processo) as que passarem de 1 min no fundo, com as exceções de sempre: aba com som (Twitch, música), em chamada (Discord) e fixada;
- aplica as regras do Economia (orçamento de CPU de 30% e dieta de página), como a economia na bateria já faz (FEAT-080);
- põe os downloads em andamento em pausa, com "Continuar agora" na lista; ao desligar, eles voltam sozinhos;
- adia a busca de atualização do Glove e das listas de filtros para depois do modo;
- a aba da frente nunca é congelada nem freada.

Desligar (botão, atalho ou fechar o Glove) volta tudo. O estado fica só na memória: reabrir o Glove volta sem modo jogo.

**Ligar sozinho.** Fica para uma segunda etapa e começa por spike. Saber que "um jogo está em tela cheia" no Windows pede uma API nativa (`SHQueryUserNotificationState`), o que exige uma dependência nova a avaliar. A alternativa de vigiar a lista de processos procurando jogos foi descartada: é uma leitura periódica, custa CPU e olha programas que não são do Glove.

**Custo.** Negativo. Não roda nada novo: são ações de uma vez usando o que já existe (congelar, suspender, perfis, pausa de downloads). Estimado: com 20 abas de fundo comuns, −250 MB ou mais ao suspender; CPU das abas de fundo → ~0. A spec mede com o benchmark de 30 abas.

**Esforço.** M. Reusa `resource-guards.ts`, o congelamento do RF-RES-15/17, os perfis e a lista de downloads.

## 3. Glove com prioridade baixa quando não está na frente

**O problema.** Mesmo leve, o Glove disputa os núcleos com o jogo quando uma página de fundo acorda (Discord recebendo mensagens, a live decodificando). Num processador de 4 a 6 núcleos, isso aparece como queda de quadros.

**A proposta.** Quando nenhuma janela do Glove está em foco, os processos das páginas (lidos de `app.getAppMetrics()`, que o orçamento de CPU já usa) passam para prioridade "abaixo do normal" no sistema, com o `os.setPriority` do próprio Node (Windows e Linux, sem dependência). Voltar o foco devolve a prioridade normal. Exceções: o processo de áudio e a aba que toca som ou está em chamada, para a voz do Discord e a live não picotarem. Opção em Desempenho, ligada por padrão; no perfil Desempenho, desligada.

**Custo.** Zero de RAM; uma chamada por processo ao perder e ao ganhar o foco, nada periódico. O jogo passa a ganhar a CPU primeiro quando os dois disputam.

**Risco.** Baixo, mas a spec precisa medir no Windows do Matheus: um jogo pesado, uma live com som e uma chamada, conferindo que nada picota e que o Glove volta rápido ao clicar nele.

**Esforço.** P.

## 4. Compartilhar a tela e a janela do jogo (Discord e Meet pelo navegador)

**O problema (conferido).** No Discord pelo navegador, "Transmitir" e "Compartilhar tela" não funcionam no Glove: `getDisplayMedia()` falha com `NotAllowedError` em todo site, porque o Glove não responde ao pedido de captura. Vale também para Meet, Teams e qualquer chamada.

**A proposta.** Tratar o pedido com `session.setDisplayMediaRequestHandler`:
- o Glove mostra o próprio diálogo, com a lista de telas e janelas (`desktopCapturer.getSources`, miniaturas pequenas, lidas só enquanto o diálogo está aberto) e o nome do site que pede;
- só o documento principal da aba pode pedir, sempre com pergunta (nunca "lembrar"), e o uso entra no diário de permissões (FEAT-062) e no indicador de câmera e microfone (FEAT-013);
- som do sistema junto (`audio: 'loopback'`) só no Windows, onde o Electron suporta;
- o modo tela compartilhada (FEAT-061) liga sozinho enquanto a captura está ativa, para o histórico e as abas não aparecerem na transmissão.

**Custo.** Zero em repouso. Durante a captura, o custo é o do próprio Chromium codificando o vídeo, igual em qualquer navegador.

**Risco.** Médio: é uma permissão sensível. A spec precisa do modelo de ameaça (site que pede captura sem gesto, iframe, janela privada e Tor; na janela Tor, negar).

**Esforço.** M.

## 5. Chamadas e jogo na nuvem por UDP fora de proxy e Tor (decisão)

**O problema.** Para não vazar IP (RF-PRV-04), toda aba usa a política de WebRTC `disable_non_proxied_udp`. Pela documentação do Chromium, essa política faz o WebRTC usar **só TCP** quando não há proxy com UDP. Voz e vídeo por TCP têm mais atraso e travam quando um pacote se perde; o jogo na nuvem depende de UDP para ter latência baixa, e a voz do Discord pode nem conectar. Não consegui medir no contêiner (ele não tem interface de rede para o WebRTC), então isso precisa ser conferido no Windows antes da spec.

**A proposta.** Fora de proxy e de Tor, usar `default_public_interface_only`: o WebRTC usa UDP, mas só pela interface pública. O **IP local continua escondido**, que é o que o RF-PRV-04 pede e o que o teste dele confere. O IP público aparece para o site, como já aparece em qualquer pedido HTTP sem proxy. Janela com proxy (FEAT-033) e janela Tor continuam com `disable_non_proxied_udp`.

**A decisão.** Mexe num requisito de privacidade, então é sua. Alternativa mais conservadora: manter o padrão e liberar UDP só por site, numa lista ("Chamadas e jogos na nuvem") nas configurações.

**Custo.** Zero de RAM; menos CPU e atraso nas chamadas (sem retransmissão de TCP).

**Esforço.** P.

## 6. O orçamento de CPU não freia o jogo que está na frente

**O problema.** O orçamento de CPU por site (FEAT-053) freia 4× a aba que passa de 60% de um núcleo por 30 s no Equilíbrio (30% no Economia). Um jogo em WebGL ou o jogo na nuvem passa disso o tempo todo: depois de 30 s de partida, o jogo fica lento e aparece o aviso. Um clique libera o site para sempre, mas a primeira experiência é ruim. A spec do FEAT-053 já anotava "cuidado para não frear jogos".

**A proposta.** A aba da frente não acumula pontos enquanto está em tela cheia, com o mouse preso (item 1) ou com um controle em uso. Fora disso, nada muda: um minerador escondido numa página comum continua sendo freado.

**Custo.** Zero: é uma condição a mais em `judgeCpuUse`, que já recebe `isAudible`.

**Esforço.** P.

## 7. Live da Twitch e do YouTube no fundo só com o som (spike)

**O problema.** É comum deixar uma live ou um vídeo tocando atrás do jogo só para ouvir. A aba com som nunca é congelada nem suspensa (RF-RES-02), então continua decodificando vídeo que ninguém vê. O Chromium já desliga a faixa de vídeo de alguns vídeos escondidos, mas não está claro se isso vale para live (HLS da Twitch) nem para a janela coberta pelo jogo sem estar minimizada.

**A proposta.** Começar medindo no Windows: CPU e GPU de uma live da Twitch e de um vídeo do YouTube com a janela (a) na frente, (b) minimizada e (c) coberta por um jogo em tela cheia sem bordas. Se a decodificação continuar com a janela escondida, a etapa 2 propõe uma alavanca, por exemplo pedir à página a menor qualidade enquanto escondida. Se o Chromium já cortar, o item é descartado e registrado em `docs/benchmarks/README.md`.

**Custo.** A medir. **Descartar se ganhar menos de 10% da CPU da aba escondida.**

**Etapa 1 (2026-12-14, no contêiner).** O vídeo da aba escondida continua sendo decodificado (30 quadros/s, 18% de um núcleo); desligar a faixa de vídeo leva a 3% com o som tocando. A única alavanca achada precisa ligar a API `videoTracks` para todas as páginas, um sinal de impressão digital. Números em `docs/benchmarks/README.md`; a etapa 2 espera decisão.

**Esforço.** P (spike).

---

## Já existe (não entrou na lista)

- **Vídeo por cima do jogo:** o modo mini (FEAT-125) abre sozinho quando o jogo pega o foco, em tela cheia sem bordas.
- **Janela minimizada congela tudo** (FEAT-103, RF-RES-17) e **suspensão sob pressão de memória** (FEAT-045).
- **Vídeo pela placa de vídeo** (FEAT-122), **silenciar aba** (FEAT-077), **economia na bateria** (FEAT-080).
- **Perfis de rede:** DoH (FEAT-040) e proxy por janela (FEAT-033) já existem.
- **Controle (gamepad):** a API funciona sem permissão (conferido).

## Descartados

- **Priorizar o tráfego do jogo na rede:** o navegador não controla o tráfego de outro programa; quem faz isso é o roteador ou o sistema.
- **Desligar a aceleração gráfica para sobrar memória de vídeo:** passa o trabalho para a CPU, que é o que o jogo mais disputa, e desfaz o FEAT-122.
- **Atalho global com o jogo na frente** (pausar a live, abrir o modo mini): o `globalShortcut` rouba a tecla de todos os programas, inclusive do jogo. Já está no TODO como P3 do FEAT-125.
- **Detectar jogos pela lista de processos:** leitura periódica, custa CPU e olha programas de fora do Glove (ver item 2).

## Fontes

- Electron, `session.setPermissionRequestHandler` (permissões `pointerLock`, `keyboardLock`, `display-capture`) e `setDisplayMediaRequestHandler`: <https://www.electronjs.org/docs/latest/api/session>
- Electron, `webContents.setWebRTCIPHandlingPolicy`: <https://www.electronjs.org/docs/latest/api/web-contents>
- MDN, Pointer Lock API e Keyboard Lock API.
- Node.js, `os.setPriority`: <https://nodejs.org/api/os.html#ossetprioritypid-priority>
