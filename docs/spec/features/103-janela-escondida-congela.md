# FEAT-103 — Janela escondida congela as abas

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/103-janela-escondida-congela` |
| **Requisitos** | RF-RES-17 (novo), RF-RES-15, RF-RES-02 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 19 (item 2 de [PROPOSTAS-RODADA-3.md](../../PROPOSTAS-RODADA-3.md)) |
| **ADRs relacionados** | ADR-0007 |
| **Autor / data** | Glove · 2026-11-29 |

## 1. Problema

O FEAT-095 só congela as abas de fundo. A aba ativa de uma janela minimizada, ou de todas as janelas com a tela do computador bloqueada, continua rodando temporizadores, anúncios e métricas para ninguém.

## 2. Objetivo e fora de escopo

**Objetivo:** quando a janela é minimizada, escondida ou a tela bloqueia, todas as abas dela congelam, inclusive a ativa, com o mesmo mecanismo do FEAT-095. Quando ela volta, as abas congeladas por isso descongelam. Nunca no perfil Desempenho.

**Fora de escopo:**
- Janela coberta por outra (ainda visível em parte): o sistema não avisa sem consultar, e a regra só usa eventos.
- Suspender (tirar da memória) por estar escondida: congelar já zera a CPU e volta na hora.

## 4. Critérios de aceite

- **CA-01** — Minimizar, esconder a janela ou bloquear a tela congela todas as abas da janela, inclusive a ativa; voltar descongela.
- **CA-02** — As exceções do FEAT-095 valem: aba tocando som, com câmera ou microfone, carregando, fixada ou com permissão de notificações continua rodando.
- **CA-03** — Voltar só descongela o que foi congelado por estar escondido: a aba de fundo já congelada pelo prazo continua congelada; a aba fechada no meio do caminho não é tocada.
- **CA-04** — No perfil Desempenho, nada é congelado.
- **CA-05** — Desbloquear a tela com a janela ainda minimizada não descongela; a janela que fecha para de ouvir o sistema.

## 6. Design técnico

- `infrastructure/electron/window-visibility.ts`: `watchWindowVisibility` ouve `minimize`, `restore`, `hide`, `show` da janela e `lock-screen`/`unlock-screen` do `powerMonitor`; avisa só nas mudanças e solta o `powerMonitor` no `closed`.
- `application/tab-freezing.ts`: `WindowFreezing.setWindowHidden` congela as abas que passam nas exceções e lembra quais foram; mostrar descongela só essas.
- `composition/tab-suspension.ts`: `windowHidden(tabs, hidden)` não congela no Desempenho e reagenda os prazos depois.
- `composition/window-lifecycle.ts`: liga a janela ao `windowHidden`.

## 7. Privacidade, segurança e recursos

- **Dados:** nenhum.
- **Memória/CPU:** RAM igual; a CPU da janela escondida cai como a das abas de fundo congeladas no FEAT-095 (24% → 4% com 9 abas ocupadas), agora também para a aba ativa. Os ouvintes são eventos do sistema, sem temporizador.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-01 a CA-03 | `application/tab-manager.freeze.test.ts` |
| Unitário | CA-05 | `infrastructure/electron/window-visibility.test.ts` |
| E2E | Esconder e mostrar devolve a aba ativa rodando | `tests/e2e/hidden-window-freeze.spec.ts` |

Sob o Playwright o Chromium não para páginas congeladas; a queda de CPU fica para a homologação.

## 11. Homologação

- [ ] No Windows, abrir um site com anúncios animados, minimizar e conferir a CPU do processo da aba no Gerenciador de Tarefas
- [ ] Bloquear a tela com um vídeo pausado e voltar: a página continua de onde estava
- [ ] Com música tocando, minimizar: a música continua
- **Homologado por / data:**

## Histórico

- 2026-11-29 — Implementado a pedido do Matheus (item 2 da 3ª rodada).
