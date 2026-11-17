# FEAT-013 — Indicador de câmera e microfone em uso

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/013-indicador-camera-microfone` |
| **Requisitos** | RF-PRM-04 |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-17 |

## 1. Problema

Depois de liberar câmera ou microfone (FEAT-006), nada no Glove mostra que a página está usando o dispositivo. Com várias abas abertas, o usuário não sabe qual delas está ouvindo ou filmando.

## 2. Objetivo e fora de escopo

**Objetivo:** um ícone vermelho na barra (aba ativa) e na própria aba mostra que a página começou a usar a câmera, o microfone ou os dois.

**Fora de escopo:**
- Desligar a câmera ou o microfone pelo ícone. A revogação continua nas configurações (FEAT-008).
- Compartilhamento de tela: continua negado (FEAT-006).
- Saber o momento exato em que a captura termina (seção 6).

## 3. Histórias de usuário

- Como **usuário**, quero **ver de relance quais abas estão usando a câmera ou o microfone**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma página que pede câmera e microfone | o usuário libera | a barra e a aba mostram os ícones de câmera e microfone | unitário e E2E |
| CA-02 | o mesmo pedido | o usuário bloqueia, ou o pedido ainda está aberto | nenhum ícone | unitário e E2E |
| CA-03 | uma aba com o ícone | ela troca de página ou fecha | o ícone some | unitário e E2E |
| CA-04 | uma aba com o ícone em segundo plano | o usuário está em outra aba | o ícone continua só na aba que captura; a barra fica limpa | unitário e E2E |
| CA-05 | "sempre neste site" salvo | a página liga o microfone | o ícone aparece sem diálogo | unitário e E2E |
| CA-06 | outras permissões (localização, notificações...) | são liberadas | nenhum ícone | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. A página chama `getUserMedia`. O Chromium pede a permissão `media` a cada chamada, inclusive quando ela já está liberada.
2. Se o pedido é concedido, o `PermissionService` marca a aba com os dispositivos (câmera, microfone).
3. O estado da aba publica `mediaCapture`; a UI mostra o ícone ao lado da barra de endereço (aba ativa) e dentro da aba.
4. A marca acaba quando a aba troca de página (navegação no documento principal) ou fecha.

**Estados de erro:** nenhum novo.

**Acessibilidade:** o ícone é `role="img"` com nome ("Câmera e microfone em uso nesta guia"), então o nome da aba também diz que ela captura. A dica da barra explica quando o aviso some.

**Textos:** `t.mediaCapture.*`.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `contracts` | `permissions.ts`, `browser-state.ts` | `MediaCaptureKind` e `TabState.mediaCapture` |
| `application` | `permission-service.ts` | marca a aba quando câmera ou microfone são concedidos; limpa em `resetTab` |
| `application` | `tab-manager.ts` | `mediaCaptureOf` injetado; vazio na nova guia e na aba suspensa |
| `main` | `index.ts` | liga o gerenciador de abas ao serviço de permissões |
| `ui` | `media-capture/MediaCaptureIndicator.tsx`, `Toolbar.tsx`, `TabStrip.tsx` | ícone |

Nenhum canal IPC novo: o dado vai no estado que já é publicado.

**Limitação do Electron 45:** não há evento de "captura começou/terminou". Só existem `audio-state-changed` e `media-started-playing` (o que a página toca, não o que ela grava) e `isBeingCaptured` (a página sendo gravada, não gravando). Por isso:
- o começo é o pedido `media` concedido, que o Chromium faz a cada `getUserMedia`;
- o fim é a troca de página ou o fechamento da aba. Se a página desligar a câmera e continuar aberta, o ícone continua até ela trocar. O erro é sempre para o lado de avisar demais, nunca de menos.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava em disco? Modo privado? | Não. A marca fica na memória, por aba. |
| Expõe algo novo via IPC? | Só um campo a mais no estado das abas. |
| Permissão sensível? | Não muda nenhuma decisão; só mostra as já tomadas. |
| Memória/CPU | Desprezível. |
| Log | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01 a CA-03, CA-05, CA-06 | serviço de permissões | `src/main/application/permission-service.test.ts` |
| CA-04 | gerenciador de abas | `src/main/application/tab-manager.test.ts` |
| CA-01 a CA-05 | E2E com dispositivos falsos do Chromium (`--use-fake-device-for-media-stream`) | `tests/e2e/media-capture.spec.ts` |

**Não testado:** câmera e microfone de verdade.

## 9. Tarefas

- [x] Marca por aba no serviço de permissões
- [x] Estado da aba
- [x] Ícone na barra e na aba
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | O que conta como "em uso" sem evento de captura | Pedido concedido na página atual, até ela trocar (seção 6) |
| 2 | O ícone desliga a câmera? | Não por enquanto; só informa |

## 11. Homologação

- [ ] Numa chamada real (Meet, Jitsi), os ícones aparecem ao entrar e somem ao sair da página
- [ ] Windows: com câmera física, o LED da câmera acende junto com o ícone

## Histórico

- 2026-11-17: criada e implementada.
