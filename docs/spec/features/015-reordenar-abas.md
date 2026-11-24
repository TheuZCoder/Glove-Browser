# FEAT-015 — Reordenar e alternar abas

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/015-reordenar-abas` |
| **Requisitos** | RF-NAV-02 (a parte que faltava no MVP) |
| **Pilar principal** | Usabilidade |
| **Fase do TODO** | Fase 2 |
| **ADRs relacionados** | nenhum |
| **Autor / data** | Glove · 2026-11-17 |

## 1. Problema

RF-NAV-02 pede Ctrl+Tab/Ctrl+Shift+Tab, fechar com o botão do meio e reordenar arrastando. O MVP só abre e fecha abas por clique e Ctrl+T/Ctrl+W: não há como mudar a ordem nem trocar de aba pelo teclado.

## 2. Objetivo e fora de escopo

**Objetivo:** alternar abas pelo teclado, reordenar arrastando ou pelo teclado e fechar com o botão do meio.

**Fora de escopo:**
- Arrastar uma aba para fora da janela (nova janela) ou entre janelas.
- Ctrl+1..9 para ir direto a uma aba.
- Fixar abas.

## 3. Histórias de usuário

- Como **usuário**, quero **trocar de aba pelo teclado**, como nos outros navegadores.
- Como **usuário**, quero **organizar as abas arrastando**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | três abas | Ctrl+Tab / Ctrl+PageDown | ativa a próxima; da última vai para a primeira | unitário e E2E |
| CA-01 | três abas | Ctrl+Shift+Tab / Ctrl+PageUp | ativa a anterior; da primeira vai para a última | unitário e E2E |
| CA-02 | três abas | o usuário arrasta uma aba para outro lugar | a ordem muda e a aba ativa continua a mesma | unitário e E2E |
| CA-03 | a aba ativa | Ctrl+Shift+PageUp / PageDown | ela anda uma casa; na ponta, fica onde está | unitário e E2E |
| CA-04 | uma aba | clique com o botão do meio | a aba fecha | E2E |
| CA-05 | a IPC | posição negativa, fracionária ou campo a mais | o pedido é rejeitado | unitário |

## 5. Comportamento e interface

**Fluxo principal**
1. Os atalhos são lidos no principal (`before-input-event` da UI e das páginas), como os outros (FEAT-010).
2. Arrastar usa o arrastar e soltar do HTML na barra de abas. Metade esquerda de uma aba é "antes dela", metade direita é "depois". Uma linha azul marca onde a aba cai; a aba arrastada fica apagada.
3. Ao soltar, a UI manda `tabs:move` com o id da aba e a posição final; o principal reordena e publica o estado.

**Acessibilidade:** Ctrl+Shift+PageUp/PageDown reordenam sem mouse. O botão do meio não abre a rolagem automática.

## 6. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `shortcuts.ts` | `next-tab`, `previous-tab`, `move-tab-left`, `move-tab-right` |
| `application` | `tab-manager.ts`, `browser-commands.ts` | `activateNext`, `move`, `moveActive` |
| `contracts` + preload | `channels.ts`, `schemas.ts`, `glove-api.ts` | canal `tabs:move` |
| `ui` | `tabs/TabStrip.tsx`, `tabs/tab-order.ts` | arrastar, marcador e botão do meio |

| Canal | Entrada | Saída |
|---|---|---|
| `tabs:move` | `{ tabId: inteiro ≥ 1, toIndex: inteiro ≥ 0 }` (objeto estrito) | `Result<void>` |

Posição além da última vai para o fim; aba que não existe é ignorada.

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| Requisição de rede própria? | Não. |
| Grava em disco? Modo privado? | Não. |
| Expõe algo novo via IPC? | `tabs:move`, com esquema estrito e só para a janela que chamou. |
| Permissão sensível? | Não. |
| Memória/CPU | Desprezível. |
| Log | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| CA-01, CA-03 | atalhos | `src/main/domain/shortcuts.test.ts` |
| CA-01 a CA-03 | gerenciador de abas | `src/main/application/tab-manager.test.ts` |
| CA-02 | posição ao soltar | `src/ui/features/tabs/tab-order.test.ts` |
| CA-05 | esquema | `src/contracts/schemas.test.ts` |
| CA-01 a CA-04 | E2E | `tests/e2e/tab-order.spec.ts` |

## 9. Tarefas

- [x] Atalhos
- [x] Reordenar no principal e canal
- [x] Arrastar e botão do meio na UI
- [x] Testes

## 10. Decisões e perguntas em aberto

| # | Questão | Decisão |
|---|---|---|
| 1 | Ctrl+Tab pela ordem da barra ou pela ordem de uso | Pela ordem da barra, como Chrome e Firefox por padrão |

## 11. Homologação

- [ ] Windows: Ctrl+Tab com o foco dentro de um campo de texto da página troca de aba
- [ ] macOS: Cmd+Shift+PageUp/PageDown não conflita com o sistema

## Histórico

- 2026-11-17: criada e implementada.
