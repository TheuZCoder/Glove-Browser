# FEAT-031 — Gerenciador de tarefas

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/031-gerenciador-de-tarefas` |
| **Requisitos** | RF-RES-05 |
| **Pilar principal** | Leveza, com transparência |
| **Fase do TODO** | Fase 4 |
| **ADRs relacionados** | ADR-0007 (suspensão de abas) |
| **Autor / data** | Glove · 2026-11-23 |

## 1. Problema

Quando o computador fica lento, o usuário não sabe qual aba está gastando memória ou CPU, e a única saída é ir fechando abas até achar a culpada.

## 2. Objetivo e fora de escopo

**Objetivo:** Shift+Esc (ou Configurações → Sobre o Glove → Gerenciador de tarefas) abre uma página com:
- memória e CPU de cada aba, de todas as janelas;
- uma linha "Navegador" com o que não é de aba (principal, interface, GPU, rede);
- o total;
- os botões Suspender e Fechar em cada aba.

**Fora de escopo:**
- Histórico de uso ou gráficos.
- Encerrar um processo à força (fechar a aba já libera o processo).
- Números de extensões (o Glove não tem).

## 3. Critérios de aceite

| ID | Dado | Quando | Então | Tipo de teste |
|---|---|---|---|---|
| CA-01 | duas abas com página | Shift+Esc | cada aba mostra memória em MB e CPU; há a linha do navegador e o total | unitário e E2E |
| CA-02 | uma aba de fundo | Suspender | ela vira "Suspensa", sem números, e o processo é liberado | unitário e E2E |
| CA-03 | a aba em uso | — | não oferece Suspender: ela acordaria na hora | unitário e E2E |
| CA-04 | qualquer aba | Fechar | a aba fecha na janela dela | E2E |
| CA-05 | uma janela privada aberta | o gerenciador é aberto numa janela normal | a aba privada aparece como "Aba privada", sem título nem endereço | unitário e E2E |
| CA-06 | abas do mesmo site num processo só | o gerenciador mostra | os números são do grupo, com aviso de processo dividido, e o total conta o processo uma vez | unitário |

## 4. Leveza

- Os números vêm do `app.getAppMetrics()` só enquanto a página está aberta, a cada 2 segundos. Fechada, nada é medido.
- Nenhum processo novo e nenhuma dependência nova.

## 5. Design técnico

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| `domain` | `resources/task-list.ts`, `shortcuts.ts` | juntar abas e processos; Shift+Esc |
| `application` | `tab-manager.ts`, `browser-commands.ts` | `taskTabs`, `suspendTab`; comando do atalho |
| `contracts` | `tasks.ts`, `channels.ts`, `schemas.ts`, `glove-api.ts` | `tasks:list`, `tasks:suspend`, `tasks:close` e o evento `browser:open-task-manager` |
| `main` | `index.ts` | métricas do Electron e PID de cada aba |
| `ui` | `features/task-manager/*`, `SettingsPage.tsx`, `App.tsx` | página e entrada nas configurações |

## 6. Definição de pronto

- [x] Testes unitários do domínio, do TabManager, do atalho e dos formatos
- [x] E2E do gerenciador e do axe na página
- [x] Lint, typecheck, Prettier e build limpos
