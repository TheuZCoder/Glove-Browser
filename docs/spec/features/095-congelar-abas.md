# FEAT-095 — Congelar as abas de fundo antes de suspender

| Campo | Valor |
|---|---|
| **Status** | Em homologação |
| **Branch** | `feature/095-congelar-abas` |
| **Requisitos** | RF-RES-15 (novo), RF-RES-01, RF-RES-02 |
| **Pilar principal** | Recursos |
| **Fase do TODO** | Fase 17 (item 12 de [PROPOSTAS-MELHORIAS.md](../../PROPOSTAS-MELHORIAS.md)) |
| **ADRs relacionados** | ADR-0007 |
| **Autor / data** | Glove · 2026-11-28 |

## 1. Problema

Entre ir para o fundo e ser suspensa (30 min no Equilíbrio), a aba de um site real continua rodando temporizadores, anúncios, métricas e workers. O Chromium freia os temporizadores das abas de fundo, mas não os workers.

## 2. Objetivo e fora de escopo

**Objetivo:** depois de um tempo no fundo (1 min no Economia, 5 min no Equilíbrio, nunca no Desempenho), congelar a página pelo ciclo de vida do Chromium, como as abas congeladas do Chrome. Scripts, temporizadores e workers param; a página fica na memória e volta na hora, sem recarregar, quando o usuário abre a aba. A suspensão continua no prazo dela.

**Fora de escopo:**
- Economizar RAM: congelar não tira nada da memória (medido em 2026-11-27 e de novo aqui). Quem libera memória é a suspensão.
- Mostrar na aba que ela está congelada: para o usuário, nada muda.

## 4. Critérios de aceite

- **CA-01** — A aba de fundo é congelada no prazo do perfil; a ativa, nunca.
- **CA-02** — Abrir, recarregar, navegar, suspender ou ler (modo leitura) a aba congelada a descongela antes.
- **CA-03** — As exceções da suspensão valem: fixada, tocando som, com câmera ou microfone, carregando. Também fica de fora a página com permissão de notificações, para chat e e-mail seguirem recebendo.
- **CA-04** — Sem conseguir congelar (o depurador da página já está em uso), a aba segue rodando, como antes.
- **CA-05** — No perfil Desempenho, nada é congelado.

## 6. Design técnico

- `domain/resources/tab-suspension.ts`: `FREEZE_AFTER_MS` por perfil. As regras são as da suspensão (`selectTabsToSuspend`, `nextSuspensionAt`).
- `application/tab-freezing.ts`: `tabFreezingOf` dá a janela no formato do `SuspensionScheduler`, tirando da conta as abas já congeladas e as com notificações. `TabManager.freezing` expõe isso.
- `composition/tab-suspension.ts`: um segundo `SuspensionScheduler`, com o mesmo temporizador único e o mesmo `reschedule`.
- Porta `TabView.setFrozen` / `isFrozen`. No Electron, `page-freeze.ts` liga o `webContents.debugger`, manda `Page.setWebLifecycleState` e solta logo depois: a página continua no estado pedido. Os pedidos de uma aba saem em fila. `ElectronTabSurface.show` descongela; `load`, `reload`, `recover`, `discard`, `fossil` e `article` também, porque a página congelada não responderia (o `beforeunload` da suspensão esperaria à toa).
- Opção de teste `--glove-test-freeze-after-ms`.

## 7. Privacidade, segurança e recursos

- **Dados:** nenhum. O depurador só fica ligado durante o pedido, e só para o ciclo de vida.
- **Segurança:** o depurador é o do próprio Electron, no processo principal; a página não o vê.
- **Memória/CPU:** medido com o Glove solto (sem Playwright), 10 abas de uma página com temporizador e worker, 9 de fundo: CPU 24,4% → 4,3%, despertares 19 → 10 por segundo, memória 454,8 → 450,9 MB. Ligar o depurador, congelar e soltar levou menos de 1 ms por aba.

## 8. Plano de testes

| Tipo | O que cobre | Arquivo |
|---|---|---|
| Unitário | CA-01, CA-03, CA-05 | `application/tab-manager.freeze.test.ts` |
| Unitário | Depurador ligado só durante o pedido, CA-04 | `infrastructure/electron/page-freeze.test.ts` |
| E2E | CA-02: a aba volta a rodar ao abrir e ainda é suspensa no prazo | `tests/e2e/tab-freeze.spec.ts` |
| Medição | CPU e despertares com e sem congelar | `tests/benchmark/background-freeze.spec.ts` (`GLOVE_MEASURE=freeze`) |

Sob o Playwright, o Chromium não freia nem congela as abas de fundo; por isso o efeito é medido no benchmark, com o Glove solto.

## 11. Homologação

- [ ] No Windows, deixar 10 abas de sites reais abertas por 6 min e comparar a CPU no Gerenciador de Tarefas com o perfil Desempenho
- [ ] Abrir uma aba congelada com vídeo pausado ou formulário preenchido e conferir que nada se perdeu
- **Homologado por / data:**

## Histórico

- 2026-11-28 — Spike e implementação a pedido do Matheus ("faça todas as recomendações").
