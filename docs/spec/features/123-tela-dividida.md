# FEAT-123 — Duas abas lado a lado (tela dividida)

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/123-tela-dividida` |
| **Requisitos** | RF-NAV-41 (novo), RF-RES-02 |
| **Pilar principal** | Usabilidade |
| **Fase do TODO** | Fase 20 (item 11 de [PROPOSTAS-RODADA-4.md](../../PROPOSTAS-RODADA-4.md)) |
| **ADRs relacionados** | ADR-0019 (painéis ao lado da página) |
| **Autor / data** | Glove · 2026-11-30 |

## 1. Problema

Comparar produtos, ler e escrever ao mesmo tempo, ver um vídeo e uma página: hoje isso pede uma segunda janela, e cada janela custa uma interface inteira a mais. Chrome, Edge e Vivaldi já mostram duas abas na mesma janela.

## 2. Objetivo e fora de escopo

**Objetivo:** duas abas da mesma janela lado a lado, com uma divisória entre elas, sem processo nenhum a mais.

**Fora de escopo:**
- Mais de duas abas, ou divisão na vertical.
- Lembrar a divisão ao reabrir o navegador.

## 3. Como funciona

- **Dividir:** Ctrl+clique (Cmd no macOS) numa aba que não é a ativa, ou "Dividir com a aba ativa (Ctrl+clique)" no menu da aba. A aba ativa fica à esquerda, a outra à direita, meio a meio.
- **Barra de endereço:** vale para a metade com foco; clicar numa das páginas a torna a aba ativa.
- **Divisória:** arrastar muda as metades (de 20% a 80%); as setas do teclado andam 5%; Home ou duplo clique voltam ao meio.
- **Desfazer:** "Desfazer divisão" no menu de uma das duas, ativar uma terceira aba, ou fechar uma das duas.
- As duas abas ganham um traço embaixo na faixa de abas e "Na tela dividida" para o leitor de tela.

## 4. Critérios de aceite

- **CA-01** — Ctrl+clique numa segunda aba mostra as duas páginas, com larguras iguais e a divisória no vão de 8 px.
- **CA-02** — Arrastar a divisória, as setas e o duplo clique mudam as larguras; nenhuma metade fica com menos de 20%.
- **CA-03** — Ativar uma terceira aba, fechar uma das duas ou "Desfazer divisão" volta a uma página só.
- **CA-04** — Um painel da barra ao lado (FEAT-075) encolhe a área das duas metades; um painel que cobre a página esconde as duas e a divisória.
- **CA-05** — A página em tela cheia (BUG-006) cobre a janela inteira, por cima da outra metade.
- **CA-06** — As duas abas visíveis não são congeladas (FEAT-095) nem suspensas enquanto a divisão dura; a de trás acorda ao entrar na divisão.

## 5. Recursos

Zero processos a mais: são duas abas que já existiriam. A segunda deixa de ser de fundo, então não congela enquanto está visível; ao desfazer, volta a congelar como qualquer aba de fundo. O arrasto lê a posição do cursor a cada 16 ms só enquanto o botão está apertado (no máximo 30 s), e avisa a UI a cada 120 ms.

## 6. Design técnico

- `contracts/layout.ts`: `SPLIT_GAP`, limites e `splitLeftWidth`, usados pelo principal (`page-bounds.ts`) e pela UI (posição da divisória).
- `application/tab-split.ts`: `TabSplit` (o par e a proporção), `TabFront` (as views na frente da janela) e `SplitControl` (`tabs.splitView`). No `TabManager`, "ativa" virou "na frente" para congelar, suspender e para o `isActive` do host.
- `TabSurface.setSplit` passa a metade e a proporção para `pageBounds`; o foco numa página chega como `onFocused` (`infrastructure/electron/page-events.ts`).
- Arrastar: as páginas nativas capturam o mouse assim que ele sai do vão, então `composition/split-drag.ts` segue `screen.getCursorScreenPoint()` até um `mouseUp` em qualquer página ou na UI.
- Canais: `tabs:split`, `tabs:unsplit`, `tabs:drag-split`, `tabs:end-split-drag`, `tabs:set-split-ratio`; o estado vai em `BrowserState.split`.
- `findInPage` e os pedidos de outro aplicativo saíram para `application/tab-page-tools.ts` (`tabs.pageTools`), para o `TabManager` caber no limite de linhas.

## 7. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | Dividir, trocar de aba, fechar, proporção, foco e congelamento | `application/tab-manager.split.test.ts` |
| Unitário | Bounds das duas metades com e sem painel ao lado | `infrastructure/electron/page-bounds.test.ts` |
| Unitário | Itens do menu da aba | `domain/tab-menu/tab-menu.test.ts` |
| E2E | CA-01, CA-02 (setas, duplo clique e arrasto) e CA-03 | `tests/e2e/split-view.spec.ts` |
