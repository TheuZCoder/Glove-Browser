# FEAT-061 — Modo tela compartilhada

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/061-tela-compartilhada` |
| **Requisitos** | RF-PRV-22 (novo) |
| **Pilar principal** | Privacidade |
| **Fase do TODO** | Fase 8 (ideia 11 de [IDEIAS-INEDITAS.md](../../IDEIAS-INEDITAS.md)) |
| **ADRs relacionados** | — |
| **Autor / data** | Glove · 2026-11-26 |

## 1. Problema

Numa reunião com a tela compartilhada, a barra de endereço sugere o histórico, as outras abas mostram o que estava aberto e o histórico está a um clique. É o vazamento mais comum e mais constrangedor.

## 2. Objetivo e fora de escopo

**Objetivo:** um botão na barra e o atalho **Alt+Shift+P** ligam o modo em **todas as janelas**. Ligado:
- as outras abas aparecem só como "Aba", sem título nem endereço;
- a barra de endereço não sugere nada (o processo principal responde vazio);
- histórico, favoritos, configurações e as outras páginas internas mostram "Tela compartilhada" no lugar, com "Parar de esconder";
- a lista de downloads some;
- o botão vira o aviso "Apresentando".

Desligar volta tudo. O modo vive só na memória: fechar o Glove desliga.

**Fora de escopo:**
- Perceber sozinho que a tela está sendo compartilhada por outro aplicativo: não há API portátil para isso.
- Esconder notificações do sistema: o Glove não mostra notificações de sites.

## 3. Histórias de usuário

- Como **quem apresenta em reuniões**, quero **esconder o que não é da reunião com um atalho** para **não expor meu histórico nem minhas abas**.

## 4. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | Duas abas | O usuário aperta Alt+Shift+P | Só a aba ativa mostra o título; a outra aparece como "Aba" | unitário · E2E |
| CA-02 | Modo ligado | O usuário digita na barra | Nada do histórico nem dos favoritos é sugerido | E2E |
| CA-03 | Modo ligado | O usuário abre o histórico (ou outra página interna) | Aparece "Tela compartilhada", com "Parar de esconder" | E2E |
| CA-04 | Modo ligado | O usuário clica em "Parar de esconder" ou no botão | Tudo volta | E2E |

## 5. Comportamento e interface

1. O estado fica em `composition/presenting.ts` e vai para a UI em `BrowserState.presenting`.
2. `suggestions:query` e `history:search` respondem vazio com o modo ligado, mesmo que a UI peça.
3. A UI troca o título das abas inativas, esconde os downloads e põe o aviso no lugar das páginas internas.

**Acessibilidade:** o botão "Modo tela compartilhada" tem `aria-pressed`; o aviso é uma região principal com nome "Tela compartilhada".

**Textos:** `pt-BR/chrome.ts` (`toolbar.presenting*`), `pt-BR/insights.ts` (`presenting`).

## 6. Design técnico

| Camada | Arquivos/módulos novos ou alterados | Responsabilidade |
|---|---|---|
| `contracts` | `browser-state.ts` (`presenting`), canal `browser:toggle-presenting` | Estado e comando |
| `domain` | `shortcuts.ts` (Alt+Shift+P) | Atalho |
| `application` | `browser-commands.ts` | Comando do atalho |
| `composition` | `presenting.ts`, `data-handlers.ts`, `browser-snapshot.ts`, `key-input.ts`, `browsing-sessions.ts` (`createBrowsingSessions`), `index.ts` | Estado e respostas vazias |
| `ui` | `Toolbar.tsx`, `BrowserChrome.tsx`, `FullPageView.tsx`, `features/presenting/PresentingNotice.tsx` | O que some |

## 7. Privacidade, segurança e recursos

| Pergunta | Resposta |
|---|---|
| A feature faz alguma requisição de rede por conta própria? | Não. |
| Grava algo em disco? Como se comporta no modo privado? | Não. Vale em todas as janelas. |
| Expõe algo novo à página web ou à UI via IPC? | À UI, um comando sem entrada e um booleano no estado. |
| Pede alguma permissão sensível? | Não. |
| Impacto esperado de memória/CPU e como será medido | Nenhum: um booleano. |
| Algum dado pode ir para log? Qual? | Nada. |

## 8. Plano de testes

| Critério | Teste | Arquivo |
|---|---|---|
| Atalho | Alt+Shift+P | `src/main/domain/shortcuts.test.ts`, `src/main/application/browser-commands.test.ts` |
| CA-01 a CA-04 | Duas abas, barra, histórico | `tests/e2e/presenting.spec.ts` |

## 9. Tarefas

- [x] Spec
- [x] `domain`, `application`, `composition`, `ui`
- [x] Testes dos critérios de aceite
- [x] RF-PRV-22 e TODO

## 10. Decisões e perguntas em aberto

| # | Pergunta | Opções | Decisão |
|---|---|---|---|
| 1 | Detectar o compartilhamento | Automático · Manual | Manual (botão e atalho): não há como saber de forma portátil |
| 2 | Atalho | Ctrl+Shift+P · Alt+Shift+P | Alt+Shift+P: Ctrl+Shift+P é janela privada em outros navegadores |
| 3 | Por janela ou para todas | Janela · Todas | Todas: a reunião pode mostrar qualquer janela |

## 11. Homologação

- [ ] Testado numa reunião real (Meet, Teams, Zoom)
- **Homologado por / data:**

## Histórico

| Data | Mudança |
|---|---|
| 2026-11-26 | Criação e implementação |
