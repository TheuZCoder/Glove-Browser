# FEAT-009 — Bloqueio de pop-ups

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/009-bloqueio-de-pop-ups` |
| **Requisitos** | RF-NAV-04 |
| **Pilar principal** | Segurança |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-17 |

## 1. Problema

Hoje toda janela que a página pede vira aba, até as que ela abre sozinha (propaganda ao carregar, ao rolar, depois de um tempo). E, como o pedido é recriado como aba comum, a aba nova perde o `window.opener`: login com Google ou GitHub em pop-up não consegue devolver o resultado à página.

## 2. Objetivo e fora de escopo

**Objetivo:** pop-up sem gesto do usuário é bloqueado e sinalizado na barra, com opção de abrir; pop-up pedido com um clique ou tecla abre numa aba nova ligada à página de origem, então o login em pop-up funciona.

**Fora de escopo:**
- Liberar pop-ups por site ("sempre permitir neste site"). Fica para quando houver demanda; o usuário pode abrir o bloqueado pela lista.
- Abrir em segundo plano com Ctrl+clique ou botão do meio. Toda aba de pop-up abre ativa, como antes.
- Janelas separadas com o tamanho pedido em `features`. Pop-up é sempre aba (RF-NAV-04).

## 3. Histórias de usuário

- Como **usuário**, quero **que sites não abram janelas sozinhos** para não cair em propaganda ou golpe.
- Como **usuário**, quero **entrar com Google ou GitHub em sites que usam pop-up** sem o Glove quebrar o login.
- Como **usuário**, quero **saber que um pop-up foi bloqueado e poder abri-lo** quando ele era legítimo.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | uma página | ela chama `window.open` sem clique ou tecla do usuário nos últimos 5 s | nenhuma aba abre, e a barra mostra "1 pop-up bloqueado nesta página" | unitário e E2E |
| CA-02 | uma página | o usuário clica e ela abre um pop-up (`window.open` ou `target=_blank`) | o pop-up abre numa aba nova, ativa | unitário e E2E |
| CA-03 | um pop-up bloqueado | o usuário abre a lista na barra e clica "Abrir" | ele abre numa aba nova e sai da lista | unitário e E2E |
| CA-04 | pop-ups bloqueados | a aba vai para outra página | a lista zera e o aviso some | unitário e E2E |
| CA-05 | um login em pop-up | o pop-up manda o resultado por `window.opener.postMessage` e chama `window.close()` | a página de origem recebe o resultado e a aba do pop-up fecha | unitário e E2E |
| CA-06 | um pop-up aberto | qualquer | a aba dele tem as mesmas proteções de toda aba (sandbox, isolamento, sem Node) | E2E |
| CA-07 | um clique | a página abre dois pop-ups seguidos | só o primeiro abre; o segundo é bloqueado | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. O Glove anota cada clique, toque ou tecla dentro da página (não contam mover o mouse, rolar, soltar tecla, Esc e modificadores sozinhos).
2. Quando a página pede uma janela, ela abre numa aba nova se houve gesto nos últimos 5 s, e o gesto é gasto. É a mesma regra da "ativação transitória" do Chromium.
3. Sem gesto, o pedido é bloqueado e lembrado na aba (até 10, sem repetir).
4. A barra mostra um botão âmbar com a contagem. Ele abre uma lista com o endereço de cada pop-up e um botão "Abrir".

**Estados de erro e como aparecem ao usuário**
| Situação | O que o usuário vê | O que é registrado em log |
|---|---|---|
| Limite de abas ao abrir pop-up com gesto | nada abre | aviso "pedido de nova aba recusado" sem a URL |
| Limite de abas ao abrir da lista | aviso de erro (toast) e o pop-up continua na lista | nada |
| Endereço com esquema não web (`file:`, `chrome:`) | nada abre e nada é listado | nada |

**Acessibilidade:** o botão tem nome "N pop-ups bloqueados nesta página"; a lista é um `dialog` com nome; cada "Abrir" tem o endereço no nome acessível; Esc fecha.

**Textos:** `t.popups.*` em `ui/i18n/pt-BR.ts`.

## 6. Design técnico

### 6.1 Onde o código vai morar

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `popups/popup-policy.ts` | `UserActivation` (gesto com prazo, gasto ao usar), quais entradas contam como gesto, lista de bloqueados |
| `application` | `tab-manager.ts`, `ports.ts` | eventos `onPopupRequested`, `onPopupBlocked`, `onClosedByPage`; `openBlockedPopup(posição)`; `blockedPopups` no estado da aba |
| `infrastructure` | `electron/tab-surface.ts` | escuta `input-event`; `setWindowOpenHandler` decide; com gesto, `action: 'allow'` com `createWindow` que adota o WebContents do pop-up numa `WebContentsView` de aba |
| `main/ipc` + `contracts` | `channels.ts`, `schemas.ts`, `browser-state.ts`, `glove-api.ts`, preload, `index.ts` | canal `tabs:open-blocked-popup` |
| `ui` | `features/blocked-popups/BlockedPopups.tsx`, `App.tsx`, `styles.css` | botão e lista |

### 6.2 Contratos IPC

| Canal | Entrada | Saída | Erros |
|---|---|---|---|
| `tabs:open-blocked-popup` | inteiro de 0 a 99 (posição na lista da aba ativa) | `Result<void>` | `TAB_LIMIT_REACHED` |

### 6.3 Detalhes do Electron

- O `createWindow` recebe o WebContents que o Chromium já criou, ligado à página de origem; adotá-lo é o que mantém o `window.opener`.
- `overrideBrowserWindowOptions.webPreferences` repete as preferências de toda aba, por cima do que a página pedir em `features`.
- `outlivesOpener: true`: a aba do pop-up não fecha junto com a aba de origem.
- `window.close()` num pop-up destrói o WebContents; a aba percebe pelo evento `destroyed` sem ter pedido o fechamento e sai da barra.
- No Electron 45, ler `WebContentsView.webContents` depois que a página se fechou trava o processo principal. A view da aba guarda a referência do WebContents na criação.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava em disco? Modo privado? | Não grava. A lista de bloqueados fica só na memória da aba. Pop-up de janela privada abre na mesma janela privada (mesma sessão). |
| Expõe algo novo via IPC? | `tabs:open-blocked-popup` só recebe uma posição validada por esquema; a URL vem da lista do principal, já validada como web. O remetente passa pela verificação do roteador. |
| Permissão sensível? | Não. |
| Memória/CPU | Um timestamp por aba e até 10 endereços. Bloquear pop-ups economiza abas. |
| Log | Só o aviso de limite de abas, sem URL. |

**Risco aceito:** uma página pode abrir um pop-up até 5 s depois de qualquer clique nela, como no Chromium. Só um por gesto.

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-07 | regra do gesto | `src/main/domain/popups/popup-policy.test.ts` |
| CA-01 a CA-05 | gerenciador de abas | `src/main/application/tab-manager.test.ts` |
| CA-01 a CA-06 | E2E | `tests/e2e/popups.spec.ts` |

**Não testado:** login real com Google ou GitHub (só simulado com `postMessage` + `window.close()` em servidor local).

## 9. Tarefas

- [x] Regra do gesto (domínio)
- [x] Gerenciador de abas: pop-up adotado, bloqueados, fechamento pela página
- [x] Adaptador do Electron
- [x] Botão e lista na barra
- [x] Testes unitários e E2E

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Como saber se houve gesto, se o Electron não informa | Anotar as entradas da página (`input-event`) e usar o prazo de 5 s do Chromium, gastando a cada pop-up |
| 2 | Abrir o bloqueado depois mantém o `window.opener`? | Não: a página que pediu já seguiu adiante. Abre como aba comum |

## 11. Homologação

- [ ] Login com Google em um site que usa pop-up (ex.: um "Entrar com Google")
- [ ] Login com GitHub em pop-up
- [ ] Um site com propaganda em pop-up ao carregar: bloqueado e sinalizado
- [ ] Testado em: Windows · Linux

## Histórico

- 2026-11-17: criada e implementada.
