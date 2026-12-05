# FEAT-102 — Abas de fundo sob demanda

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/102-abas-de-fundo-sob-demanda` |
| **Requisitos** | RF-RES-16 (novo), RF-RES-01 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 19 (item 1 de [PROPOSTAS-RODADA-3.md](../../PROPOSTAS-RODADA-3.md)) |
| **ADRs relacionados** | ADR-0007 |
| **Autor / data** | Glove · 2026-11-29 |

## 1. Problema

Quem abre cinco links "para ler depois" paga cinco páginas inteiras na hora: processo, memória, CPU para carregar e os pedidos à rede, mesmo que nunca chegue a ler.

## 2. Objetivo e fora de escopo

**Objetivo:** a aba aberta em segundo plano (menu do botão direito, Ctrl+clique, clique do meio) mostra o nome do site e fica como suspensa, sem página. Ela carrega quando o usuário vai para ela, pelo mesmo caminho de toda navegação (sem parâmetros de rastreio, HTTPS por padrão). No perfil Desempenho, carrega na hora, como antes.

**Fora de escopo:**
- Uma opção própria nas configurações: o perfil Desempenho já é a escolha de quem prefere gastar memória para ganhar tempo.
- Pop-ups que abrem na frente (`window.open` com gesto): continuam carregando na hora, porque a página que os abriu pode precisar do `window.opener` (login OAuth).

## 4. Critérios de aceite

- **CA-01** — A aba aberta em segundo plano não cria página: aparece como suspensa, com o nome do site, e conta como suspensa no gerenciador de tarefas.
- **CA-02** — Ativar a aba (ou recarregá-la pelo menu da aba) carrega o endereço uma vez, sem os parâmetros de rastreio.
- **CA-03** — O Ctrl+clique e o clique do meio, que chegam como pop-up `background-tab`, abrem a mesma aba que espera; o Chromium não chega a criar a página. O pop-up que abre na frente segue como antes.
- **CA-04** — No perfil Desempenho, a aba de fundo carrega na hora.
- **CA-05** — A aba que espera pode ser fechada e reaberta (Ctrl+Shift+T), fixada e salva na sessão pelo endereço.

## 6. Design técnico

- `application/tab-record.ts`: campo `waitingUrl` e `showWaiting` (endereço, título = nome do site). `isSuspended` e o estado do gerenciador de tarefas contam a aba que espera como suspensa.
- `application/tab-manager.ts`: `openInBackground` e `acceptPopup` (com `inBackground`) criam a aba que espera; `activate` e `reload` chamam `loadWaiting`, que passa pelo `TabLoader.load`.
- Opção `loadsBackgroundTabsAtOnce` do `TabManager`; a composição liga ao perfil Desempenho.
- No Ctrl+clique, o `setWindowOpenHandler` recusa o pop-up (`deny`) e a aba nova não tem `window.opener`, como o link aberto pelo menu (FEAT-085).

## 7. Privacidade, segurança e recursos

- **Privacidade:** nenhum pedido sai para o site antes de o usuário abrir a aba.
- **Segurança:** menos `window.opener` entre abas (o Ctrl+clique já não liga a aba nova à de origem).
- **Memória/CPU:** medido no Linux (Electron 45.5, sob Playwright), página com 5 links do mesmo site aberta por clique do meio: 850 MB com as 5 abas esperando contra 901 MB depois de abrir todas, **−51 MB** (cerca de 10 MB por aba, porque o mesmo site divide o processo, FEAT-064). Links de sites diferentes custam um processo cada, de 13 MB (página simples) a 300 MB (site pesado). Zero CPU até a aba abrir.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-01 a CA-05 | `application/tab-manager.background.test.ts` |
| E2E | Clique do meio: a aba espera sem `WebContents` novo e carrega ao abrir | `tests/e2e/page-menu.spec.ts` |

## 11. Homologação

- [ ] No Windows, abrir 5 notícias de sites diferentes com o clique do meio e conferir no Gerenciador de Tarefas que só aparecem processos ao abrir cada aba
- [ ] No perfil Desempenho, conferir que as abas carregam na hora
- **Homologado por / data:**

## Histórico

- 2026-11-29 — Implementado a pedido do Matheus ("pode fazer todos", item 1 da 3ª rodada).
