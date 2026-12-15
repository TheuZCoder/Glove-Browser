# FEAT-160 — Compartilhar a tela e a janela do jogo

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/160-compartilhar-tela` |
| **Requisitos** | RF-PRM-07 (novo), RF-PRM-04, RF-PRM-05, RF-PRV-22 |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 22 (para quem joga) |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-12-14 |

## 1. Problema

No Discord pelo navegador, "Transmitir" e "Compartilhar tela" não funcionam no Glove: `getDisplayMedia()` falha em todo site, porque o Glove não responde ao pedido de captura. O mesmo vale para Meet, Teams e qualquer chamada. Item 4 de [PROPOSTAS-GAMERS.md](../../PROPOSTAS-GAMERS.md).

## 2. Objetivo e fora de escopo

**Objetivo:** quando o documento principal de uma aba chama `getDisplayMedia`, o Glove mostra o próprio diálogo, com o nome do site e a lista de telas e janelas com miniaturas. O usuário escolhe uma e clica em "Compartilhar", ou cancela (Esc também). Com a captura liberada:
- o ícone de tela compartilhada aparece na aba e na barra, como o da câmera (RF-PRM-04);
- o uso entra no diário de permissões (RF-PRM-05);
- a aba conta como "em chamada": não congela nem é suspensa, e fica com prioridade normal (FEAT-150);
- o modo tela compartilhada (FEAT-061) liga, para o histórico e as outras abas não aparecerem na transmissão; quem desliga é o usuário.

No Windows, se o site pedir som, o diálogo oferece "Compartilhar também o som do computador" (desmarcado).

**Fora de escopo:**
- Compartilhar só uma aba do Glove: pede listar as abas no diálogo e capturar pelo quadro; fica no TODO como P3.
- Saber quando a captura termina: o Electron não avisa. Como na câmera, o ícone vale até a aba trocar de página ou fechar.
- Som do computador no Linux e no macOS: o Electron só manda `loopback` no Windows.
- Lembrar a escolha por site: compartilhar a tela é sensível demais; cada pedido pergunta.

## 3. Histórias de usuário

- Como **quem joga e conversa no Discord pelo navegador**, quero **transmitir a janela do jogo** para os amigos verem a partida.
- Como **quem faz chamadas no Meet ou no Teams pelo Glove**, quero **apresentar a tela** sem trocar de navegador.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Página que chama `getDisplayMedia` após um clique | O usuário escolhe uma tela e clica "Compartilhar" | A página recebe a captura; o ícone aparece na aba e na barra; o modo tela compartilhada liga | unitário · E2E |
| CA-02 | Diálogo aberto | O usuário cancela, aperta Esc ou a aba troca de página | A página recebe um erro; nada é capturado | unitário · E2E |
| CA-03 | Uma captura liberada | A página pede de novo | O diálogo aparece de novo: nada é lembrado | unitário · E2E |
| CA-04 | Windows, o site pediu som | O usuário marca "Compartilhar também o som do computador" | O som vai junto (`loopback`); sem marcar, ou em outro sistema, não vai | unitário · manual |
| CA-05 | Janela Tor | A página pede a tela | Negado sem diálogo | unitário |
| CA-06 | Um iframe (anúncio, widget) | Pede a tela | Negado sem diálogo | unitário |
| CA-07 | Diálogo de uma aba | Outra janela ou a UI manda uma resposta com outro id, ou um id de fonte que não estava na lista | Ignorado ou negado | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. O Chromium pede a permissão `display-capture`: o portão (FEAT-006) a deixa passar só para o documento principal.
2. `session.setDisplayMediaRequestHandler` recebe o pedido. Na janela Tor, de um iframe ou sem vídeo: negado.
3. `ScreenShareService` guarda um pedido por aba e avisa a UI (`BrowserState.screenSharePrompt`).
4. O diálogo pede a lista com `screen-share:sources`; só então o Glove chama `desktopCapturer.getSources` (miniaturas de 240×135 em JPEG). A lista some com o diálogo.
5. "Compartilhar" manda `screen-share:answer` com o id; o processo principal confere que o id está na lista mostrada e entrega `{ video, audio? }` ao Chromium.

**Estados de erro**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| O sistema não lista nenhuma tela ou janela | "Nenhuma tela ou janela encontrada." e só "Cancelar" funciona | Nada |
| Cancelar | A página recebe `AbortError` (o Electron não dá `NotAllowedError`); os sites tratam como recusa | Nada |
| O Chromium não consegue abrir a fonte escolhida | A página recebe `NotReadableError` | Nada |

**Acessibilidade:** o diálogo é `alertdialog` com o título "<site> quer ver a sua tela"; telas e janelas são grupos (`fieldset`) de botões de opção, navegáveis com Tab e setas, com anel de foco; "Compartilhar" fica desligado até escolher; Esc cancela.

**Textos:** `pt-BR/panels.ts` (`screenShare`, `permissions.kinds.screen`), `pt-BR/settings.ts` (`kinds.screen`), `pt-BR/chrome.ts` (`mediaCapture.label`).

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `screen-share.ts` (novo), `permissions.ts` (`screen`), `browser-state.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | Pedido, fontes, resposta e validação |
| `application` | `screen-share-service.ts` (novo), `permission-service.ts` (`startScreenCapture`) | Pedido por aba, nunca lembrado; ícone, diário e "em chamada" |
| `infrastructure` | `electron/screen-capture.ts` (novo), `electron/permission-gate.ts` | `desktopCapturer` e `setDisplayMediaRequestHandler`; `display-capture` só no documento principal |
| `composition` | `permissions.ts` (novo, tirou o `PermissionService` do `index.ts`), `presenting.ts` (`turnOn`), `browsing-sessions.ts`, `browser-snapshot.ts` | Montagem e canais |
| `ui` | `features/screen-share/ScreenSharePrompt.tsx` (novo), `app/PagePrompts.tsx`, `features/media-capture/MediaCaptureIndicator.tsx`, `app/styles/prompts.css` | Diálogo e ícone |

| Canal | Entrada | Saída |
|---|---|---|
| `screen-share:sources` | id do pedido | telas e janelas, só para a janela que mostra o pedido |
| `screen-share:answer` | `{ promptId, sourceId \| null, audio }`; `sourceId` só `screen:…`/`window:…` | nada |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Só a linha do diário de permissões (já existente), que a janela privada não grava. A escolha nunca é guardada. |
| Expõe algo novo à página web ou à UI via IPC? | À página, só a captura que o usuário escolheu. À UI, dois canais validados: a janela só lê e responde o pedido que ela mesma mostra, e o id da fonte precisa estar na lista mostrada. |
| Pede alguma permissão sensível? | Sim, a tela. Modelo de ameaça: site que pede sem gesto (o Chromium exige ativação do usuário), iframe de terceiro (negado), pedidos em sequência para cansar o usuário (um diálogo por aba; outro pedido com o diálogo aberto é negado), janela Tor (negado: a tela identifica a pessoa), UI comprometida escolhendo outra fonte (id conferido contra a lista mostrada). |
| Impacto esperado de memória/CPU e como será medido | Zero em repouso: nada residente; `desktopCapturer` só roda com o diálogo aberto e as miniaturas (JPEG pequeno) somem com ele. Durante a captura, o custo é o do Chromium codificando o vídeo, igual em qualquer navegador. |
| Algum dado pode ir para log? Qual? | Nada novo. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01..04, CA-07 | serviço de pedidos | `src/main/application/screen-share-service.test.ts` |
| CA-01 | ícone, diário e "em chamada" | `src/main/application/permission-service.test.ts` |
| CA-04..06 | Tor, iframe, `loopback`, trocar de página | `src/main/infrastructure/electron/screen-capture.test.ts` |
| CA-01..03 | diálogo, cancelar, escolher (tela de mentira pela opção de teste), modo tela compartilhada | `tests/e2e/screen-share.spec.ts` |
| CA-04 | som do computador no Windows | manual (homologação) |

## 9. Tarefas

- [x] Spec
- [x] `contracts`, `application`, `infrastructure`, `composition`, `ui`
- [x] Testes dos critérios de aceite
- [x] Requisito RF-PRM-07 e TODO
- [ ] Homologar no Windows: transmitir uma janela de jogo no Discord e apresentar no Meet, com e sem som

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | O som do computador vem marcado? | Marcado · desmarcado | Desmarcado: o som de tudo no computador vai junto, inclusive notificações. |
| 2 | O modo tela compartilhada desliga sozinho? | Ao fim da captura · pelo usuário | Pelo usuário: o Electron não avisa o fim da captura. |

## 11. Homologação

- [ ] Todos os critérios de aceite verificados em build de produção
- [ ] Testado em: Windows · Linux
- [ ] Sem regressão no benchmark de memória/inicialização
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-12-14 | Criação e implementação |
